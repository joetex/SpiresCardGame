# How Spires changed: from the rulebook to v12

*Spires: Build High, Knock Them Down* started as a 15–20 minute duel. Each player raises a tower of cards, and every card is both a brick and a weapon. This document tells the story of how the rules were tested and reshaped, one problem at a time, into the current version (v12). The full numbers behind each step are in [BALANCE.md](BALANCE.md), and the current rules are in the [README](../README.md#how-to-play-spires-v12).

## How the rules were tested

Every rule set was played tens of thousands of times by computer players in a simulator (in this repository). The bots follow every rule. The main bot scores each legal move and plays the best one: it finishes a win when it can, attacks whoever is closest to winning, and otherwise weighs building against keeping strong cards as weapons. Most results below come from 20,000 games, so a percentage is accurate to within about ±0.7 points.

Each version was judged on the same questions:
- **Is it fair?** Does any seat (first player, second player…) win much more than its share?
- **How does it end?** By raising a tower, toppling one, or running out of cards?
- **How long is it?** Measured in turns per player.
- **Does it swing?** How often the lead changes, and how often the winner was behind at some point.
- **Does skill matter, and does more than one style work?**

Bots aren't people. They don't bluff, take risks or gang up on the leader, so every conclusion here still needs real playtests.

## At a glance (2 players)

| Version | Big change | Over on turn 1 | Seats (1st / 2nd) | Tower / topple / deck-out | Turns per player (median) | Lead changes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| v0 | The original rulebook | 62% | 86 / 14% | 0 / 98 / 2% | 0.5 | 0.2 |
| v1 | Two-story start | 0.6% | 46 / 54% | 0 / 81 / 19% | 5.5 | — |
| v3 | Build up to two cards | 0.5% | 59 / 41% | 73 / 18 / 9% | 6 | — |
| v4 | Target 8 stories | 0.5% | 47 / 52% | 60 / 19 / 21% | 9.5 | 2.8 |
| v5 | Walls and Scrap removed | 0.5% | 47 / 53% | 60 / 19 / 21% | 9.5 | 2.8 |
| v9 | Waves | 0.5% | 47 / 53% | 48 / 25 / 27% | 10 | 3.8 |
| v11 | Endless deck | 0.5% | 48 / 52% | 70 / 30 / 0% | 10 | 4.7 |
| **v12** | **Tall towers** | **0%** | **49 / 51%** | **80 / 20 / 0%** | **15** | **7.3** |

With 4 players, the original rules gave the first seat 70% of wins and the last seat almost none. In v12 every seat wins 25%.

## 1. The original rules: decided on turn 1 (v0)

The rulebook has each player deal 6 cards, choose one as their Foundation, and build up from there. A lone Foundation can be attacked. That meant the first player could usually knock down the opponent's entire tower on their first turn. It only took a card at least as high as the opponent's Foundation, a pair adding up to it, or an Ace against a face card. That happened in 62% of 2-player games and 70% of 4-player games. The first player won 86% of 2-player games. Raising a 7-story tower never happened, and Walls and Scrap were never used, because games were over before they could matter.

## 2. Fixing the opening (v1)

Five fixes were tried: no attacks in the first round, protecting the Foundation until its owner builds, letting only Spade carry-through destroy a Foundation, a fortified Foundation, and a **two-story start**. The two-story start won. Each player places a second story during setup, so one turn-1 hit can't topple a tower. Turn-1 wins fell from 62% to under 1%, seats came out at 46/54, and the fix touches only setup, with no extra rule during play. The other fixes either shifted the advantage to one seat or left turn-1 wins in place.

## 3. Free-for-all: elimination instead of instant victory (v2)

With 4 players, "topple a Foundation and you win" meant the first opening against any weak tower ended the game, usually within a round. Changing it so a toppled player is **knocked out**, with the last player standing winning, stretched games to about 8 rounds.

## 4. Making towers matter (v3)

Tower wins were still almost non-existent (under 4%). A player builds one story a turn, an attack removes at least one, and towers stall at 3–4 stories. Ties missing, or a lower target, barely helped. Letting a Build place **up to two cards** did: tower wins jumped to about 73%. But building became a race, and races favour whoever moves first (59% for the first player).

## 5. Seat balance (v4)

Two small changes fixed the race. **8 stories to win** with 2 players gave the second player time to catch up (47/52). With 3–4 players, letting the **highest Foundation go first** worked, because the sturdiest tower can afford to start in front of three attackers (27/23/25/25%).

## 6. Removing what nobody used (v5)

With games now lasting, Walls and Scrap could finally be judged, and they were chosen on about 1% of turns. A bot pushed to Wall more often lost more, and a bot pushed to Scrap won no more often. A Wall costs a turn that's worth more spent building two stories, and Scrap is too slow. Removing both changed no balance number and made the rules shorter. Clubs lost their power in the process.

## 7. Defence from the hand (v6–v8): good ideas, mixed results

The simulator showed that every attack was a sure thing: towers are face up, so you always know whether a hit will land. Several ideas added hidden defence:
- **Parry:** discard a card when attacked to strengthen the targeted story.
- **Riposte:** answer with a card higher than the whole attack, cancelling it and hitting back.
- **Supported attacks:** add a second card to an attack for extra damage.
- **Colour roles,** for example red cards building and defending while black cards attack ("red castle, black weapons", v8).

These made attacks a gamble (about 90% hit instead of 100%), gave Clubs a job, and in v8 made an all-out attacking style competitive. But they also:
- weakened toppling and reduced the swings,
- left a strict colour split with hands clogged by unusable cards (a quarter to almost half of turns were forced passes),
- needed supported attacks to work at all.

Most importantly, they ran into the card economy.

## 8. The card economy

Counting every card in and out showed that every version spends cards faster than it receives them. Hands run down over the game, and the 7-card hand limit never matters. With defence rules this was worse: a quarter of turns started with 0–1 cards, a third of attacks hit a player holding nothing, and defence was possible in only 22–35% of attacks. Bigger income (draw 2, refill your hand) fixed the empty hands, but sped up towers and handed the race back to the first player.

## 9. Waves (v9)

The breakthrough was changing how cards arrive. Instead of drawing every turn, everyone is dealt a **hand of 7 per wave**. Players with empty hands sit out until everyone is out, then a new wave is dealt. Each hand becomes a budget: spend it on attacks, building, or (with defence rules) holding back. Three supporting rules were needed:
- **The shortest tower starts each new wave,** with ties settled by a coin flip. Rotating the start gave the second player 61%, and giving ties to the next player in turn order quietly favoured the second player too.
- **Last stand:** when everyone else is out of cards, the remaining player makes one all-in attack (every card combined) or one Build, then the wave ends. Allowing the Build kept more towers alive than an attack-only rule.
- **A random first player with 3–4 players,** the only start order that kept every seat at about 25%.

Waves gave the most swinging game yet: the winner was behind at some point in 84% of 2-player games, and an early lead mattered less. But a quarter of games now ended with the deck running out.

## 10. The endless deck (v11)

The rulebook ends the game when the draw pile runs out, so a deck-out win means nobody broke through. Reshuffling the discard pile into a new draw pile, as often as needed, removed deck-outs and truces entirely. Not one of 120,000 test games got stuck, and toppling and lead changes both increased. The cost is a long tail: about 1 game in 10 runs much longer than usual.

## 11. Measuring length properly, and tall towers (v12)

At this point "waves per game" looked too low, but waves turned out to be a misleading length measure. Smaller hands add waves without adding turns. **Turns per player** is what matters at the table, and the stories needed to win is the real length dial.

v12 combines everything:
- a **3-story start** (deal 10, place three),
- a **7-card first wave** like every other wave,
- **10 stories to win** or a topple,
- the endless deck.

With 2 players it's the best version so far:
- seats 49/51,
- 80% tower wins and 20% topples, with every game decided,
- a typical game of about 15 turns each, roughly 15 minutes at an assumed 30 seconds a turn (the rulebook's original target),
- 7.3 lead changes per game.

## Where it stands, and open questions

- **3–4 players should play to 8 stories, not 10.** At 10, a 4-player game takes about 30 turns each (about an hour), and 0.1% never finish. At 8 it's about 16 turns each, and every game finishes.
- **The long tail.** About 1 in 10 games runs past 39 turns each. A backstop, such as "after the second reshuffle, running out of cards ends the game", is worth testing.
- **Clubs have no power.** The defence experiments are the obvious source of a new one. Combined with waves (v10), hand defence becomes possible more often, because hands aren't drained a card per turn.
- **3-player games** haven't been tested.
- **Real people.** Every number here comes from bots. The next step is a stopwatch and a few tables of real players.

## Reproduce

```bash
npm run sim:v12                                   # full report for the current rules
node src/simulate.js --ruleset v12 --players 4 --target 8
npm run sim:journey                               # the main versions and alternatives, as tables
node src/simulate.js --ruleset v12 --players 2 --games 1 --log   # watch a game
```
