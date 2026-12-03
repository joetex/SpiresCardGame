/**
 * The versions of Spires, in the order they were tried while balancing.
 * Each version lists the rule overrides for 2-player and 4-player games
 * (anything not listed is the original rulebook).
 * Use one with: node src/simulate.js --ruleset v4
 */
export const RULESETS = [
  {
    id: 'v0',
    name: 'Rules as written',
    change: 'The original rulebook.',
    why: 'Baseline.',
    2: {},
    4: {},
  },
  {
    id: 'v1',
    name: 'Two-story start',
    change: 'Deal 7 cards. After revealing Foundations, each player secretly builds one more story on it (normal stacking rule) and reveals it, so everyone starts with a 2-story tower and 5 cards.',
    why: 'Each Foundation began as a lone story that could be attacked straight away, so the first player toppled it on turn 1 in most games. With a story on top, one turn-1 hit can no longer topple a tower.',
    2: { startStories: 2 },
    4: { startStories: 2 },
  },
  {
    id: 'v2',
    name: 'Free-for-all: a topple eliminates',
    change: 'With 3–4 players, destroying a Foundation knocks that player out instead of winning the game. The last player standing wins.',
    why: 'With three attackers, the first opening against a weak tower won at once, so most 4-player games were over within about a round.',
    2: { startStories: 2 },
    4: { startStories: 2, ffaTopple: 'eliminate' },
  },
  {
    id: 'v3',
    name: 'Build up to two cards',
    change: 'A Build may place one or two cards. Each must follow the stacking rule, or be a Heart.',
    why: 'One story built per turn against one story destroyed per attack meant towers never grew: tower wins stayed under 4%. Now raising the tower is a real way to win.',
    2: { startStories: 2, buildCount: 2 },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate' },
  },
  {
    id: 'v4',
    name: 'Seat balance',
    change: '2 players: a tower must reach 8 stories. 3–4 players: the highest Foundation goes first (target stays 7).',
    why: 'Double building handed the race to the first player (59% in 2p) and left the first seat at about 15% in 4p. A taller target in 2p and a reversed start order in 4p bring every seat to within 3 points of fair.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8 },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'highest' },
  },
  {
    id: 'v5',
    name: 'Remove Walls and Scrap',
    change: 'Delete the Raise a Wall and Scrap actions. Clubs are ordinary cards.',
    why: 'Together they were chosen on 1% of turns. Bots pushed to Wall more often lost more (41% at an 18% Wall rate), and even with a large bonus for scrapping a bot barely scrapped and still won 50%. Removing both changes no balance number, and the rules get shorter.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'highest', walls: false, scrap: false },
  },
  {
    id: 'v6',
    name: 'Clubs parry (experimental)',
    change: 'When you are attacked, you may discard one Club from your hand. Half its value, rounded up, is added to the defence of the first card the attack hits.',
    why: 'Gives Clubs a job again and makes attacks a gamble (about 90% hit instead of 100%), since nobody knows whether the defender holds a Club. Deck-outs drop from about 21% to 12% in 2p, but toppling falls to 7% and the lead changes less often.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, parry: 'half' },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'highest', walls: false, scrap: false, parry: 'half', targetHeight: 8 },
  },
  {
    id: 'v7',
    name: 'Any card + black defence (experimental)',
    change: 'Any card can build or attack. When attacked, discard a Club to add half its value (rounded up) to the first target, or a Spade higher than the whole attack to cancel it and hit back for the difference. An attack may add one black card for half its value. 3–4 players: 9 stories.',
    why: 'Black cards get three uses (build/attack, defend, support). Attacks become a gamble (~90% hit) and deck-outs drop from 21% to 15% in 2p, with fair seats.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, parry: 'half', riposte: 'S', supportAttack: 'half', supportSuits: ['C', 'S'] },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'highest', walls: false, scrap: false, parry: 'half', riposte: 'S', supportAttack: 'half', supportSuits: ['C', 'S'], targetHeight: 9 },
  },
  {
    id: 'v8',
    name: 'Red castle, black weapons (experimental)',
    change: 'Red cards build and defend; black cards attack. When attacked, discard a Heart to add its value to the first target, or a Diamond higher than the whole attack to cancel it and hit back for the difference. A black attack may add one red card for half its value. 3–4 players: 9 stories.',
    why: 'A clear colour theme. It is the most dynamic of the defence variants (2.5 lead changes per 2p game, close to v5) and gives perfectly even 4p seats. Supported attacks are essential: without them towers win 97–100% of games.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, defenseSuits: ['H', 'D'], defenseCanBuild: true, parry: true, parrySuit: 'H', riposte: 'D', supportAttack: 'half' },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'highest', walls: false, scrap: false, defenseSuits: ['H', 'D'], defenseCanBuild: true, parry: true, parrySuit: 'H', riposte: 'D', supportAttack: 'half', targetHeight: 9 },
  },
  {
    id: 'v9',
    name: 'Waves (experimental)',
    change: 'v5, but no draw each turn. Everyone is dealt up to 7 cards per wave; players with empty hands sit out until every hand is empty, then the next wave is dealt. The shortest tower starts each wave. When everyone else is out, the last player with cards makes one all-in attack (every card combined) or one Build, then discards the rest. 3–4 players: random first player.',
    why: 'More comebacks (the winner was behind in 84% of 2p games vs 69%) and more lead changes (3.7 vs 2.8), with fair seats. A shortest-tower-first start is essential: rotating the start gives the second player 61%.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build' },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'random', walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build' },
  },
  {
    id: 'v10',
    name: 'Waves + red castle (experimental)',
    change: 'v8 played in waves (as v9), plus Guard: instead of acting you may pass and keep your cards to defend; if everyone holding cards guards in a row, the wave ends.',
    why: 'Waves turn each hand into a budget for attack, build and defence. Defence is possible more often than in v8 (34% of attacks vs 23%), the lead changes more (3.2 vs 2.4 in 2p), and seats stay fair.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, defenseSuits: ['H', 'D'], defenseCanBuild: true, parry: true, parrySuit: 'H', riposte: 'D', supportAttack: 'half', waves: true, waveStart: 'trailing', guard: true, lastStand: 'attack-or-build' },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'random', walls: false, scrap: false, defenseSuits: ['H', 'D'], defenseCanBuild: true, parry: true, parrySuit: 'H', riposte: 'D', supportAttack: 'half', targetHeight: 9, waves: true, waveStart: 'trailing', guard: true, lastStand: 'attack-or-build' },
  },
  {
    id: 'v11',
    name: 'Waves, endless deck (experimental)',
    change: 'v9, but when the draw pile runs out, shuffle the discard pile to make a new one, as often as needed. The game only ends by raising a tower or toppling a Foundation.',
    why: 'Removes deck-outs and truces entirely (v9: 27% of 2p games ended on a deck-out). Seats stay fair, toppling becomes more common (30% in 2p) and the lead changes more often (4.7 vs 3.8). No game failed to finish, but about 1 game in 10 runs past 22 rounds.',
    2: { startStories: 2, buildCount: 2, targetHeight: 8, walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build', reshuffles: Infinity },
    4: { startStories: 2, buildCount: 2, ffaTopple: 'eliminate', firstPlayerRule: 'random', walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build', reshuffles: Infinity },
  },
  {
    id: 'v12',
    name: 'Tall towers, endless deck (current rules)',
    change: 'v11, but deal 10 cards and place a Foundation plus two stories (a 3-story start), so the first wave is 7 cards like every other wave. A tower needs 10 stories to win.',
    why: 'Designed for longer games: a taller start and a much taller target, with the endless deck so there are no deck-outs.',
    2: { startStories: 3, startHand: 8, buildCount: 2, targetHeight: 10, walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build', reshuffles: Infinity },
    4: { startStories: 3, startHand: 8, buildCount: 2, targetHeight: 10, ffaTopple: 'eliminate', firstPlayerRule: 'random', walls: false, scrap: false, waves: true, waveStart: 'trailing', lastStand: 'attack-or-build', reshuffles: Infinity },
  },
];

/** Other fixes that were tested but not chosen (see docs/BALANCE.md). */
export const ALTERNATIVES = {
  turn1: [
    ['Rules as written', {}],
    ['No attacks in round 1', { graceRounds: 1 }],
    ['Foundation safe until built on', { foundationRule: 'after-build' }],
    ['Catapult-only Foundation', { foundationRule: 'catapult-only' }],
    ['Fortified Foundation (+5, no giant-kill)', { foundationRule: 'fortified' }],
    ['Two-story start (chosen)', { startStories: 2 }],
  ],
  tower: [
    ['Two-story start only', { startStories: 2 }],
    ['+ ties miss (strict hits)', { startStories: 2, strictHit: true }],
    ['+ skirmish target (5)', { startStories: 2, variant: 'skirmish' }],
    ['+ build up to two (chosen)', { startStories: 2, buildCount: 2 }],
    ['+ build up to two, target 5', { startStories: 2, buildCount: 2, variant: 'skirmish' }],
    ['+ build up to two, target 8', { startStories: 2, buildCount: 2, targetHeight: 8 }],
    ['+ build up to two, target 10', { startStories: 2, buildCount: 2, targetHeight: 10 }],
  ],
};

export const getRuleset = (id) => {
  const r = RULESETS.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown ruleset "${id}". Choose from: ${RULESETS.map((x) => x.id).join(', ')}`);
  return r;
};
