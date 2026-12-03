import { makeDeck, cardLabel, cardsLabel } from './cards.js';
import { shuffle } from './rng.js';

export const VARIANTS = {
  standard: { targetHeight: 7, reshuffles: 0 },
  skirmish: { targetHeight: 5, reshuffles: 0 },
  long: { targetHeight: 9, reshuffles: 1 }, // "Reshuffle the discard pile once when the deck runs out."
};

export function makeRules(overrides = {}) {
  const players = overrides.players ?? 2;
  const variant = VARIANTS[overrides.variant ?? 'standard'];
  if (!variant) throw new Error(`Unknown variant "${overrides.variant}"`);
  const rules = {
    players,
    decks: players >= 4 ? 2 : 1, // "With 4 players, shuffle two decks together."
    startHand: 6,
    handLimit: 7,
    firstPlayerSkipsDraw: true,
    ffaTopple: 'win', // 'win' (rulebook text: destroy a Foundation and you win) | 'eliminate'
    // How the Foundation can be attacked:
    //   'exposed'       - a lone Foundation is a target from turn 1 (literal reading).
    //   'after-build'   - it only becomes a target once its owner has built on it at least once.
    //   'catapult-only' - only Spade leftover damage can destroy it, never a first hit.
    //   'fortified'     - it defends at value + 5 and is immune to the Ace giant-killer.
    foundationRule: 'exposed',
    graceRounds: 0, // no attacks at all during the first N rounds
    startStories: 1, // 2 = each player also places a second story during setup
    strictHit: false, // true = an attack must be strictly higher than its target (ties miss)
    buildCount: 1, // 2 = a Build may place up to two cards (each follows the stacking rule)
    drawPerTurn: 1, // cards drawn at the start of each turn
    refillTo: 0, // after drawing, keep drawing until you hold this many cards
    defendDraw: false, // true = draw 1 card after you parry or riposte
    // Waves: no draw each turn. Everyone is dealt up to waveHand cards; turns continue (skipping empty hands)
    // until every hand is empty, then the next wave is dealt. Deck-out happens when a wave can't be dealt.
    waves: false,
    waveHand: 7,
    waveStart: 'rotate', // who starts each new wave: 'rotate' | 'trailing' (shortest tower first)
    waveTie: 'random', // 'trailing' ties: 'random' (coin flip) | 'next' (next in turn order after the last starter)
    // Last stand: when everyone else's hand is empty, the player still holding cards gets one final action, then
    // discards the rest and the wave ends. false = keep taking normal turns | 'attack' = one all-in attack
    // | 'attack-or-build' = an all-in attack or one normal Build.
    lastStand: false,
    guard: false, // true = Guard action: pass and keep your cards to defend; if everyone with cards guards in a row, the wave ends
    firstPlayerRule: 'lowest', // who starts: 'lowest' Foundation (rulebook) | 'highest' | 'random'
    walls: true, // false = no Raise a Wall action
    scrap: true, // false = no Scrap action
    wallStopsCarry: false, // true = Catapult leftover cannot carry past a Wall
    freeWall: false, // true = raising a Wall doesn't use your action (you then take another, non-Wall action)
    riposte: false, // when attacked, answer with a higher card from hand: a suit letter ('S', 'C', ...) | 'any'
    parrySuit: 'C', // the suit that can parry
    defenseSuits: [], // suits reserved for defence: they can't attack (e.g. ['C', 'S'] = black cards defend)
    defenseCanBuild: false, // true = defence suits may still be built as stories
    supportAttack: false, // 'full' | 'half' = an attack may add one support card for extra damage
    supportSuits: undefined, // suits that can support an attack (default: the defence suits)
    riposteDamage: 'excess', // the counter-blow: 'excess' (card minus attack) | 'full' (card value)
    parry: false, // when attacked, the defender may discard a Club from hand onto the first target: true/'full' adds its value, 'half' adds half (rounded up)
    maxTurns: 1000, // safety cap -> "unfinished"
    variant: overrides.variant ?? 'standard',
    ...variant,
  };
  for (const [k, v] of Object.entries(overrides)) if (v !== undefined) rules[k] = v;
  return rules;
}

export const newStats = () => ({
  actions: { build: 0, attack: 0, wall: 0, scrap: 0, guard: 0 },
  heartOverrides: 0, // Heart built on a lower top (stacking rule ignored)
  diamondDraws: 0,
  pairAttacks: 0,
  hits: 0,
  misses: 0,
  storiesDestroyed: 0,
  wallsDestroyed: 0,
  catapultCarries: 0, // attacks whose leftover destroyed at least one more target
  catapultExtraTargets: 0, // targets destroyed by leftover damage
  giantKills: 0,
  wallAbsorbs: 0, // attacks against this player that hit their Wall first
  timesAttacked: 0,
  storiesLost: 0,
  scrappedCards: 0,
  parries: 0, // Clubs thrown from hand to defend
  parryBlocks: 0, // parries that made the attack miss completely
  passes: 0, // turns with no legal Build or Attack
  supportAttacks: 0, // attacks boosted with a defence-suit card
  allInAttacks: 0, // last-stand attacks with a whole hand
  lastStands: 0, // last-stand turns taken
  ripostes: 0, // attacks this player cancelled with a riposte
  riposteHits: 0, // ripostes that destroyed something
  riposteTopples: 0, // ripostes that toppled the attacker
  handLimitDiscards: 0,
  maxHeight: 1,
  // Card economy: where cards came from and where they went.
  cardsIn: { turn: 0, diamond: 0, scrap: 0, extra: 0, refill: 0, defend: 0, wave: 0 },
  cardsOut: { build: 0, attack: 0, support: 0, parry: 0, riposte: 0, scrap: 0, handLimit: 0, waveEnd: 0 },
  attackedWithEmptyHand: 0, // attacks against this player while their hand was empty
  attackedWithDefence: 0, // attacks where this player held a card that could parry or riposte
  attackedWithoutDefence: 0, // attacks where this player held no such card (parry/riposte rules only)
});

const removeCard = (hand, c) => {
  const i = hand.indexOf(c);
  if (i < 0) throw new Error(`Card ${cardLabel(c)} not in hand`);
  hand.splice(i, 1);
};

export const topOf = (p) => p.tower[p.tower.length - 1];
export const canBuild = (p, c) => c.suit === 'H' || c.rank <= topOf(p).rank;

/**
 * Pure: work out what an attack would do to `defender` without changing anything.
 * Order of targets: Wall, then top story, then each story below (Spades only carry on).
 *
 * Foundation modes:
 *   'normal'    - the Foundation is an ordinary target.
 *   'guarded'   - the Foundation cannot be hit at all (attacks stop above it).
 *   'carry-only'- the Foundation can't be the first target; only Catapult leftover can destroy it.
 *   'fortified' - the Foundation defends at value + FORTIFY_BONUS and is immune to giant-killer.
 */
export const FORTIFY_BONUS = 5;

export function resolveAttack(cards, defender, foundationMode = 'normal', strictHit = false, extra = {}) {
  // extra.firstBonus: added to the first target's defence (a Parry).
  // extra.wallStopsCarry: Catapult leftover cannot carry past a Wall.
  const { firstBonus = 0, wallStopsCarry = false } = extra;
  let remaining = cards.reduce((s, c) => s + c.rank, 0);
  const spade = cards.some((c) => c.suit === 'S');
  const ace = cards.some((c) => c.rank === 1 && !c.pseudo);
  const queue = [];
  if (defender.wall) queue.push({ kind: 'wall', card: defender.wall, def: defender.wall.rank });
  const lowest = foundationMode === 'guarded' ? 1 : 0;
  for (let i = defender.tower.length - 1; i >= lowest; i--) {
    const c = defender.tower[i];
    const foundation = i === 0;
    queue.push({ kind: 'story', card: c, foundation, def: c.rank + (foundation && foundationMode === 'fortified' ? FORTIFY_BONUS : 0) });
  }

  if (queue.length && firstBonus) queue[0] = { ...queue[0], def: queue[0].def + firstBonus };

  const destroyed = [];
  let giantKill = false;
  for (let k = 0; k < queue.length; k++) {
    const t = queue[k];
    if (k > 0 && wallStopsCarry && queue[k - 1].kind === 'wall') break;
    if (k === 0 && t.foundation && foundationMode === 'carry-only') break;
    if (strictHit ? remaining > t.def : remaining >= t.def) {
      remaining -= t.def;
    } else if (k === 0 && ace && t.card.rank >= 11 && !(t.foundation && foundationMode === 'fortified')) {
      giantKill = true; // Ace destroys a J/Q/K outright; nothing is left over to carry
      remaining = 0;
    } else break;
    destroyed.push(t);
    if (!spade) break;
  }
  const storiesDestroyed = destroyed.filter((d) => d.kind === 'story').length;
  return {
    destroyed,
    hit: destroyed.length > 0,
    giantKill,
    storiesDestroyed,
    wallDestroyed: destroyed.some((d) => d.kind === 'wall'),
    carried: Math.max(0, destroyed.length - 1),
    toppled: storiesDestroyed === defender.tower.length,
  };
}

/** How the defender's Foundation can be attacked right now, under the game's rules. */
export function foundationMode(state, d) {
  switch (state.rules.foundationRule) {
    case 'after-build':
      return d.stats.maxHeight < 2 ? 'guarded' : 'normal';
    case 'catapult-only':
      return 'carry-only';
    case 'fortified':
      return 'fortified';
    default:
      return 'normal';
  }
}

/** True when the defender has nothing that can be the first target of an attack. */
export const untargetable = (state, d) =>
  !d.wall && d.tower.length === 1 && ['guarded', 'carry-only'].includes(foundationMode(state, d));

/** resolveAttack with the game's rules applied. Bots should use this. */
export const previewAttack = (state, cards, d, firstBonus = 0) =>
  resolveAttack(cards, d, foundationMode(state, d), state.rules.strictHit, { firstBonus, wallStopsCarry: state.rules.wallStopsCarry });

/** How much a parrying Club adds: its full value, or half rounded up with parry: 'half'. */
export const parryValue = (rules, c) => (rules.parry === 'half' ? Math.ceil(c.rank / 2) : c.rank);

export const attacksAllowed = (state) =>
  state.turn >= state.rules.graceRounds * state.players.filter((p) => p.alive).length;

export function createGame(rules, bots, rng, log = null) {
  if (bots.length !== rules.players) throw new Error('Need one bot per player');
  const state = {
    rules,
    rng,
    log,
    drawPile: shuffle(makeDeck(rules.decks), rng),
    discard: [],
    reshufflesLeft: rules.reshuffles,
    reshuffles: 0,
    players: bots.map((bot, seat) => ({ seat, bot, hand: [], tower: [], wall: null, alive: true, stats: newStats() })),
    turn: 0, // completed turns
    current: 0,
    firstPlayer: 0,
    coinFlip: false,
    over: false,
    result: null,
    wave: 1,
    waveStarter: null,
    passStreak: 0,
    history: [], // tower heights after setup and after every turn (for dynamics analysis)
  };
  // With a two-story start, deal one extra card each so everyone still begins with 5 in hand.
  const deal = rules.startHand + (rules.startStories - 1);
  for (let i = 0; i < deal; i++) for (const p of state.players) p.hand.push(state.drawPile.pop());

  // Foundations are chosen secretly and revealed together.
  const picks = state.players.map((p) => p.bot.chooseFoundation(p.hand.slice(), state, p));
  state.players.forEach((p, i) => {
    removeCard(p.hand, picks[i]);
    p.tower.push(picks[i]);
    p.foundation = picks[i];
  });
  // Multi-story start: for each extra story, every player secretly picks one card (normal stacking
  // rule) and they are revealed together.
  for (let story = 2; story <= rules.startStories; story++) {
    const picksN = state.players.map((p) => {
      const legal = p.hand.filter((c) => canBuild(p, c) && buildSuit(rules, c));
      return legal.length ? p.bot.chooseOpeningStory(legal, state, p) : null;
    });
    state.players.forEach((p, i) => {
      if (!picksN[i]) return; // no legal card: this story is skipped (rare)
      removeCard(p.hand, picksN[i]);
      p.tower.push(picksN[i]);
      p.stats.maxHeight = p.tower.length;
    });
  }
  for (const p of state.players) p.startHeight = p.tower.length;
  // Rulebook: lowest Foundation starts. Options: 'highest', or 'random'.
  const ranks = state.players.map((p) => p.foundation.rank);
  const key = rules.firstPlayerRule === 'highest' ? Math.max(...ranks) : Math.min(...ranks);
  const lows = rules.firstPlayerRule === 'random' ? state.players : state.players.filter((p) => p.foundation.rank === key);
  state.coinFlip = lows.length > 1;
  state.firstPlayer = state.current = lows[Math.floor(rng() * lows.length)].seat;
  state.waveStarter = state.firstPlayer;
  log?.(`Foundations: ${state.players.map((p) => `P${p.seat}(${p.bot.name}) ${cardLabel(p.foundation)}`).join(', ')}. P${state.firstPlayer} starts${state.coinFlip ? ' (coin flip)' : ''}.`);
  state.history.push({ seat: null, type: 'setup', heights: heights(state), hands: hands(state) });
  return state;
}

const hands = (state) => state.players.map((x) => (x.alive ? x.hand.length : 0));
const heights = (state) => state.players.map((x) => (x.alive ? x.tower.length : 0));

/** Draw a card. A mandatory draw from an empty pile ends the game (deck-out). Bonus draws just fizzle. */
function draw(state, p, mandatory, reason = 'turn') {
  if (!state.drawPile.length && state.reshufflesLeft > 0 && state.discard.length) {
    state.drawPile = shuffle(state.discard, state.rng);
    state.discard = [];
    state.reshufflesLeft--;
    state.reshuffles++;
    state.log?.(`  (discard pile reshuffled into a new draw pile: ${state.drawPile.length} cards)`);
  }
  if (!state.drawPile.length) {
    if (mandatory) endByDeckOut(state);
    return null;
  }
  const c = state.drawPile.pop();
  p.hand.push(c);
  p.stats.cardsIn[reason]++;
  return c;
}

export function legalActions(state, p) {
  if (state.lastStand) {
    const acts = [];
    for (const o of state.players)
      if (o.alive && o !== p && !untargetable(state, o)) acts.push({ type: 'attack', cards: [...p.hand], allIn: true, target: o.seat });
    if (state.rules.lastStand === 'attack-or-build')
      for (const a of normalActions(state, p)) if (a.type === 'build') acts.push(a);
    if (acts.length) return acts;
  }
  return normalActions(state, p);
}

function normalActions(state, p) {
  const acts = [];
  const hand = p.hand;
  for (const c of hand) {
    if (canBuild(p, c) && buildSuit(state.rules, c)) {
      acts.push({ type: 'build', cards: [c] });
      if (state.rules.buildCount >= 2)
        for (const c2 of hand)
          if (c2 !== c && buildSuit(state.rules, c2) && (c2.suit === 'H' || c2.rank <= c.rank)) acts.push({ type: 'build', cards: [c, c2] });
    }
    if (c.suit === 'C' && state.rules.walls) acts.push({ type: 'wall', cards: [c] });
  }
  const sets = hand.filter((c) => attackSuit(state.rules, c)).map((c) => [c]);
  const pairs = [];
  for (let i = 0; i < hand.length; i++)
    for (let j = i + 1; j < hand.length; j++) {
      pairs.push([hand[i], hand[j]]);
      if (hand[i].rank === hand[j].rank && attackSuit(state.rules, hand[i]) && attackSuit(state.rules, hand[j])) sets.push([hand[i], hand[j]]);
    }
  if (attacksAllowed(state))
    for (const o of state.players)
      if (o.alive && o !== p && !untargetable(state, o))
        for (const s of sets) {
          acts.push({ type: 'attack', cards: s, target: o.seat });
          // Supported attack: one attacking card plus one defence-suit card for extra damage.
          if (state.rules.supportAttack && s.length === 1)
            for (const sup of hand)
              if (sup !== s[0] && supportSuits(state.rules).includes(sup.suit)) acts.push({ type: 'attack', cards: [s[0], sup], support: sup, target: o.seat });
        }
  if (state.rules.scrap) {
    for (const c of hand) acts.push({ type: 'scrap', cards: [c] });
    for (const pr of pairs) acts.push({ type: 'scrap', cards: pr });
  }
  if (state.rules.guard && state.rules.waves) acts.push({ type: 'guard', cards: [] });
  if (!acts.length) {
    // In waves a stuck player must discard a card so the wave can end; otherwise it's a plain pass.
    if (state.rules.waves && hand.length) for (const c of hand) acts.push({ type: 'scrap', cards: [c], pass: true });
    else acts.push({ type: 'scrap', cards: [], pass: true });
  }
  return acts;
}

function endGame(state, result) {
  state.over = true;
  state.result = result;
  state.log?.(`*** ${result.winner == null ? result.type.toUpperCase() : `P${result.winner} wins by ${result.type}`} ***`);
}

function endByDeckOut(state) {
  let cands = state.players.filter((p) => p.alive);
  const maxH = Math.max(...cands.map((p) => p.tower.length));
  cands = cands.filter((p) => p.tower.length === maxH);
  if (cands.length === 1) return endGame(state, { winner: cands[0].seat, type: 'deckout-height' });
  const sum = (p) => p.tower.reduce((s, c) => s + c.rank, 0);
  const maxS = Math.max(...cands.map(sum));
  cands = cands.filter((p) => sum(p) === maxS);
  if (cands.length === 1) return endGame(state, { winner: cands[0].seat, type: 'deckout-sum' });
  endGame(state, { winner: null, type: 'truce', tied: cands.map((p) => p.seat) });
}


/**
 * The cards an attack actually strikes with. A support card adds its value (or half, rounded up)
 * but no suit power.
 */
export function effectiveAttack(rules, a) {
  // All-in (last stand): every card counts; defence-suit cards count half, as when supporting.
  if (a.allIn) return a.cards.map((c) => (rules.defenseSuits?.includes(c.suit) ? { rank: Math.ceil(c.rank / 2), suit: 'X', pseudo: true } : c));
  if (!a.support) return a.cards;
  const v = rules.supportAttack === 'half' ? Math.ceil(a.support.rank / 2) : a.support.rank;
  return [a.cards[0], { rank: v, suit: 'X', pseudo: true }];
}

/** Can this card riposte an attack worth `total`? */
export const riposteEligible = (rules, c, total) =>
  (rules.riposte === 'any' || c.suit === RIPOSTE_SUIT[rules.riposte] || c.suit === rules.riposte) && c.rank > total;
const RIPOSTE_SUIT = { clubs: 'C', spades: 'S', hearts: 'H', diamonds: 'D' };

/** Suit roles: defence-only suits can't attack, and can't be built either unless defenseCanBuild. */
export const attackSuit = (rules, c) => !rules.defenseSuits?.includes(c.suit);
/** Suits that may support an attack: supportSuits if set, otherwise the defence suits. */
export const supportSuits = (rules) => rules.supportSuits ?? rules.defenseSuits ?? [];
export const buildSuit = (rules, c) => rules.defenseCanBuild || !rules.defenseSuits?.includes(c.suit);

/** The counter-blow a riposte deals: the difference (default) or the card's full value. Never a giant-killer. */
export const riposteStrike = (rules, c, total) => ({
  rank: rules.riposteDamage === 'full' ? c.rank : c.rank - total,
  suit: c.suit === 'S' ? 'S' : 'X',
  pseudo: true,
});

/** Apply an attack result from `from` onto `to`'s tower, including topples and eliminations. */
function strike(state, from, to, r, how) {
  const { rules, log } = state;
  const st = from.stats;
  if (r.carried > 0) {
    st.catapultCarries++;
    st.catapultExtraTargets += r.carried;
  }
  for (const t of r.destroyed) {
    state.discard.push(t.card);
    if (t.kind === 'wall') {
      to.wall = null;
      st.wallsDestroyed++;
    } else {
      to.tower.pop(); // stories are always destroyed from the top down
      st.storiesDestroyed++;
      to.stats.storiesLost++;
    }
  }
  if (r.hit) log?.(`  -> P${to.seat} tower ${to.tower.map(cardLabel).join(' ') || '(none)'}${to.wall ? ` wall ${cardLabel(to.wall)}` : ''}`);
  if (!r.toppled) return;
  if (how === 'riposte') st.riposteTopples++;
  if (rules.players === 2 || rules.ffaTopple === 'win') return endGame(state, { winner: from.seat, type: 'topple' });
  to.alive = false;
  to.eliminatedBy = from.seat;
  state.discard.push(...to.hand);
  if (to.wall) state.discard.push(to.wall);
  to.hand = [];
  to.wall = null;
  log?.(`  P${to.seat} is eliminated`);
  const alive = state.players.filter((x) => x.alive);
  if (alive.length === 1) return endGame(state, { winner: alive[0].seat, type: 'last-standing' });
}

export function applyAction(state, p, a) {
  const { rules, log } = state;
  const st = p.stats;
  st.actions[a.type]++;
  switch (a.type) {
    case 'build': {
      if (a.cards.length > rules.buildCount) throw new Error('Too many cards in one build');
      for (const c of a.cards) {
        if (!canBuild(p, c)) throw new Error('Illegal build');
        if (c.rank > topOf(p).rank) st.heartOverrides++;
        removeCard(p.hand, c);
        p.tower.push(c);
        st.maxHeight = Math.max(st.maxHeight, p.tower.length);
        if (p.tower.length >= rules.targetHeight) break;
      }
      log?.(`P${p.seat} builds ${cardsLabel(a.cards)} -> tower ${p.tower.map(cardLabel).join(' ')}`);
      if (p.tower.length >= rules.targetHeight) return endGame(state, { winner: p.seat, type: 'tower' });
      st.cardsOut.build += a.cards.length;
      for (const c of a.cards) if (c.suit === 'D' && draw(state, p, false, 'diamond')) st.diamondDraws++;
      break;
    }
    case 'wall': {
      const [c] = a.cards;
      if (c.suit !== 'C') throw new Error('Walls must be Clubs');
      removeCard(p.hand, c);
      if (p.wall) state.discard.push(p.wall);
      p.wall = c;
      log?.(`P${p.seat} raises a ${cardLabel(c)} Wall`);
      break;
    }
    case 'attack': {
      const d = state.players[a.target];
      if (!d.alive || d === p) throw new Error('Illegal target');
      if (a.cards.length === 2 && !a.support && !a.allIn && a.cards[0].rank !== a.cards[1].rank) throw new Error('Pairs must match');
      if (a.allIn && !state.lastStand) throw new Error('All-in attacks are only for a last stand');
      if (a.support && !(rules.supportAttack && supportSuits(rules).includes(a.support.suit) && a.cards[1] === a.support)) throw new Error('Illegal support card');
      const eff = effectiveAttack(rules, a);
      if (!attacksAllowed(state)) throw new Error('No attacks during the grace period');
      for (const c of a.cards) removeCard(p.hand, c);
      state.discard.push(...a.cards);
      d.stats.timesAttacked++;
      st.cardsOut.attack += a.support ? 1 : a.cards.length;
      if (a.allIn) st.allInAttacks++;
      if (a.support) st.cardsOut.support++;
      if (!d.hand.length) d.stats.attackedWithEmptyHand++;
      if (rules.parry || rules.riposte) {
        const canDefend = d.hand.some((c) => (rules.parry && c.suit === (rules.parrySuit ?? 'C')) || (rules.riposte && riposteEligible(rules, c, eff.reduce((x, y) => x + y.rank, 0))));
        if (canDefend) d.stats.attackedWithDefence++;
        else d.stats.attackedWithoutDefence++;
      }
      if (a.support) st.supportAttacks++;
      else if (a.cards.length === 2) st.pairAttacks++;
      const total = eff.reduce((s, c) => s + c.rank, 0);

      // Riposte: the defender may answer with a card from hand that is higher than the whole attack.
      // The attack is cancelled and the riposte strikes the attacker's tower.
      if (rules.riposte && d.bot.chooseRiposte) {
        const eligible = d.hand.filter((c) => riposteEligible(rules, c, total));
        const rc = eligible.length ? d.bot.chooseRiposte(state, d, eff, eligible) : null;
        if (rc) {
          removeCard(d.hand, rc);
          state.discard.push(rc);
          st.misses++;
          d.stats.ripostes++;
          d.stats.cardsOut.riposte++;
          if (rules.defendDraw) draw(state, d, false, 'defend');
          const cr = previewAttack(state, [riposteStrike(rules, rc, total)], p);
          if (cr.hit) d.stats.riposteHits++;
          log?.(`P${p.seat} attacks P${d.seat} with ${cardsLabel(a.cards)}: P${d.seat} ripostes with ${cardLabel(rc)} for ${riposteStrike(rules, rc, total).rank}`);
          return strike(state, d, p, cr, 'riposte');
        }
      }

      // Parry: the defender may throw a Club from hand onto the first target.
      let parryCard = null;
      if (rules.parry && d.bot.chooseParry) {
        parryCard = d.bot.chooseParry(state, d, eff, d.hand.filter((c) => c.suit === (rules.parrySuit ?? 'C')));
        if (parryCard) {
          removeCard(d.hand, parryCard);
          state.discard.push(parryCard);
          d.stats.parries++;
          d.stats.cardsOut.parry++;
          if (rules.defendDraw) draw(state, d, false, 'defend');
        }
      }
      const r = previewAttack(state, eff, d, parryCard ? parryValue(rules, parryCard) : 0);
      if (parryCard && !r.hit) d.stats.parryBlocks++;
      if (parryCard) log?.(`  P${d.seat} parries with ${cardLabel(parryCard)}`);
      if (d.wall) d.stats.wallAbsorbs++;
      if (r.hit) st.hits++;
      else st.misses++;
      if (r.giantKill) st.giantKills++;
      log?.(`P${p.seat} attacks P${d.seat} with ${cardsLabel(a.cards)}: ${r.hit ? `destroys ${r.destroyed.map((t) => cardLabel(t.card)).join(', ')}${r.giantKill ? ' (giant-killer)' : ''}` : 'miss'}`);
      return strike(state, p, d, r, 'attack');
    }
    case 'guard': {
      log?.(`P${p.seat} guards (holds ${p.hand.length} cards)`);
      break;
    }
    case 'scrap': {
      if (a.pass) st.passes++;
      for (const c of a.cards) removeCard(p.hand, c);
      state.discard.push(...a.cards);
      st.scrappedCards += a.cards.length;
      st.cardsOut.scrap += a.cards.length;
      if (!rules.waves) for (let i = 0; i < a.cards.length; i++) draw(state, p, false, 'scrap');
      log?.(`P${p.seat} scraps ${a.cards.length} card(s)`);
      break;
    }
    default:
      throw new Error(`Unknown action ${a.type}`);
  }
}

export function takeTurn(state) {
  const { rules } = state;
  if (rules.waves) {
    const alive = state.players.filter((x) => x.alive);
    if (alive.every((x) => !x.hand.length)) {
      startWave(state);
      if (state.over) return;
    }
    // Players with empty hands sit out the rest of the wave.
    while (!state.players[state.current].alive || !state.players[state.current].hand.length)
      state.current = (state.current + 1) % state.players.length;
    const others = state.players.filter((x) => x.alive && x.seat !== state.current);
    state.lastStand = !!rules.lastStand && others.every((x) => !x.hand.length);
  }
  const p = state.players[state.current];
  const skipDraw = rules.waves || (rules.firstPlayerSkipsDraw && state.turn === 0);
  if (!skipDraw) {
    draw(state, p, true);
    if (state.over) return;
    // Extra income options: more cards per turn, or refill a short hand.
    for (let i = 1; i < rules.drawPerTurn; i++) draw(state, p, false, 'extra');
    while (p.hand.length < rules.refillTo && draw(state, p, false, 'refill'));
  }
  const handBefore = p.hand.length; // after the draw, before acting
  let action = p.bot.chooseAction(state, p, legalActions(state, p));
  applyAction(state, p, action);
  // Free Wall: raising a Wall doesn't use the action, so take another (non-Wall) action.
  if (rules.freeWall && action.type === 'wall' && !state.over) {
    const rest = legalActions(state, p).filter((x) => x.type !== 'wall');
    action = rest.length ? p.bot.chooseAction(state, p, rest) : { type: 'scrap', cards: [] };
    applyAction(state, p, action);
  }
  state.history.push({ seat: p.seat, type: action.type, heights: heights(state), hands: hands(state), handBefore });
  if (state.lastStand && !state.over) {
    // The last stand is the wave's final action: discard what's left.
    p.stats.lastStands++;
    p.stats.cardsOut.waveEnd += p.hand.length;
    state.discard.push(...p.hand);
    p.hand = [];
    state.lastStand = false;
  }
  if (rules.waves && !state.over) {
    state.passStreak = action.type === 'guard' ? state.passStreak + 1 : 0;
    const holding = state.players.filter((x) => x.alive && x.hand.length);
    if (state.passStreak > 0 && state.passStreak >= holding.length) {
      // Everyone still holding cards guarded: the wave ends and leftover hands are discarded.
      for (const x of holding) {
        x.stats.cardsOut.waveEnd += x.hand.length;
        state.discard.push(...x.hand);
        x.hand = [];
      }
      state.passStreak = 0;
      state.log?.('  (everyone guarded: the wave ends)');
    }
  }
  if (state.over) {
    state.turn++;
    return;
  }
  while (p.hand.length > rules.handLimit) {
    const c = p.bot.chooseDiscard(state, p);
    removeCard(p.hand, c);
    state.discard.push(c);
    p.stats.handLimitDiscards++;
    p.stats.cardsOut.handLimit++;
  }
  state.turn++;
  const n = state.players.length;
  let next = state.current;
  do next = (next + 1) % n;
  while (!state.players[next].alive);
  state.current = next;
}

/** Deal a new wave: up to waveHand cards each, one at a time, starting with the wave's first player. */
function startWave(state) {
  const { rules } = state;
  const alive = state.players.filter((x) => x.alive);
  let starter;
  if (rules.waveStart === 'trailing') {
    const minH = Math.min(...alive.map((x) => x.tower.length));
    const tied = alive.filter((x) => x.tower.length === minH);
    if (rules.waveTie === 'next') {
      // Ties: the tied player who comes first in turn order after the previous wave's starter.
      const n = state.players.length;
      for (let i = 1; i <= n; i++) {
        const x = state.players[(state.waveStarter + i) % n];
        if (x.alive && x.tower.length === minH) {
          starter = x.seat;
          break;
        }
      }
    } else starter = tied[Math.floor(state.rng() * tied.length)].seat; // ties: coin flip / random
  } else {
    starter = state.waveStarter;
    do starter = (starter + 1) % state.players.length;
    while (!state.players[starter].alive);
  }
  state.waveStarter = starter;
  const order = [];
  for (let i = 0; i < state.players.length; i++) {
    const x = state.players[(starter + i) % state.players.length];
    if (x.alive) order.push(x);
  }
  let dealt = 0;
  for (let round = 0; round < rules.waveHand; round++)
    for (const x of order) if (x.hand.length < rules.waveHand && draw(state, x, false, 'wave')) dealt++;
  if (!dealt) return endByDeckOut(state);
  state.wave++;
  state.passStreak = 0;
  state.current = starter;
  state.log?.(`--- wave ${state.wave}: ${order.map((x) => `P${x.seat} ${x.hand.length}`).join(', ')} cards; P${starter} starts`);
}

export function runGame(rules, bots, rng, log = null) {
  const state = createGame(rules, bots, rng, log);
  while (!state.over) {
    if (state.turn >= rules.maxTurns) {
      endGame(state, { winner: null, type: 'unfinished' });
      break;
    }
    takeTurn(state);
  }
  const n = state.players.length;
  return {
    ...state.result,
    turns: state.turn,
    rounds: state.turn / n,
    firstPlayer: state.firstPlayer,
    coinFlip: state.coinFlip,
    pileLeft: state.drawPile.length,
    reshuffles: state.reshuffles,
    waves: state.wave,
    history: state.history,
    players: state.players.map((p) => ({
      seat: p.seat,
      strategy: p.bot.name,
      turnOrder: (p.seat - state.firstPlayer + n) % n,
      foundation: p.foundation.rank,
      foundationSuit: p.foundation.suit,
      startHeight: p.startHeight,
      finalHeight: p.tower.length,
      alive: p.alive,
      won: state.result.winner === p.seat,
      stats: p.stats,
    })),
  };
}
