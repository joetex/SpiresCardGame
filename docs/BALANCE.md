# Balancing Siege: from the rulebook to v5

The original rules of *Siege: A Tower Duel Card Game* almost always ended on the first turn, and one of the two win conditions never came up. Four rule changes, each tested over 20,000 simulated games, give a game (v4) where every seat wins about equally often, games last 9–10 rounds, and you can win by raising the tower, toppling a Foundation, or holding out to deck-out. v5 then removes the two actions nobody used (Raise a Wall and Scrap) without changing any of these numbers.

| | 2 players, rules as written | **2 players, v4** | 4 players, rules as written | **4 players, v4** |
| --- | ---: | ---: | ---: | ---: |
| Game over on turn 1 | 62.3% | **0.5%** | 70.2% | **0.0%** |
| Seat win rates, 1st → last | 86 / 14% | **47 / 52%** | 70 / 26 / 4 / 0% | **27 / 23 / 25 / 25%** |
| Won by raising the tower | 0.0% | **59.6%** | 0.0% | **74.2%** |
| Won by toppling | 98.0% | **19.0%** | 100% | **4.5%** (last standing) |
| Won on deck-out | 1.9% | **21.2%** | 0.0% | **20.8%** |
| Truce / cannot finish | 0.0% / 0% | **0.1% / 0%** | 0% / 0% | **0.5% / 0%** |
| Median game length | 0.5 rounds | **9.5 rounds** | 0.3 rounds | **8.8 rounds** |

Fair seat win rate is 50% with 2 players and 25% with 4.

## How this was measured

- The Node.js simulator in this repo plays complete games with bots that follow every rule in the rulebook. Rules the text leaves unclear are listed in the [README](../README.md#how-unclear-rules-are-handled).
- Each row of every table is **20,000 games** with the same random seed, so the rows are directly comparable. With that many games, each percentage is accurate to within about ±0.7 points.
- Both players use the `balanced` bot. It scores every legal move (build, attack, wall, scrap) and plays the best one: it finishes a win when it can, attacks a rival who is close to winning, and otherwise weighs a stronger tower against keeping its best cards as weapons.
- "Cannot finish" means a game hit the 1,000-turn safety cap. Every turn draws from a pile that never refills, so it never happens.
- The full tables come from `node src/simulate.js --journey --games 20000` and are saved in [journey-results.md](journey-results.md).

## Step by step

### v0: Rules as written

**Problem: the first turn usually decides the game.** Each tower starts as just its Foundation, and a lone Foundation can be attacked. The first player only needs a card at least as high as the opponent's Foundation, a pair that adds up to it, or an Ace against a face card. In 2-player games that happens 62% of the time, and in 4-player games 70%. Walls and Scrap are never used, because the game is over before they matter. Raising a 7-story tower never happens.

### v1: Two-story start

**Change.** Deal 7 cards instead of 6. After the Foundations are revealed, each player secretly picks a second story from their hand (it must follow the stacking rule, or be a Heart), and these are revealed together. Everyone starts with a 2-story tower and 5 cards in hand.

**Result.**
- **2 players:** turn-1 wins fall from 62.3% to 0.6%, and seats come out at 46/54. A turn-1 topple now needs a Spade or a pair big enough to carry through both stories.
- **4 players:** turn-1 wins fall to 1.5%, but games still last a median of 1 round. The first seat wins only 12%: with three attackers, someone always finds an opening. And towers still never win.

**Why this fix and not the others.** Five fixes for the turn-1 problem were tested:

| Fix (2 players) | Over on turn 1 | Seats | Why not chosen |
| --- | ---: | ---: | --- |
| No attacks in round 1 | 0.0% | 55 / 45% | Shifts the edge to the first player, and 4p games still end in 1.5 rounds |
| Foundation safe until its owner builds on it | 0.0% | 47 / 53% | Fine with 2 players, but 4p seats go to 3 / 21 / 61 / 15%, and it adds bookkeeping during play |
| Foundation can only fall to Catapult leftover | 0.0% | 35 / 64% | Swings the advantage to the second player and pushes deck-outs to 27% |
| Fortified Foundation (+5, no giant-kill) | 11.6% | 60 / 39% | Pairs still topple it on turn 1 |
| **Two-story start** | **0.6%** | **46 / 54%** | **Chosen: fair, and it only touches setup, with no extra rule during play** |

### v2: Free-for-all, a topple eliminates

**Change.** With 3–4 players, destroying a Foundation knocks that player out (their hand and Wall are discarded) instead of winning the game. The last player standing wins. Toppling still wins in a 2-player game.

**Result (4 players).** Median game length rises from 1 round to 8.3, and the outcomes spread out: 74% last-standing, 22% deck-out. Two problems remain. Raising the tower wins only 3.2% of games. And the first seat wins only 13%: the lowest Foundation starts with the weakest tower and faces three attackers. Nothing changes for 2 players.

### v3: Build up to two cards

**Problem.** In every version so far, raising the tower won fewer than 4% of games. A player builds one story a turn, and each attack knocks off at least one, so towers stall at 3–4 stories.

**Change.** A Build may place one or two cards. Each card follows the stacking rule (equal to or lower than the card below it, unless it's a Heart). Each Diamond built draws a card.

**Result.** Tower wins rise from 0.2% to 72.9% (2 players) and from 3.2% to 74.1% (4 players). Toppling stays a real threat in 2-player games (17.7%). The catch: tower building is now a race, and races favour whoever moves first. In 2-player games the first player wins 59%.

Other ways to revive tower wins were tested (2 players, on top of the two-story start):

| Rules | Tower wins | Seats | Deck-out |
| --- | ---: | ---: | ---: |
| Ties miss (an attack must be strictly higher) | 1.1% | 46 / 53% | 28.1% |
| Skirmish target, 5 stories | 0.4% | 57 / 43% | 2.1% |
| **Build up to two** | **72.9%** | 59 / 41% | 9.4% |
| Build up to two, target 5 | 79.3% | **90 / 10%** | 0.1% |
| Build up to two, target 8 | 59.6% | **47 / 52%** | 21.2% |
| Build up to two, target 10 | 39.9% | 43 / 57% | 41.1% |

A lower target or stricter hits barely help. Only double building lets a tower outgrow the damage it takes.

### v4: Seat balance

**Change.**
- **2 players:** a tower must reach **8 stories**. The lower Foundation still goes first.
- **3–4 players:** the **higher** Foundation goes first. The target stays at 7.

**Result.**
- **2 players:** seats 47/52, and the three ways to win split 60% tower, 19% topple, 21% deck-out. The extra story gives the second player time to catch up, and median length grows to 9.5 rounds.
- **4 players:** seats 27/23/25/25%. The highest Foundation is the sturdiest tower, so it can afford to start in front of three attackers.

How the start order and target were settled (two-story start, build up to two):

| Setup | Seats | Tower wins | Deck-out |
| --- | ---: | ---: | ---: |
| 2p, target 7, lowest first | 59 / 41% | 72.9% | 9.4% |
| 2p, target 7, highest first | 73 / 27% | 70.7% | 8.6% |
| **2p, target 8, lowest first** | **47 / 52%** | 59.6% | 21.2% |
| 2p, target 8, highest first | 60 / 39% | 57.3% | 20.0% |
| 4p, target 7, lowest first | 14 / 29 / 28 / 28% | 74.1% | 20.8% |
| **4p, target 7, highest first** | **27 / 23 / 25 / 25%** | 74.2% | 20.8% |
| 4p, target 7, random first | 22 / 25 / 26 / 26% | 73.4% | 21.2% |
| 4p, target 8, highest first | 27 / 24 / 24 / 25% | 60.3% | **34.8%** |

With 4 players, a target of 8 balances the seats just as well, but a third of games then end in deck-out. So the target stays at 7.

**Skill still matters.** Under v4, the `balanced` bot beats the `random` bot 99% of the time. `balanced` and `builder` are nearly even (53/47), and the all-out `aggressor` beats `balanced` only 7% of the time. A pure attacking plan no longer works; you have to build.

## Recommended rules (v5), ready for the rulebook

**Setup**
1. Shuffle the deck (two decks with 4 players) and deal **7** cards to each player.
2. Each player secretly chooses a **Foundation** from their hand. Reveal them together.
3. Each player secretly chooses a **second story**: a card equal to or lower than their Foundation, or any Heart. Reveal them together and place them on the Foundations. If you have no such card, start with just your Foundation. (Building this opening story does not trigger a Diamond draw.)
4. You now hold 5 cards.
5. **Who goes first:** with 2 players, the **lower** Foundation. With 3–4 players, the **higher** Foundation. A tie goes to a coin flip. The first player skips their draw on turn 1.

**Building.** Add **one or two** cards to the top of your tower. Each card must follow the stacking rule on its own (equal to or lower than the card below it). Hearts ignore the stacking rule. Draw 1 card for each Diamond you build.

**Winning**
- **Raise the tower:** reach **8 stories** with 2 players, or **7 stories** with 3–4 players.
- **Topple the tower:** with 2 players, destroying your opponent's Foundation wins. With 3–4 players, the toppled player is out (discard their hand), and the last player standing wins.
- **Deck-out:** unchanged.

**Removed:** the Raise a Wall and Scrap actions. On your turn you either Build or Attack. Clubs have no special power (v6 below is an experiment that gives them one).

Everything else (the other suit powers, attacks, pairs, the 7-card hand limit) is as in the rulebook.

## Is v4 dynamic, or do games play out in a straight line?

The simulator records every tower's height after each turn (shown in the "Dynamics" section of `node src/simulate.js --ruleset v4`). "Leader" means the player with the single tallest tower.

| v4, 20,000 games | 2 players | 4 players |
| --- | ---: | ---: |
| Lead changes per game | 2.8 | 7.6 |
| Games where the lead never changed | 31% | 5% |
| Winner was behind at some point | 69% | 95% |
| …by 2 or more stories | 59% | 93% |
| A tower within 2 of winning was later knocked down to half height | 56% | 69% |
| Leader after round 2 goes on to win | 71% (fair 50%) | 42% (fair 25%) |
| Leader after round 6 goes on to win | 78% | 47% |

**The scoreboard swings. The decisions don't.**

- **Outcomes are dynamic.** Most winners come from behind, and more than half of games see a nearly finished tower collapse. Getting ahead helps, but it doesn't lock the game: in a 2-player game, the leader after round 2 still loses about 3 times in 10. By comparison, under the original rules there was nothing to measure: 85% of games had no lead change, because most ended on turn 1.
- **Turns are repetitive.** 99% of turns are Build (54%) or Attack (45%). Walls and Scrap get 0.5% each, so two of the four actions are effectively dead.
- **Attacks are never a gamble.** Every target is face up, so you always know whether an attack will hit. Attacks hit 100% of the time, and the only uncertainty is what you draw.
- **Spades decide a lot.** The Catapult carries through in 42% of attacks, so the big swings mostly come from Spades.

The next section deals with the dead actions and tests one way to add uncertainty.

## Walls and Scrap: remove or replace?

**Is it the bots, or the rules?** Under v4, a bot pushed to Wall more often wins *less* against the standard bot:

| Bot (vs `balanced`, 2 players, v4) | Turns spent on Walls | Win rate |
| --- | ---: | ---: |
| `balanced` (Wall weight 1) | 0.5% | 50% |
| Wall weight 2 | 4.1% | 48.7% |
| Wall weight 3 | 6.9% | 47.1% |
| Wall weight 5 | 17.6% | 40.7% |

Even with a large flat bonus for scrapping, a bot scraps on only 1% of its turns and still wins 50%. So a Wall costs a turn that is better spent building two stories or attacking, and Scrap is too slow to matter. The bots are right to ignore both.

**Options tested** (v4 as the base, 10,000 games each):

| Option | Used on | Seats (2p) | Tower / topple / deck-out (2p) | Median rounds (2p) | Lead changes (2p / 4p) | Verdict |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| v4 as is | Walls 0.5%, Scrap 0.5% | 47 / 53% | 62 / 18 / 20% | 9.0 | 2.8 / 7.6 | Dead actions |
| **Remove Walls and Scrap (v5)** | — | 47 / 52% | 59 / 20 / 21% | 9.5 | 2.8 / 7.7 | **Same game, shorter rules** |
| Walls stop the Catapult | Walls 0.5% | 48 / 52% | 61 / 18 / 21% | 9.0 | 2.8 / 7.5 | Still unused |
| Free Walls (no action needed) | Walls 26% | 46 / 54% | 95 / 3 / 2% | 4.5 | 1.5 / 1.7 | Towers can't be stopped |
| Free Walls + stop the Catapult | Walls 28% | 51 / 49% | 98 / 2 / 0% | 3.0 | 1.0 / 0.8 | Worse; 4p seats 45 / 28 / 17 / 11% |
| Full Parry (Club adds its full value) | 0.67 per player-game | 51 / 49% | 86 / 6 / 8% | 5.0 | 1.6 / 3.6 | Too defensive |
| **Half Parry (v6)** | 0.66 per player-game | 50 / 50% | 81 / 7 / 12% | 7.0 | 1.8 / 6.1 | **Worth playtesting** |

**v5: remove both (recommended).** Every balance and dynamics number stays within noise of v4, and the rules lose two actions and the Wall bookkeeping. One side effect: with no Scrap, a player with nothing useful to do throws away a weak attack instead. That's why attacks now hit 98% of the time instead of 100%.

**v6: Clubs parry (experimental).** When you are attacked, you may discard one Club from your hand. Half its value, rounded up, is added to the defence of the first card the attack hits. (An Ace's giant-kill ignores it.)

- **Gains:** Clubs get a job again, and attacks become a gamble. Hands are hidden, so attacks hit about 90% of the time instead of 100%, and the attacker has to weigh the risk. Deck-outs drop from 21% to 12% (2p) and from 21% to 14% (4p). Seats stay fair: 50 / 50% and 23 / 25 / 26 / 25%. A random bot wins a bit more often against `balanced` (4% vs 3%), so luck plays a slightly larger part.
- **Costs:** toppling falls from 19% to 7% in 2p, and to under 1% in 4p, because defenders save their Clubs for the killing blow. The lead changes less often: 1.8 vs 2.8 per game in 2p. Games are shorter: 7 rounds instead of 9.5 in 2p, and 6 instead of 9 in 4p (where v6 also uses an 8-story target).

So v6 swaps some of the swinginess for hidden information. Whether that's better is a feel question for playtesters, not something the simulator can settle.

## Defending from your hand: parry, riposte and colour roles

v6 gave Clubs a defensive job. The next idea was to give every black card one, and to split the deck by colour.

**New mechanics tested**
- **Parry:** when attacked, discard a card of the parry suit. Its value (or half, rounded up) is added to the defence of the first card the attack hits. If the target is now out of reach, the whole attack misses.
- **Riposte:** when attacked, discard a card of the riposte suit that is **higher than the whole attack**. The attack is cancelled, and the riposte hits the attacker's tower for the difference (or, in one variant, its full value). A Spade riposte carries through like the Catapult.
- **Supported attack:** attack with one attacking card plus one card from the support suits. The support card adds half its value (or full) but no suit power.
- **Colour roles:** some suits can only defend. They can't attack, and in the strict version they can't be built either.

**Strict colour splits fail** (2 players, 6,000 games each):

| Rules | Forced passes | Tower / topple / deck-out | Median rounds |
| --- | ---: | ---: | ---: |
| Black only defends | 31% of turns | 99 / 0 / 1% | 6.0 |
| Black only defends + black support ½ | 34% | 87 / 1 / 12% | 8.0 |
| Red only defends | 44% | 2 / 3 / 93% | 19.5 |

When half the deck can't be played on your own turn, hands clog with unusable cards. Red-only defence is worst, because Hearts and Diamonds carry the building powers. Letting black defence cards be built fixes the passing but swings the seats to 63/37 (and 60/18/13/8 with 4 players).

**Two designs that work.** Defence makes attacks weaker, so towers win faster. Both designs need a taller target: 8 stories with 2 players, 9 with 3–4.

| 20,000 games each | v5 (no defence) | **v7 Any card + black defence** | **v8 Red castle, black weapons** |
| --- | ---: | ---: | ---: |
| Seats, 2p | 47 / 53% | 48 / 52% | 49 / 51% |
| Seats, 4p | 28 / 24 / 24 / 24% | 23 / 25 / 25 / 27% | 24 / 25 / 25 / 26% |
| Tower / topple / deck-out, 2p | 60 / 19 / 21% | 71 / 13 / 16% | 80 / 9 / 12% |
| Tower / last standing / deck-out, 4p | 74 / 5 / 21% | 73 / 2 / 25% | 86 / 0.4 / 14% |
| Attacks that hit, 2p | 98% | 90% | 89% |
| Median rounds, 2p / 4p | 9.5 / 8.8 | 7.0 / 8.3 | 7.0 / 7.8 |
| Lead changes per game, 2p / 4p | 2.8 / 7.7 | 2.0 / 5.2 | 2.5 / 4.7 |
| Winner was behind at some point, 2p | 69% | 65% | 70% |
| `aggressor` bot vs `balanced`, 2p | 7% | 19% | 35% |
| `random` bot vs `balanced`, 2p | 3% | 4% | 9% |

- **v7, any card + black defence.** Any card can build or attack. When attacked, you may discard a Club (adds half its value to the first target), or a Spade higher than the whole attack (cancels it and hits back for the difference). An attack may add one black card for half its value. Black cards get three uses, attacks become a gamble, and deck-outs drop. The cost: fewer topples, and the lead changes less often.
- **v8, red castle, black weapons.** Red cards build and defend: a Heart parries at full value, and a Diamond higher than the attack ripostes. Black cards attack, and Spades keep the Catapult. A black attack may add one red card for half its value. It's the most dynamic of the defence designs, with nearly as many lead changes as v5. It's the only rule set where an all-out attacking style is competitive (35% against `balanced`). It also has the clearest theme. Supported attacks are essential here: without them, black-only attacks are too weak, and towers win 97–100% of games.

v8 adds the most variety: hidden defence, risky attacks and more viable playstyles. It also adds the most luck (a random bot wins 9% instead of 3%). If playtesters want a more tactical game, compare it with v5, which has the fewest rules.

## Card economy

**Where cards come from.** You start with 5 cards in hand (7 dealt, 2 placed at setup). You draw 1 at the start of each turn (the first player skips this on turn 1), and 1 for each Diamond you build. Scrap was the only other source, and v5 removes it. The 7-card hand limit never comes into play in any version.

The simulator now counts every card in and out, and records hand sizes each turn. This appears as the "Card economy" section of the full report.

| 20,000 games, 2 players (4 players) | v5 | v6 | v7 | v8 |
| --- | ---: | ---: | ---: | ---: |
| Cards in per player per game | 11.9 (11.5) | 9.8 (9.5) | 10.4 (11.7) | 9.9 (10.8) |
| Cards out per player per game | 14.3 (13.6) | 12.2 (11.9) | 13.6 (15.0) | 12.8 (13.8) |
| …of which defending or supporting | — | 0.7 (0.7) | 1.9 (2.1) | 1.8 (2.1) |
| Diamonds' share of income | 22% (20%) | 23% (22%) | 23% (21%) | 22% (21%) |
| Average hand when choosing an action | 4.1 (4.2) | 3.8 (3.8) | 3.2 (3.0) | 3.4 (3.3) |
| Turns starting with 0–1 cards | 6% (7%) | 11% (14%) | 23% (31%) | 18% (21%) |
| Attacks against a player with no cards | 8% (9%) | 15% (18%) | 29% (37%) | 22% (28%) |
| Defender held a card that could parry or riposte | — | 45% (44%) | 35% (31%) | 23% (22%) |
| Player with the most cards after round 4 goes on to win | 63% (43%) | 63% (47%) | 71% (56%) | 67% (48%) |

Fair is 50% with 2 players and 25% with 4.

**What this shows**
- **Hands run down over the game.** Every version spends about 2.4 cards more per player than it takes in, so games end with 1–2 cards in hand. The leader tends to hold fewer cards than the trailer, because they've been spending them on stories.
- **Defending makes hands run dry.** In v7 and v8, roughly a quarter of turns start with 0–1 cards, and a quarter to a third of attacks land on a player holding nothing. Defence is possible in only 22–35% of attacks. So parry and riposte matter less than they could.
- **Cards in hand predict the winner.** The player holding the most cards after round 4 wins 63–71% of 2-player games, even though they lead on tower height only 37–46% of the time. With defence rules, cards in hand double as shields, so the effect is strongest in v7.
- **In v8, empty hands aren't the main problem.** Even with full hands, the defender can defend in only about 30% of attacks: red cards are needed for both building and defending, and players build with them.

**Income fixes tested** (6,000 games each; empty-hand attacks / defence possible / 2p seats):

| Fix | v7, 2p | v8, 2p | Verdict |
| --- | --- | --- | --- |
| As is | 29% / 35% / 48–51% | 22% / 23% / 47–52% | |
| Draw 2 per turn | 0% / 73% / **65–34%** | 0% / 50% / **56–44%** | Fixes hands, breaks seats; deck-outs up |
| Refill to 3 cards at the start of your turn | 0% / 49% / **63–37%** | 0% / 27% / **57–43%** | Same problem |
| Refill to 4 | 0% / 57% / **68–32%** | 0% / 31% / **61–39%** | Worse |
| **Draw 1 after you parry or riposte** | 19% / 42% / 53–47% | 18% / 25% / 51–49% | **Gentle; keeps seats fair** |

More cards per turn means faster towers, and that hands the race back to the first player. Any big income boost would need the seat balance retuned (for example a taller target, or a different start order). **"Draw 1 after you defend"** is the only fix that leaves balance intact. It cuts empty-hand attacks by about a third, and it makes defending cost a tempo rather than a card. It's a good candidate to add to v7 or v8. The rule options are `drawPerTurn`, `refillTo` and `defendDraw`.

## Still worth watching

- **About 1 game in 5 still goes to deck-out.** Deck-out is a fair tie-break, but it's the least exciting way to end. Try the long-siege reshuffle, or a smaller hand limit.
- **In 4-player games players rarely get eliminated** (4.5%), so Spades and Aces mostly slow towers down rather than knock players out.
- **The rules were tuned against bots.** The bots play consistently and well, but people will bluff, take risks and gang up on the leader. The 8-story target in particular needs a few real playtests.
- **3-player games were not tested.** The simulator supports them: `node src/simulate.js --players 3 --ruleset v5`.
- **Clubs have no power in v5.** If the game feels lopsided without one, try v6, or design a new Club power and test it the same way.

## Reproduce

```bash
npm run sim:journey                          # every version and alternative, as Markdown tables
node src/simulate.js --ruleset v5            # full v5 reports (with dynamics), 2p and 4p
node src/simulate.js --ruleset v6            # the Parry experiment
node src/simulate.js --ruleset v5 --matrix   # strategy matchups under v5
node src/simulate.js --ruleset v6 --players 2 --games 1 --log   # watch one game
```
