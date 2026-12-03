/**
 * Card economy: where cards come from, where they go, how big hands get,
 * and whether a card advantage (or being under attack) decides games.
 * Uses the per-turn `history` (hand sizes) and per-player `stats` that runGame records.
 */

const sole = (xs) => {
  const max = Math.max(...xs);
  const at = xs.reduce((acc, v, i) => (v === max ? [...acc, i] : acc), []);
  return at.length === 1 ? at[0] : null;
};

export function analyzeEconomy(results, rules) {
  const N = rules.players;
  const pg = results.length * N; // player-games
  const income = { turn: 0, diamond: 0, scrap: 0, extra: 0, refill: 0, defend: 0, wave: 0 };
  const spend = { build: 0, attack: 0, support: 0, parry: 0, riposte: 0, scrap: 0, handLimit: 0, waveEnd: 0 };
  let emptyHandAttacks = 0, defendable = 0, undefendable = 0, attacks = 0, passes = 0;
  const handBefore = [];
  const lead = { sum: 0, n: 0 }; // actor's hand when their tower is the sole tallest
  const trail = { sum: 0, n: 0 }; // actor's hand when someone else's tower is the sole tallest
  const endWin = [], endLose = [];
  const cardLeader = [2, 4, 6].map((round) => ({ round, led: 0, won: 0, alsoTowerLeader: 0 }));

  for (const r of results) {
    for (const p of r.players) {
      const s = p.stats;
      for (const k of Object.keys(income)) income[k] += s.cardsIn[k];
      for (const k of Object.keys(spend)) spend[k] += s.cardsOut[k];
      emptyHandAttacks += s.attackedWithEmptyHand;
      defendable += s.attackedWithDefence;
      undefendable += s.attackedWithoutDefence;
      attacks += s.timesAttacked;
      passes += s.passes;
    }
    const h = r.history;
    for (let t = 1; t < h.length; t++) {
      const e = h[t];
      if (e.handBefore === undefined) continue;
      handBefore.push(e.handBefore);
      const towerLeader = sole(h[t - 1].heights);
      if (towerLeader === e.seat) {
        lead.sum += e.handBefore;
        lead.n++;
      } else if (towerLeader !== null) {
        trail.sum += e.handBefore;
        trail.n++;
      }
    }
    if (r.winner != null) {
      const last = h[h.length - 1].hands;
      r.players.forEach((p, i) => (p.won ? endWin : endLose).push(last[i]));
      for (const c of cardLeader) {
        const t = c.round * N;
        if (t >= h.length) continue;
        const L = sole(h[t].hands);
        if (L === null) continue;
        c.led++;
        if (L === r.winner) c.won++;
        if (sole(h[t].heights) === L) c.alsoTowerLeader++;
      }
    }
  }
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  const bucket = (lo, hi) => handBefore.filter((x) => x >= lo && x <= hi).length / (handBefore.length || 1);
  const totIn = Object.values(income).reduce((a, b) => a + b, 0);
  const totOut = Object.values(spend).reduce((a, b) => a + b, 0);
  return {
    fair: 1 / N,
    incomePer: Object.fromEntries(Object.entries(income).map(([k, v]) => [k, v / pg])),
    spendPer: Object.fromEntries(Object.entries(spend).map(([k, v]) => [k, v / pg])),
    inPer: totIn / pg,
    outPer: totOut / pg,
    hand: {
      mean: mean(handBefore),
      low: bucket(0, 1),
      b23: bucket(2, 3),
      b45: bucket(4, 5),
      b67: bucket(6, 7),
      over: bucket(8, 99),
    },
    handLeading: lead.n ? lead.sum / lead.n : NaN,
    handTrailing: trail.n ? trail.sum / trail.n : NaN,
    endWinner: mean(endWin),
    endLoser: mean(endLose),
    emptyHandAttacks: attacks ? emptyHandAttacks / attacks : 0,
    defendable: defendable + undefendable ? defendable / (defendable + undefendable) : NaN,
    passesPer: passes / pg,
    cardLeader: cardLeader.map((c) => ({ ...c, winRate: c.led ? c.won / c.led : NaN, overlap: c.led ? c.alsoTowerLeader / c.led : NaN })),
  };
}

export function formatEconomy(e) {
  const p = (x) => (Number.isFinite(x) ? (100 * x).toFixed(1) + '%' : '-');
  const n = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');
  const list = (o) => Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${n(v)}`).join(' · ');
  return [
    '',
    '## Card economy (per player per game unless noted)',
    `Cards in: ${n(e.inPer)} (${list(e.incomePer)})`,
    `Cards out: ${n(e.outPer)} (${list(e.spendPer)})`,
    `Hand size when choosing an action: mean ${n(e.hand.mean)} · 0–1 cards ${p(e.hand.low)} · 2–3 ${p(e.hand.b23)} · 4–5 ${p(e.hand.b45)} · 6–7 ${p(e.hand.b67)} · 8 (over the limit) ${p(e.hand.over)}`,
    `Hand when your tower leads ${n(e.handLeading)} vs when you trail ${n(e.handTrailing)} · hand at game end: winners ${n(e.endWinner)} vs losers ${n(e.endLoser)}`,
    `Attacks against an empty hand: ${p(e.emptyHandAttacks)}` +
      (Number.isFinite(e.defendable) ? ` · defender held a card that could parry/riposte: ${p(e.defendable)} of attacks` : '') +
      (e.passesPer > 0 ? ` · forced passes ${n(e.passesPer)}` : ''),
    'Does the player with the most cards win?',
    ...e.cardLeader.map((c) => `  after round ${c.round}: they win ${p(c.winRate)} (fair ${p(e.fair)}); they also lead on tower height ${p(c.overlap)} of the time`),
  ].join('\n');
}
