import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack, applyAction, legalActions, makeRules, runGame, parryValue, newStats } from '../src/engine.js';
import { makeBot, STRATEGIES } from '../src/bots.js';
import { card } from '../src/cards.js';
import { mulberry32 } from '../src/rng.js';

const player = (seat, tower, hand = [], wall = null) => ({
  seat, tower, hand, wall, alive: true,
  stats: { ...newStats(), maxHeight: tower.length },
});
const stateWith = (players, pile = []) => ({ rules: makeRules({ players: players.length }), players, turn: 0, drawPile: pile, discard: [], reshufflesLeft: 0, over: false, result: null, rng: Math.random });

test('rulebook step 2: 7♠ destroys 5♦, carry of 2 does not beat the 6♥ Foundation', () => {
  const ben = player(1, [card(6, 'H'), card(5, 'D')]);
  const r = resolveAttack([card(7, 'S')], ben);
  assert.equal(r.storiesDestroyed, 1);
  assert.equal(r.toppled, false);
});

test('rulebook step 5: pair of 8s (one Spade) destroys 10♦, carry 6 bounces off Q♣', () => {
  const ana = player(0, [card(12, 'C'), card(10, 'D')]);
  const r = resolveAttack([card(8, 'S'), card(8, 'H')], ana);
  assert.equal(r.storiesDestroyed, 1);
  assert.equal(r.carried, 0);
});

test('rulebook step 7: Ace giant-kills a King', () => {
  const ana = player(0, [card(12, 'C'), card(13, 'H')]);
  const r = resolveAttack([card(1, 'D')], ana);
  assert.equal(r.giantKill, true);
  assert.equal(r.storiesDestroyed, 1);
});

test('Ace is worth 1 against non-face cards', () => {
  assert.equal(resolveAttack([card(1, 'S')], player(0, [card(9, 'C'), card(2, 'H')])).hit, false);
  assert.equal(resolveAttack([card(1, 'S')], player(0, [card(9, 'C'), card(1, 'H')])).hit, true);
});

test('Wall absorbs a non-Spade attack; Spade carries through Wall into the tower and can topple', () => {
  const d = player(1, [card(4, 'H')], [], card(5, 'C'));
  const plain = resolveAttack([card(10, 'H')], d);
  assert.deepEqual(plain.destroyed.map((t) => t.kind), ['wall']);
  const spade = resolveAttack([card(9, 'S')], d);
  assert.deepEqual(spade.destroyed.map((t) => t.kind), ['wall', 'story']);
  assert.equal(spade.toppled, true);
});

test('stacking rule: only equal-or-lower, except Hearts', () => {
  const p = player(0, [card(6, 'C')], [card(7, 'S'), card(6, 'D'), card(9, 'H')]);
  const builds = legalActions(stateWith([p, player(1, [card(5, 'C')])]), p).filter((a) => a.type === 'build');
  assert.deepEqual(builds.map((a) => a.cards[0].rank).sort(), [6, 9]);
});

test('building a Diamond draws a card; reaching 7 stories wins', () => {
  const p = player(0, [13, 12, 11, 10, 9].map((r) => card(r, 'C')), [card(8, 'D'), card(2, 'C')]);
  const s = stateWith([p, player(1, [card(5, 'C')])], [card(3, 'S')]);
  applyAction(s, p, { type: 'build', cards: [p.hand[0]] });
  assert.equal(p.hand.length, 2);
  applyAction(s, p, { type: 'build', cards: [p.hand[0]] });
  assert.deepEqual(s.result, { winner: 0, type: 'tower' });
});

test('every strategy completes 200 games in both configurations', () => {
  for (const players of [2, 4]) {
    const rng = mulberry32(7);
    const rules = makeRules({ players });
    for (let g = 0; g < 200; g++) {
      const bots = Array.from({ length: players }, (_, i) => makeBot(STRATEGIES[(g + i) % STRATEGIES.length], rng));
      const r = runGame(rules, bots, rng);
      assert.ok(r.type);
      const totalCards = 52 * rules.decks;
      assert.ok(r.turns > 0 && r.turns < totalCards);
    }
  }
});

test('two-story start: everyone begins with 2 stories (or 1 if no legal card)', () => {
  const rng = mulberry32(3);
  const rules = makeRules({ players: 2, startStories: 2 });
  for (let g = 0; g < 50; g++) {
    const bots = [makeBot('balanced', rng), makeBot('balanced', rng)];
    const r = runGame({ ...rules, maxTurns: 0 }, bots, rng);
    for (const p of r.players) assert.ok(p.finalHeight === 2 || p.finalHeight === 1);
  }
});

test('build up to two: second card must stack on the first; reaching the target mid-build wins', () => {
  const p = player(0, [card(10, 'C')], [card(9, 'S'), card(10, 'D'), card(4, 'C')]);
  const s = stateWith([p, player(1, [card(5, 'C')])]);
  s.rules.buildCount = 2;
  const doubles = legalActions(s, p).filter((a) => a.type === 'build' && a.cards.length === 2);
  assert.ok(doubles.every((a) => a.cards[1].suit === 'H' || a.cards[1].rank <= a.cards[0].rank));
  assert.ok(doubles.some((a) => a.cards[0].rank === 10 && a.cards[1].rank === 9));
  assert.ok(!doubles.some((a) => a.cards[0].rank === 9 && a.cards[1].rank === 10));
});

test('ties miss with strict hits', () => {
  const d = player(1, [card(9, 'C'), card(6, 'H')]);
  assert.equal(resolveAttack([card(6, 'S')], d, 'normal', false).hit, true);
  assert.equal(resolveAttack([card(6, 'S')], d, 'normal', true).hit, false);
});

test('Walls can stop the Catapult', () => {
  const d = player(1, [card(9, 'C'), card(3, 'H')], [], card(4, 'C'));
  assert.equal(resolveAttack([card(10, 'S')], d).storiesDestroyed, 1);
  const r = resolveAttack([card(10, 'S')], d, 'normal', false, { wallStopsCarry: true });
  assert.equal(r.wallDestroyed, true);
  assert.equal(r.storiesDestroyed, 0);
});

test('Parry adds to the first target; half parry adds half rounded up; giant-killer ignores it', () => {
  const d = player(1, [card(9, 'C'), card(6, 'H')]);
  assert.equal(resolveAttack([card(8, 'H')], d, 'normal', false, { firstBonus: 3 }).hit, false); // 6+3 > 8
  assert.equal(resolveAttack([card(8, 'H')], d, 'normal', false, { firstBonus: 2 }).hit, true); // 6+2 = 8
  assert.equal(parryValue({ parry: 'half' }, card(5, 'C')), 3);
  assert.equal(parryValue({ parry: true }, card(5, 'C')), 5);
  const k = player(1, [card(13, 'C'), card(12, 'H')]);
  assert.equal(resolveAttack([card(1, 'S')], k, 'normal', false, { firstBonus: 7 }).giantKill, true);
});

test('Walls and Scrap can be switched off', () => {
  const p = player(0, [card(10, 'C')], [card(9, 'C'), card(4, 'D')]);
  const s = stateWith([p, player(1, [card(5, 'C')])]);
  s.rules.walls = false;
  s.rules.scrap = false;
  const types = new Set(legalActions(s, p).map((a) => a.type));
  assert.deepEqual([...types].sort(), ['attack', 'build']);
});

test('every named ruleset completes games in both configurations', async () => {
  const { RULESETS } = await import('../src/rulesets.js');
  for (const v of RULESETS)
    for (const players of [2, 4]) {
      const rng = mulberry32(11);
      const rules = makeRules({ players, ...v[players] });
      for (let g = 0; g < 50; g++) {
        const r = runGame(rules, Array.from({ length: players }, (_, i) => makeBot(STRATEGIES[(g + i) % STRATEGIES.length], rng)), rng);
        assert.ok(r.type && r.type !== 'unfinished', `${v.id} ${players}p`);
      }
    }
});

test('riposte: a higher card of the riposte suit cancels the attack and hits back for the difference', async () => {
  const { riposteEligible, riposteStrike } = await import('../src/engine.js');
  const rules = { riposte: 'S', riposteDamage: 'excess' };
  assert.equal(riposteEligible(rules, card(9, 'S'), 8), true);
  assert.equal(riposteEligible(rules, card(8, 'S'), 8), false); // must be strictly higher
  assert.equal(riposteEligible(rules, card(12, 'H'), 8), false); // wrong suit
  assert.equal(riposteStrike(rules, card(12, 'S'), 8).rank, 4);
  assert.equal(riposteStrike({ ...rules, riposteDamage: 'full' }, card(12, 'S'), 8).rank, 12);
  // A counter-blow of 1 is never a giant-killer.
  const k = player(0, [card(13, 'C'), card(12, 'H')]);
  assert.equal(resolveAttack([riposteStrike(rules, card(9, 'D'), 8)], k).hit, false);
});

test('supported attack: adds half the support card, and defence suits cannot attack alone', async () => {
  const { effectiveAttack } = await import('../src/engine.js');
  const rules = { supportAttack: 'half', defenseSuits: ['H', 'D'], defenseCanBuild: true };
  const a = { type: 'attack', cards: [card(6, 'S'), card(9, 'H')], support: true };
  a.support = a.cards[1];
  assert.equal(effectiveAttack(rules, a).reduce((s, c) => s + c.rank, 0), 11);
  const p = player(0, [card(10, 'C')], [card(9, 'H'), card(6, 'S')]);
  const s = stateWith([p, player(1, [card(5, 'C')])]);
  Object.assign(s.rules, rules);
  const attacks = legalActions(s, p).filter((x) => x.type === 'attack');
  assert.ok(attacks.every((x) => x.cards[0].suit === 'S'));
  assert.ok(attacks.some((x) => x.support?.suit === 'H'));
});

test('waves: every named ruleset finishes with waves and Guard on', async () => {
  const { RULESETS } = await import('../src/rulesets.js');
  for (const v of RULESETS)
    for (const players of [2, 4]) {
      const rng = mulberry32(13);
      const rules = makeRules({ players, ...v[players], waves: true, guard: true, waveStart: 'trailing' });
      for (let g = 0; g < 30; g++) {
        const r = runGame(rules, Array.from({ length: players }, (_, i) => makeBot(STRATEGIES[(g + i) % STRATEGIES.length], rng)), rng);
        assert.ok(r.type && r.type !== 'unfinished', `${v.id} ${players}p`);
        assert.ok(r.players.every((p) => p.stats.cardsIn.turn === 0), 'no per-turn draws in waves');
      }
    }
});
