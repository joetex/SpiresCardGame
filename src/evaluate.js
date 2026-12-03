import { makeRules, runGame } from './engine.js';
import { makeBot } from './bots.js';
import { mulberry32 } from './rng.js';
import { aggregate } from './stats.js';

/**
 * Play `games` games under one rule set and boil the result down to the balance numbers
 * used by --compare, --sweep and --journey.
 */
export function evaluate(ruleOverrides, { players, games = 10000, seed = 12345, strategies = ['balanced'], foundation = 'high' }) {
  const rules = makeRules({ players, ...ruleOverrides });
  const rng = mulberry32(seed);
  const seats = Array.from({ length: players }, (_, i) => strategies[i % strategies.length]);
  const results = [];
  for (let g = 0; g < games; g++) {
    const rot = seats.map((_, i) => seats[(i + g) % seats.length]);
    results.push(runGame(rules, rot.map((s) => makeBot(s, rng, foundation)), rng));
  }
  const a = aggregate(results, rules);
  const o = a.outcomes;
  const seatRates = a.byOrder.map((s) => s.wins / s.games);
  const fair = 1 / players;
  return {
    rules,
    agg: a,
    turn1: results.filter((r) => r.turns <= 1).length / games,
    round1: results.filter((r) => r.turns <= players).length / games,
    seatRates,
    seatSpread: Math.max(...seatRates.map((r) => Math.abs(r - fair))),
    tower: o.tower / games,
    topple: (o.topple + o['last-standing']) / games,
    deckout: (o['deckout-height'] + o['deckout-sum']) / games,
    noWinner: (o.truce + o.unfinished) / games,
    medianRounds: a.rounds.median,
    nearWin: a.reachedNearWin / games,
  };
}

/** How much skill matters: `balanced` vs `random` win rate in 2-player games under these rules. */
export function skillGap(ruleOverrides, games = 2000, seed = 999) {
  const e = evaluate(ruleOverrides, { players: 2, games, seed, strategies: ['balanced', 'random'] });
  const s = e.agg.byStrategy.balanced;
  return s.wins / s.seats;
}
