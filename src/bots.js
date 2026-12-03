import { previewAttack, canBuild, parryValue, riposteEligible, riposteStrike, effectiveAttack } from './engine.js';
import { pick } from './rng.js';

/** How much a card is worth as a weapon (what you give up by building or walling with it). */
const weaponValue = (c) => c.rank * 0.35 + (c.rank === 1 ? 4 : 0) + (c.suit === 'S' ? 1.5 : 0);

const keepValue = (p, c) =>
  weaponValue(c) + (canBuild(p, c) ? 2 : 0) + (c.suit === 'H' ? 1.5 : 0) + (c.suit === 'D' ? 0.5 : 0);

const lowestKeep = (p) => p.hand.reduce((a, b) => (keepValue(p, b) < keepValue(p, a) ? b : a));

/** Foundation choice. 'high' keeps Spades/Hearts in hand when it costs little. */
export function chooseFoundation(hand, mode, rng) {
  const sorted = [...hand].sort((a, b) => a.rank - b.rank);
  switch (mode) {
    case 'random':
      return pick(hand, rng);
    case 'low':
      return sorted[0];
    case 'mid':
      return sorted[Math.floor(sorted.length / 2)];
    case 'high':
    default: {
      const score = (c) => c.rank - (c.suit === 'S' ? 1.5 : 0) - (c.suit === 'H' ? 1 : 0);
      return hand.reduce((a, b) => (score(b) > score(a) ? b : a));
    }
  }
}

function scoreAction(state, me, a, w) {
  const T = state.rules.targetHeight;
  const h = me.tower.length;
  switch (a.type) {
    case 'build': {
      const nh = h + a.cards.length;
      if (nh >= T) return 1e6;
      let s = 0;
      a.cards.forEach((c, i) => {
        s += w.build * (4 + 2 * (h + i + 1));
        s -= w.weaponCost * weaponValue(c);
        if (c.suit === 'D') s += 2.5;
      });
      s += w.durability * a.cards[a.cards.length - 1].rank * 0.4; // a strong top story is hard to knock off
      return s;
    }
    case 'attack': {
      const o = state.players[a.target];
      const eff = effectiveAttack(state.rules, a);
      const r = previewAttack(state, eff, o);
      // A last-stand hand is discarded anyway, so spending it costs nothing.
      const cost = a.allIn ? 0 : w.weaponCost * 0.6 * a.cards.reduce((s, c) => s + weaponValue(c), 0);
      const pRip = state.rules.riposte ? riposteRisk(state, me, eff, o) : 0;
      const ripped = pRip ? -10 - cost - riposteLoss(state, me, eff) : 0;
      if (r.toppled) return (1 - pRip) * (state.rules.players === 2 || state.rules.ffaTopple === 'win' ? 1e6 : 5e5) + pRip * ripped;
      if (!r.hit) return (1 - pRip) * (-10 - cost) + pRip * ripped;
      const oh = o.tower.length;
      const threat = oh >= T - 1 ? 6 : oh >= T - 2 ? 2.5 : 1;
      let s = r.storiesDestroyed * (5 + 2.5 * oh) * threat;
      if (r.wallDestroyed) s += 3 + o.wall.rank * 0.2;
      if (oh - r.storiesDestroyed === 1) s += 3; // Foundation now exposed
      const value = w.attack * s - cost;
      const pParry = state.rules.parry ? parryRisk(state, me, eff, o) : 0;
      return (1 - pRip) * ((1 - pParry) * value + pParry * (-10 - cost)) + pRip * ripped;
    }
    case 'wall': {
      const [c] = a.cards;
      let s = 1 + c.rank * 0.3 + 1.2 * h; // the taller my tower, the more a Wall is worth
      if (me.wall) s -= me.wall.rank >= c.rank ? 100 : 3 + me.wall.rank * 0.3;
      const value = w.wall * s - w.weaponCost * weaponValue(c);
      // A free Wall costs no action, so raise it whenever it's worth anything at all.
      if (state.rules.freeWall) return value > 0 ? 1e5 + value : -1e5;
      return value;
    }
    case 'guard': {
      // Hold cards back to parry/riposte later this wave. Only worth it with defence rules,
      // defence cards in hand, and an opponent who still has cards to attack with.
      const r = state.rules;
      if (!(r.parry || r.riposte)) return -20;
      const opps = state.players.filter((o) => o.alive && o !== me && o.hand.length);
      if (!opps.length) return -20;
      const def = me.hand.filter((c) => (r.parry && c.suit === (r.parrySuit ?? 'C')) || (r.riposte && riposteEligible(r, c, 0))).length;
      if (!def) return -20;
      return (w.guard ?? 1) * (2 + 3 * Math.min(def, 2) + 1.5 * h);
    }
    case 'scrap': {
      let s = -2;
      for (const c of a.cards) {
        const junk = !canBuild(me, c) && c.rank <= 7 && c.rank !== 1 && c.suit !== 'C';
        s += junk ? 2 : -weaponValue(c) - 1;
      }
      return w.scrap * s + (w.scrapBonus ?? 0);
    }
  }
  return -Infinity;
}

/**
 * Parry rule: chance the defender holds a Club big enough to stop this attack's first hit.
 * Uses only public information: which Clubs are already visible, and how many cards the defender holds.
 */
function parryRisk(state, me, cards, d) {
  if (!d.hand.length) return 0;
  const bare = previewAttack(state, cards, d);
  if (!bare.hit) return 0;
  const attack = cards.reduce((s, c) => s + c.rank, 0);
  const firstDef = bare.destroyed[0].kind === 'wall' ? d.wall.rank : bare.destroyed[0].card.rank;
  const margin = attack - firstDef; // a Club ranked above this blocks the first hit
  if (previewAttack(state, cards, d, margin + 1).hit) return 0; // e.g. a giant-killer can't be parried
  const blocks = (c) => parryValue(state.rules, c) > margin;
  // Clubs ranked above the margin, minus the ones already visible (towers, Walls, discards, my hand, this attack).
  let blockers = 0;
  for (let rank = 1; rank <= 13; rank++) if (blocks({ rank })) blockers += state.rules.decks;
  const seen = [...state.players.flatMap((p) => [...p.tower, p.wall]), ...state.discard, ...me.hand].filter(
    (c) => c && c.suit === (state.rules.parrySuit ?? 'C') && blocks(c),
  ).length;
  blockers = Math.max(0, blockers - seen);
  const unseen = state.drawPile.length + state.players.filter((p) => p !== me).reduce((s, p) => s + p.hand.length, 0);
  if (!unseen) return 0;
  const q = blockers / unseen;
  return 1 - Math.pow(1 - q, d.hand.length);
}

/** Cards nobody has seen yet, from `me`'s point of view: the draw pile plus everyone else's hand. */
const unseenCount = (state, me) =>
  state.drawPile.length + state.players.filter((p) => p !== me).reduce((s, p) => s + p.hand.length, 0);

/** Riposte rule: chance the defender holds a card that beats this whole attack (public information only). */
function riposteRisk(state, me, cards, d) {
  if (!d.hand.length) return 0;
  const total = cards.reduce((s, c) => s + c.rank, 0);
  const suits = ['S', 'H', 'D', 'C'].filter((suit) => riposteEligible(state.rules, { suit, rank: 99 }, 0));
  let can = 0;
  for (let rank = total + 1; rank <= 13; rank++) can += suits.length * state.rules.decks;
  if (!can) return 0;
  const seen = [...state.players.flatMap((p) => [...p.tower, p.wall]), ...state.discard, ...me.hand].filter(
    (c) => c && riposteEligible(state.rules, c, total),
  ).length;
  const unseen = unseenCount(state, me);
  if (!unseen) return 0;
  const q = Math.max(0, can - seen) / unseen;
  return 1 - Math.pow(1 - q, d.hand.length);
}

/** Riposte rule: roughly what a counter-blow would cost me (an average riposte card hitting my tower). */
function riposteLoss(state, me, cards) {
  const total = cards.reduce((s, c) => s + c.rank, 0);
  const ranks = [];
  for (let rank = total + 1; rank <= 13; rank++) ranks.push(rank);
  if (!ranks.length) return 0;
  const avg = Math.round(ranks.reduce((s, x) => s + x, 0) / ranks.length);
  const hit = previewAttack(state, [riposteStrike(state.rules, { rank: avg, suit: 'X' }, total)], me);
  return hit.toppled ? 500 : hit.storiesDestroyed * (5 + 2.5 * me.tower.length);
}

/** Riposte rule: answer with the card whose counter-blow (plus the damage it prevents) is worth the most. */
export function chooseRiposte(state, me, cards, eligible) {
  const attacker = state.players[state.current];
  const total = cards.reduce((s, c) => s + c.rank, 0);
  const incoming = previewAttack(state, cards, me);
  const saved = incoming.toppled ? 1000 : incoming.storiesDestroyed * (5 + 2.5 * me.tower.length);
  let best = null;
  let bestScore = 0;
  for (const c of eligible) {
    const back = previewAttack(state, [riposteStrike(state.rules, c, total)], attacker);
    const dealt = back.toppled ? 1000 : back.storiesDestroyed * (5 + 2.5 * attacker.tower.length) + (back.wallDestroyed ? 2 : 0);
    const score = saved + dealt - weaponValue(c) * 1.5;
    if (score > bestScore) [best, bestScore] = [c, score];
  }
  return best;
}

/** Parry rule: throw the cheapest Club that saves the most stories (or the game). */
export function chooseParry(state, me, cards, clubs) {
  if (!clubs.length) return null;
  const loss = (r) => (r.toppled ? 100 : r.storiesDestroyed);
  const base = loss(previewAttack(state, cards, me));
  if (base === 0) return null;
  let best = null;
  let bestLoss = base;
  for (const c of [...clubs].sort((a, b) => a.rank - b.rank)) {
    const l = loss(previewAttack(state, cards, me, parryValue(state.rules, c)));
    if (l < bestLoss) [best, bestLoss] = [c, l];
  }
  return best;
}

const PROFILES = {
  balanced: { build: 1, attack: 1, wall: 1, scrap: 1, durability: 1, weaponCost: 1 },
  builder: { build: 1.6, attack: 0.7, wall: 1.2, scrap: 1, durability: 1.2, weaponCost: 1 },
  aggressor: { build: 0.7, attack: 1.6, wall: 0.8, scrap: 1, durability: 0.8, weaponCost: 0.7 },
};

/** Scores every legal action with a weighted heuristic and plays the best one (plus a little noise). */
function heuristicBot(name, weights, rng, foundationMode) {
  const w = { noise: 0.5, ...weights };
  return {
    name,
    chooseFoundation: (hand) => chooseFoundation(hand, foundationMode, rng),
    chooseOpeningStory: (legal) => chooseOpeningStory(legal),
    chooseAction(state, me, actions) {
      let best = actions[0];
      let bestScore = -Infinity;
      for (const a of actions) {
        const s = scoreAction(state, me, a, w) + rng() * w.noise;
        if (s > bestScore) [best, bestScore] = [a, s];
      }
      return best;
    },
    chooseDiscard: (state, me) => lowestKeep(me),
    chooseParry,
    chooseRiposte,
  };
}

/** Simple rule-follower: build the highest card that fits; else knock the tallest rival; else wall; else scrap junk. */
function simpleBot(rng, foundationMode) {
  return {
    name: 'simple',
    chooseFoundation: (hand) => chooseFoundation(hand, foundationMode, rng),
    chooseOpeningStory: (legal) => chooseOpeningStory(legal),
    chooseAction(state, me, actions) {
      const T = state.rules.targetHeight;
      const attacks = actions.filter((a) => a.type === 'attack');
      const win = actions.find((a) => a.type === 'build' && me.tower.length + 1 >= T)
        ?? attacks.find((a) => previewAttack(state, effectiveAttack(state.rules, a), state.players[a.target]).toppled);
      if (win) return win;
      const builds = actions.filter((a) => a.type === 'build');
      if (builds.length) return builds.reduce((x, y) => (y.cards[0].rank > x.cards[0].rank ? y : x));
      const tallest = Math.max(...state.players.filter((o) => o.alive && o !== me).map((o) => o.tower.length));
      const hitting = attacks.filter(
        (a) => state.players[a.target].tower.length === tallest && previewAttack(state, effectiveAttack(state.rules, a), state.players[a.target]).hit,
      );
      const sum = (a) => a.cards.reduce((s, c) => s + c.rank, 0);
      if (hitting.length) return hitting.reduce((x, y) => (sum(y) < sum(x) ? y : x));
      const walls = actions.filter((a) => a.type === 'wall' && (!me.wall || a.cards[0].rank > me.wall.rank));
      if (walls.length) return walls.reduce((x, y) => (y.cards[0].rank > x.cards[0].rank ? y : x));
      // Nothing good to do: scrap junk if Scrap is allowed, otherwise the cheapest legal action.
      const scraps = actions.filter((a) => a.type === 'scrap');
      if (scraps.length) {
        const junk = (a) => a.cards.reduce((s, c) => s + keepValue(me, c), 0) - a.cards.length * 3;
        return scraps.reduce((x, y) => (junk(y) < junk(x) ? y : x));
      }
      return attacks.length ? attacks.reduce((x, y) => (sum(y) < sum(x) ? y : x)) : actions[0];
    },
    chooseDiscard: (state, me) => lowestKeep(me),
    chooseParry,
    chooseRiposte,
  };
}

/** Picks an action type uniformly, then a random legal action of that type. A no-skill baseline. */
function randomBot(rng, foundationMode) {
  return {
    name: 'random',
    chooseFoundation: (hand) => chooseFoundation(hand, foundationMode ?? 'random', rng),
    chooseOpeningStory: (legal) => pick(legal, rng),
    chooseAction(state, me, actions) {
      const types = [...new Set(actions.map((a) => a.type))];
      const t = pick(types, rng);
      return pick(actions.filter((a) => a.type === t), rng);
    },
    chooseDiscard: (state, me) => pick(me.hand, rng),
    chooseParry: (state, me, cards, clubs) => (clubs.length && rng() < 0.5 ? pick(clubs, rng) : null),
    chooseRiposte: (state, me, cards, eligible) => (rng() < 0.5 ? pick(eligible, rng) : null),
  };
}

export const STRATEGIES = ['balanced', 'builder', 'aggressor', 'simple', 'random'];

export function makeBot(name, rng, foundationMode = 'high') {
  // Custom weights for experiments, e.g. "balanced@wall=3,scrap=2".
  const [base, tweak] = name.split('@');
  if (tweak && PROFILES[base]) {
    const w = { ...PROFILES[base] };
    for (const kv of tweak.split(',')) {
      const [k, v] = kv.split('=');
      w[k] = +v;
    }
    return heuristicBot(name, w, rng, foundationMode);
  }
  if (PROFILES[name]) return heuristicBot(name, PROFILES[name], rng, foundationMode);
  if (name === 'simple') return simpleBot(rng, foundationMode);
  if (name === 'random') return randomBot(rng, foundationMode === 'high' ? undefined : foundationMode);
  throw new Error(`Unknown strategy "${name}". Choose from: ${STRATEGIES.join(', ')}`);
}

/** Two-story start: the strongest legal story, keeping Aces and Spades as weapons when that costs little. */
function chooseOpeningStory(legal) {
  const score = (c) => c.rank * 0.4 - weaponValue(c);
  return legal.reduce((a, b) => (score(b) > score(a) ? b : a));
}
