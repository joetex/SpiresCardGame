#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { makeRules, runGame } from './engine.js';
import { makeBot, STRATEGIES } from './bots.js';
import { mulberry32 } from './rng.js';
import { aggregate, formatReport, formatMatrix, table, formatWaves } from './stats.js';
import { evaluate, skillGap } from './evaluate.js';
import { RULESETS, ALTERNATIVES, getRuleset } from './rulesets.js';
import { analyzeDynamics, formatDynamics } from './dynamics.js';
import { analyzeEconomy, formatEconomy } from './economy.js';

const pct = (x) => (100 * x).toFixed(1) + '%';

const HELP = `Spires simulator

Usage: node src/simulate.js [options]

What to run (default: full reports for 2p/1 deck and 4p/2 decks)
  --journey                Replay every rule version (v0 … v4) plus the alternatives
                           that were tried, as Markdown tables (see docs/BALANCE.md).
  --matrix                 2-player round robin between every strategy.
  --players <2|3|4>        Full report for one player count only.

Rules
  --ruleset <id>           Start from a named version: ${RULESETS.map((r) => r.id).join(', ')} (default v0 = as written).
  --variant <name>         standard (7 stories) | skirmish (5) | long (9 + one reshuffle).
  --target <n>             Stories needed to win.
  --start-stories <n>      Stories each tower starts with (Foundation included).
  --build <1|2>            Most cards one Build may place.
  --strict                 Ties miss: an attack must be strictly higher than its target.
  --foundation-rule <r>    exposed | after-build | catapult-only | fortified.
  --grace <n>              No attacks during the first n rounds.
  --first <rule>           Who starts: lowest | highest | random Foundation.
  --reshuffles <n|unlimited>  Times the discard pile is shuffled into a new draw pile when it runs out
                           (rulebook: 0; long-game variant: 1).
  --wave-hand <n>          Waves mode: cards dealt per wave (default 7).
  --ffa <win|eliminate>    3-4 players: does a topple win the game, or eliminate that player?
  --decks <n>              Override deck count (default: 1, or 2 for 4 players).

Simulation
  --games <n>              Games per configuration (default 10000).
  --strategies <a,b,...>   Bot per seat, repeated to fill the seats (default balanced).
                           Choices: ${STRATEGIES.join(', ')}
  --foundation <mode>      How heuristic bots pick a Foundation: high | mid | low | random.
  --seed <n>               RNG seed (default 12345).
  --log                    Print a play-by-play of every game (use with --games 1).
  --json <file>            Also write the aggregated stats to a JSON file.
  --help`;

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`Unexpected argument ${a}`);
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) o[key] = true;
    else o[key] = argv[++i];
  }
  return o;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(HELP);
  process.exit(0);
}

const games = +(args.games ?? 10000);
const seed = +(args.seed ?? 12345);
const foundation = args.foundation ?? 'high';
const strategies = String(args.strategies ?? 'balanced').split(',');
const log = args.log ? (s) => console.log(s) : null;
const ruleset = getRuleset(args.ruleset ?? 'v0');
const jsonOut = {};
const num = (k) => (args[k] !== undefined ? +args[k] : undefined);

/** Rules for a player count: the chosen ruleset, then any explicit flags on top. */
function rulesFor(players, extra = {}) {
  const flags = {
    decks: num('decks'),
    variant: args.variant,
    targetHeight: num('target'),
    startStories: num('start-stories'),
    buildCount: num('build'),
    strictHit: args.strict ? true : undefined,
    foundationRule: args['foundation-rule'],
    graceRounds: num('grace'),
    firstPlayerRule: args.first,
    ffaTopple: args.ffa,
    waveHand: num('wave-hand'),
    reshuffles: args.reshuffles === 'unlimited' ? Infinity : num('reshuffles'),
  };
  // Drop unset flags so they don't overwrite the ruleset with undefined.
  const set = Object.fromEntries(Object.entries(flags).filter(([, v]) => v !== undefined));
  return makeRules({ players, ...(ruleset[players] ?? ruleset[players >= 4 ? 4 : 2]), ...set, ...extra });
}

function simulate(players, strats, opts = {}) {
  const rules = rulesFor(players);
  const rng = mulberry32(opts.seed ?? seed);
  const seats = Array.from({ length: players }, (_, i) => strats[i % strats.length]);
  const results = [];
  for (let g = 0; g < (opts.games ?? games); g++) {
    // Rotate which strategy sits where so seat order doesn't bias strategy results.
    const rot = seats.map((_, i) => seats[(i + g) % seats.length]);
    if (log) console.log(`\n--- Game ${g + 1} ---`);
    results.push(runGame(rules, rot.map((s) => makeBot(s, rng, foundation)), rng, log));
  }
  return { rules, results };
}

function runConfig(players) {
  const t0 = performance.now();
  const { rules, results } = simulate(players, strategies);
  const agg = aggregate(results, rules);
  const label = `${players} players, ${rules.decks} deck(s) — ruleset ${ruleset.id} (${ruleset.name}) — bots: ${strategies.join(', ')}`;
  console.log('\n' + formatReport(agg, `SPIRES: ${label}`));
  if (rules.waves) console.log(formatWaves(results));
  const dyn = analyzeDynamics(results, rules);
  console.log(formatDynamics(dyn, rules));
  agg.dynamics = dyn;
  const eco = analyzeEconomy(results, rules);
  console.log(formatEconomy(eco));
  agg.economy = eco;
  console.log(`\n(${((performance.now() - t0) / 1000).toFixed(1)}s)`);
  jsonOut[`${players}p`] = agg;
}

function runMatrix() {
  const names = STRATEGIES;
  const per = Math.max(2, Math.round(games / 5));
  const m = Object.fromEntries(names.map((r) => [r, Object.fromEntries(names.map((c) => [c, { games: 0, wins: 0 }]))]));
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const { results } = simulate(2, [names[i], names[j]], { games: per, seed: seed + i * 31 + j });
      for (const r of results)
        for (const p of r.players) {
          const other = names[p.strategy === names[i] ? j : i];
          m[p.strategy][other].games++;
          if (p.won) m[p.strategy][other].wins++;
        }
    }
  console.log(`\nRuleset ${ruleset.id}: ${ruleset.name}`);
  console.log(formatMatrix(names, m, per));
  jsonOut.matrix = m;
}

// ---------- --journey: the balancing story, as Markdown ----------

const mdTable = (headers, rows) =>
  [`| ${headers.join(' | ')} |`, `| ${headers.map((_, i) => (i === 0 ? '---' : '---:')).join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const COLS = ['Over on turn 1', 'Seat win rates (1st → last)', 'Tower wins', 'Topple wins', 'Deck-out wins', 'Truce / cannot finish', 'Median rounds'];

function row(label, e, players) {
  const cells = [
    label,
    pct(e.turn1),
    e.seatRates.map((r) => (100 * r).toFixed(0)).join(' / ') + '%',
    pct(e.tower),
    pct(e.topple),
    pct(e.deckout),
    `${pct(e.agg.outcomes.truce / e.agg.games)} / ${pct(e.agg.outcomes.unfinished / e.agg.games)}`,
    e.medianRounds.toFixed(1),
  ];
  return cells;
}

function runJourney() {
  const opts = (players) => ({ players, games, seed, strategies, foundation });
  const out = [];
  out.push(`<!-- Generated by: node src/simulate.js --journey --games ${games} --seed ${seed} -->`);
  out.push(`Bots: ${strategies.join(', ')} · ${games.toLocaleString()} games per row · seed ${seed}`);
  for (const players of [2, 4]) {
    out.push('', `### ${players} players, ${players === 4 ? 2 : 1} deck${players === 4 ? 's' : ''}`, '');
    const headers = ['Version', ...COLS, ...(players === 2 ? ['Balanced bot vs random'] : [])];
    const rows = RULESETS.map((v) => {
      const e = evaluate(v[players], opts(players));
      const r = row(`**${v.id}** ${v.name}`, e, players);
      if (players === 2) r.push(pct(skillGap(v[players], Math.max(500, Math.round(games / 5)), seed)));
      return r;
    });
    out.push(mdTable(headers, rows));
    out.push('', `Fair seat win rate: ${pct(1 / players)}.`);
  }
  out.push('', '### Alternatives tried for the turn-1 problem', '');
  for (const players of [2, 4]) {
    out.push(`${players} players (topple wins, as written):`, '');
    out.push(mdTable(['Fix', ...COLS], ALTERNATIVES.turn1.map(([label, r]) => row(label, evaluate(r, opts(players)), players))), '');
  }
  out.push('### Alternatives tried to make tower wins possible', '');
  for (const players of [2, 4]) {
    out.push(`${players} players${players === 4 ? ' (topple eliminates)' : ''}:`, '');
    const extra = players === 4 ? { ffaTopple: 'eliminate' } : {};
    out.push(mdTable(['Rules', ...COLS], ALTERNATIVES.tower.map(([label, r]) => row(label, evaluate({ ...r, ...extra }, opts(players)), players))), '');
  }
  out.push('### Who goes first (two-story start, build up to two)', '');
  const first = [];
  for (const [players, target, ffa] of [[2, 7, 'win'], [2, 8, 'win'], [4, 7, 'eliminate'], [4, 8, 'eliminate']])
    for (const fp of ['lowest', 'highest', 'random']) {
      const e = evaluate({ startStories: 2, buildCount: 2, targetHeight: target, firstPlayerRule: fp, ffaTopple: ffa }, opts(players));
      first.push([`${players}p, target ${target}, ${fp} Foundation first`, e.seatRates.map((r) => (100 * r).toFixed(0)).join(' / ') + '%', pct(e.tower), pct(e.deckout), e.medianRounds.toFixed(1)]);
    }
  out.push(mdTable(['Setup', 'Seat win rates (1st → last)', 'Tower wins', 'Deck-out wins', 'Median rounds'], first));
  console.log(out.join('\n'));
}

if (args.journey || args.compare) runJourney();
else if (args.matrix) runMatrix();
else if (args.players) runConfig(+args.players);
else {
  runConfig(2);
  runConfig(4);
}
if (args.json) {
  writeFileSync(args.json, JSON.stringify(jsonOut, (k, v) => (Number.isFinite(v) || typeof v !== 'number' ? v : null), 2));
  console.log(`\nWrote ${args.json}`);
}
