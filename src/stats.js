import { rankLabel } from './cards.js';

const pct = (x, d = 1) => (Number.isFinite(x) ? (100 * x).toFixed(d) + '%' : '-');
const num = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '-');

function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

function describe(values) {
  const s = [...values].sort((a, b) => a - b);
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  return { mean, min: s[0], p10: quantile(s, 0.1), median: quantile(s, 0.5), p90: quantile(s, 0.9), max: s[s.length - 1] };
}

/** 95% margin of error for a proportion, so readers can tell signal from noise. */
const moe = (p, n) => 1.96 * Math.sqrt((p * (1 - p)) / n);

export function table(headers, rows, align) {
  const all = [headers, ...rows].map((r) => r.map(String));
  const widths = headers.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const fmt = (r) => r.map((c, i) => ((align?.[i] ?? (i === 0 ? 'l' : 'r')) === 'l' ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
  return [fmt(all[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...all.slice(1).map(fmt)].join('\n');
}

const OUTCOMES = [
  ['tower', 'Win: raised the tower'],
  ['topple', 'Win: toppled a Foundation'],
  ['last-standing', 'Win: last lord standing'],
  ['deckout-height', 'Win: deck-out, taller tower'],
  ['deckout-sum', 'Win: deck-out, tie-break on sum'],
  ['truce', 'No winner: truce'],
  ['unfinished', 'Cannot finish (turn cap)'],
];

export function aggregate(results, rules) {
  const n = results.length;
  const N = rules.players;
  const outcomes = Object.fromEntries(OUTCOMES.map(([k]) => [k, 0]));
  for (const r of results) outcomes[r.type]++;

  const byOrder = Array.from({ length: N }, () => ({ games: 0, wins: 0 }));
  const byStrategy = {};
  const byFoundation = {};
  const actions = { build: 0, attack: 0, wall: 0, scrap: 0, guard: 0 };
  const tot = {};
  const winnerFoundation = [];
  const loserFoundation = [];
  const winnerHeight = [];
  const loserHeight = [];
  let coinFlips = 0;
  let reachedNearWin = 0;
  let playerTurns = 0;

  for (const r of results) {
    if (r.coinFlip) coinFlips++;
    if (r.players.some((p) => p.stats.maxHeight >= rules.targetHeight - 1)) reachedNearWin++;
    for (const p of r.players) {
      byOrder[p.turnOrder].games++;
      if (p.won) byOrder[p.turnOrder].wins++;
      const s = (byStrategy[p.strategy] ??= { seats: 0, wins: 0 });
      s.seats++;
      if (p.won) s.wins++;
      const f = (byFoundation[p.foundation] ??= { seats: 0, wins: 0 });
      f.seats++;
      if (p.won) f.wins++;
      if (r.winner != null) {
        (p.won ? winnerFoundation : loserFoundation).push(p.foundation);
        (p.won ? winnerHeight : loserHeight).push(p.finalHeight);
      }
      for (const [k, v] of Object.entries(p.stats.actions)) {
        actions[k] += v;
        playerTurns += v;
      }
      for (const [k, v] of Object.entries(p.stats)) if (typeof v === 'number') tot[k] = (tot[k] ?? 0) + v;
    }
  }

  return {
    rules,
    games: n,
    outcomes,
    decisive: n - outcomes.truce - outcomes.unfinished,
    turns: describe(results.map((r) => r.turns)),
    rounds: describe(results.map((r) => r.rounds)),
    pileLeft: describe(results.map((r) => r.pileLeft)),
    byOrder,
    byStrategy,
    byFoundation,
    actions,
    playerTurns,
    tot,
    winnerFoundation: winnerFoundation.length ? describe(winnerFoundation).mean : NaN,
    loserFoundation: loserFoundation.length ? describe(loserFoundation).mean : NaN,
    winnerHeight: winnerHeight.length ? describe(winnerHeight).mean : NaN,
    loserHeight: loserHeight.length ? describe(loserHeight).mean : NaN,
    coinFlips,
    reachedNearWin,
    reshuffleGames: results.filter((r) => r.reshuffles > 0).length,
  };
}

export function formatReport(a, title) {
  const { rules, games: n } = a;
  const N = rules.players;
  const out = [];
  const h = (s) => out.push('', `## ${s}`);
  out.push('='.repeat(72), title, '='.repeat(72));
  out.push(
    `${n.toLocaleString()} games · ${N} players · ${rules.decks} deck(s) · variant "${rules.variant}" (target ${rules.targetHeight} stories, ${rules.reshuffles} reshuffle)` +
      (N > 2 ? ` · topple = ${rules.ffaTopple}` : '') +
      ` · Foundation ${rules.foundationRule} · ${rules.graceRounds} grace round(s)`,
  );

  h('Final results');
  out.push(
    table(
      ['Outcome', 'Games', 'Share'],
      OUTCOMES.filter(([k]) => a.outcomes[k] > 0 || ['tower', 'topple', 'truce', 'unfinished'].includes(k)).map(([k, label]) => [
        label,
        a.outcomes[k].toLocaleString(),
        pct(a.outcomes[k] / n),
      ]),
    ),
  );
  const deck = a.outcomes['deckout-height'] + a.outcomes['deckout-sum'] + a.outcomes.truce;
  out.push(
    '',
    `Decisive: ${pct(a.decisive / n)} · ended by a "real" win (tower/topple${N > 2 ? '/last standing' : ''}): ${pct((a.outcomes.tower + a.outcomes.topple + a.outcomes['last-standing']) / n)} · went to deck-out: ${pct(deck / n)}`,
  );
  out.push(`Games where somebody got within one story of winning: ${pct(a.reachedNearWin / n)}`);

  h('Seat balance (turn order)');
  const fair = 1 / N;
  out.push(
    table(
      ['Turn order', 'Win rate', '±95%', 'vs fair ' + pct(fair, 0)],
      a.byOrder.map((o, i) => {
        const p = o.wins / o.games;
        return [i === 0 ? '1st (lower Foundation)' : `${i + 1}${['', 'nd', 'rd', 'th'][i]}`, pct(p), pct(moe(p, o.games)), (p - fair >= 0 ? '+' : '') + pct(p - fair)];
      }),
    ),
  );
  out.push(`Coin flips for first player: ${pct(a.coinFlips / n)} of games`);

  if (Object.keys(a.byStrategy).length > 1) {
    h('Strategy win rates (per seat played)');
    out.push(
      table(
        ['Strategy', 'Seats', 'Win rate', '±95%'],
        Object.entries(a.byStrategy)
          .sort((x, y) => y[1].wins / y[1].seats - x[1].wins / x[1].seats)
          .map(([k, s]) => [k, s.seats.toLocaleString(), pct(s.wins / s.seats), pct(moe(s.wins / s.seats, s.seats))]),
      ),
    );
  }

  h('Foundation choice');
  out.push(
    table(
      ['Foundation', 'Times chosen', 'Share', 'Win rate'],
      Object.entries(a.byFoundation)
        .sort((x, y) => x[0] - y[0])
        .map(([r, f]) => [rankLabel(+r), f.seats.toLocaleString(), pct(f.seats / (n * N)), pct(f.wins / f.seats)]),
    ),
  );
  out.push(`Average Foundation value: winners ${num(a.winnerFoundation)} vs losers ${num(a.loserFoundation)}`);

  h('Game length');
  out.push(
    table(
      ['Measure', 'Mean', 'Min', 'P10', 'Median', 'P90', 'Max'],
      [
        ['Turns (all players)', a.turns],
        ['Turns per player', a.rounds],
        ['Cards left in draw pile', a.pileLeft],
      ].map(([k, d]) => [k, num(d.mean, 1), num(d.min, 1), num(d.p10, 1), num(d.median, 1), num(d.p90, 1), num(d.max, 1)]),
    ),
  );
  if (rules.reshuffles) out.push(`Games that used the reshuffle: ${pct(a.reshuffleGames / n)}`);
  out.push(`Final tower height: winners ${num(a.winnerHeight)} vs losers ${num(a.loserHeight)} stories`);

  h('Action mix');
  out.push(
    table(
      ['Action', 'Share of turns', 'Per player per game'],
      Object.entries(a.actions).map(([k, v]) => [k, pct(v / a.playerTurns), num(v / (n * N))]),
    ),
  );

  h('Combat and suit powers');
  const t = a.tot;
  const attacks = t.hits + t.misses;
  const pp = (v) => num(v / (n * N));
  out.push(
    table(
      ['Metric', 'Value'],
      [
        ['Attack hit rate', pct(t.hits / attacks)],
        ['Attacks that were pairs', pct(t.pairAttacks / attacks)],
        ['Stories destroyed per attack', num(t.storiesDestroyed / attacks)],
        ['Attacks that hit a Wall first', pct(t.wallAbsorbs / attacks)],
        ['Catapult carry-throughs (per attack)', pct(t.catapultCarries / attacks)],
        ['Extra targets destroyed by carry-through', t.catapultExtraTargets.toLocaleString()],
        ['Giant-killer Ace kills per player-game', pp(t.giantKills)],
        ['Heart builds over a lower top per player-game', pp(t.heartOverrides)],
        ['Diamond bonus draws per player-game', pp(t.diamondDraws)],
        ['Walls destroyed per player-game', pp(t.wallsDestroyed)],
        ['Cards scrapped per player-game', pp(t.scrappedCards)],
        ['Hand-limit discards per player-game', pp(t.handLimitDiscards)],
      ],
    ),
  );
  return out.join('\n');
}

export function formatMatrix(names, m, gamesPer) {
  const rows = names.map((r) => [r, ...names.map((c) => (r === c ? '—' : pct(m[r][c].wins / m[r][c].games))), pct(names.reduce((s, c) => s + (c === r ? 0 : m[r][c].wins), 0) / names.reduce((s, c) => s + (c === r ? 0 : m[r][c].games), 0))]);
  return [
    '='.repeat(72),
    `Strategy matchups, 2 players / 1 deck (${gamesPer.toLocaleString()} games per pairing, seats alternated)`,
    'Row strategy win rate against the column strategy (truces count as non-wins)',
    '='.repeat(72),
    table(['row vs col', ...names, 'overall'], rows),
  ].join('\n');
}

/** Waves mode: how many waves games last, overall and by how they ended. */
export function formatWaves(results) {
  const n = results.length;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  const dist = {};
  const byType = {};
  for (const r of results) {
    dist[r.waves] = (dist[r.waves] ?? 0) + 1;
    (byType[r.type] ??= []).push(r.waves);
  }
  const startHeights = results.flatMap((r) => r.players.map((p) => p.startHeight));
  const hDist = {};
  for (const h of startHeights) hDist[h] = (hDist[h] ?? 0) + 1;
  return [
    '',
    '## Waves',
    `Waves per game: mean ${mean(results.map((r) => r.waves)).toFixed(2)} · ` +
      Object.entries(dist).map(([w, c]) => `${w}: ${pct(c / n)}`).join(' · '),
    'By how the game ended: ' + Object.entries(byType).map(([t, xs]) => `${t} ${mean(xs).toFixed(2)}`).join(' · '),
    'Starting tower height: ' + Object.entries(hDist).map(([h, c]) => `${h} stories ${pct(c / startHeights.length)}`).join(' · '),
  ].join('\n');
}
