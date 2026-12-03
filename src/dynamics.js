/**
 * Does a game swing back and forth, or does whoever gets ahead early just win?
 * Works on the per-turn tower heights that runGame records in `history`.
 * "Leader" = the single player with the tallest tower (ties = nobody leads).
 */

const uniqueLeader = (h) => {
  const max = Math.max(...h);
  const at = h.reduce((acc, v, i) => (v === max ? [...acc, i] : acc), []);
  return at.length === 1 ? at[0] : null;
};

export function analyzeGame(r, target) {
  const hist = r.history;
  const N = hist[0].heights.length;
  const w = r.winner;
  let leadChanges = 0;
  let last = null;
  let maxDeficit = 0; // biggest gap (in stories) the eventual winner was ever behind by
  let lockTurn = 0; // turn after which the winner led for good
  let collapses = 0; // a tower losing 2+ stories in one turn
  let bigFalls = 0; // a tower within 2 of the target knocked down to half height or less
  let loserNearWin = false; // a loser reached target-1 at some point
  let tenseTurns = 0; // turns where somebody is within 2 stories of winning
  const peak = new Array(N).fill(0);
  for (let t = 0; t < hist.length; t++) {
    const h = hist[t].heights;
    const L = uniqueLeader(h);
    if (L !== null) {
      if (last !== null && L !== last) leadChanges++;
      last = L;
    }
    if (w != null) {
      const deficit = Math.max(...h.filter((_, i) => i !== w)) - h[w];
      maxDeficit = Math.max(maxDeficit, deficit);
      if (L !== w) lockTurn = t + 1;
    }
    if (t > 0) {
      const prev = hist[t - 1].heights;
      for (let i = 0; i < N; i++) {
        if (prev[i] - h[i] >= 2) collapses++;
        if (peak[i] >= target - 2 && prev[i] >= target - 2 && h[i] <= Math.floor(target / 2)) bigFalls++;
      }
    }
    for (let i = 0; i < N; i++) {
      peak[i] = Math.max(peak[i], h[i]);
      if (i !== w && h[i] >= target - 1) loserNearWin = true;
    }
    if (h.some((x) => x >= target - 2)) tenseTurns++;
  }
  const turns = hist.length - 1;
  return {
    leadChanges,
    maxDeficit,
    lockFraction: w == null || turns === 0 ? null : Math.min(1, lockTurn / turns),
    collapses,
    bigFalls,
    loserNearWin,
    tense: turns ? tenseTurns / turns : 0,
    leaderAt: (round) => {
      const t = round * N;
      if (t >= hist.length) return undefined; // game already over
      return uniqueLeader(hist[t].heights);
    },
  };
}

export function analyzeDynamics(results, rules) {
  const N = rules.players;
  const T = rules.targetHeight;
  const decisive = results.filter((r) => r.winner != null);
  const g = decisive.map((r) => ({ r, a: analyzeGame(r, T) }));
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
  const share = (f) => g.filter(f).length / (g.length || 1);

  const leaderRounds = [1, 2, 3, 4, 6, 8].map((round) => {
    let reached = 0;
    let led = 0;
    let leaderWon = 0;
    for (const { r, a } of g) {
      const L = a.leaderAt(round);
      if (L === undefined) continue;
      reached++;
      if (L === null) continue;
      led++;
      if (L === r.winner) leaderWon++;
    }
    return { round, reached: reached / g.length, hasLeader: reached ? led / reached : NaN, leaderWins: led ? leaderWon / led : NaN };
  });

  const lock = g.map((x) => x.a.lockFraction).filter((x) => x != null);
  const changes = g.map((x) => x.a.leadChanges);
  return {
    games: g.length,
    fair: 1 / N,
    leadChanges: mean(changes),
    noLeadChange: share((x) => x.a.leadChanges === 0),
    threePlusChanges: share((x) => x.a.leadChanges >= 3),
    winnerEverBehind: share((x) => x.a.maxDeficit >= 1),
    comeback2: share((x) => x.a.maxDeficit >= 2),
    comeback3: share((x) => x.a.maxDeficit >= 3),
    lockMean: mean(lock),
    lockEarly: lock.filter((x) => x <= 0.25).length / (lock.length || 1),
    lockLate: lock.filter((x) => x >= 0.75).length / (lock.length || 1),
    collapsesPerGame: mean(g.map((x) => x.a.collapses)),
    bigFallGames: share((x) => x.a.bigFalls > 0),
    loserNearWin: share((x) => x.a.loserNearWin),
    tense: mean(g.map((x) => x.a.tense)),
    leaderRounds,
  };
}

export function formatDynamics(d, rules) {
  const p = (x) => (Number.isFinite(x) ? (100 * x).toFixed(1) + '%' : '-');
  const lines = [
    '',
    '## Dynamics (decisive games; "leader" = sole tallest tower)',
    `Lead changes per game: ${d.leadChanges.toFixed(2)} · games with no lead change: ${p(d.noLeadChange)} · 3 or more: ${p(d.threePlusChanges)}`,
    `Winner was behind at some point: ${p(d.winnerEverBehind)} · by 2+ stories: ${p(d.comeback2)} · by 3+: ${p(d.comeback3)}`,
    `Tower within 2 of winning later knocked down to ${Math.floor(rules.targetHeight / 2)} or less: ${p(d.bigFallGames)} of games · towers losing 2+ stories in one turn: ${d.collapsesPerGame.toFixed(2)} per game`,
    `A loser got within 1 story of winning: ${p(d.loserNearWin)} · turns where someone is within 2 of winning: ${p(d.tense)}`,
    '',
    'Does the early leader win?',
    ...d.leaderRounds.map(
      (l) => `  after round ${l.round}: ${p(l.reached)} of games still going, ${p(l.hasLeader)} have a sole leader, who goes on to win ${p(l.leaderWins)} (fair ${p(d.fair)})`,
    ),
  ];
  return lines.join('\n');
}
