# Spires: Build High, Knock Them Down

**Spires** is a card game for 2–4 players, played with a standard deck. Build your tower of cards high, and knock your opponents' towers down. Every card can be a stone for your tower or something to throw at theirs, but never both.

## Watch: how to play (about 3 minutes)

![Spires tutorial: building, attacking, waves and winning](docs/tutorial/renders/spires-tutorial.gif)

The animation is silent and loops. For full resolution, open the [MP4 version](docs/tutorial/renders/spires-tutorial.mp4).

## Contents

- [How to play Spires (v12)](#how-to-play-spires-v12): the current rules.
- [The simulator](#the-simulator): how the rules were tested, and how to run it.
- [docs/DESIGN.md](docs/DESIGN.md): how the design got from the original rulebook to v12.
- [docs/BALANCE.md](docs/BALANCE.md): every experiment, with the full numbers.

## How to play Spires (v12)

### The idea

Each player builds a tower of playing cards. The first to reach **10 stories** wins, unless someone knocks their tower all the way down first. The twist is that every card can be used two ways: **build** it onto your tower, or **throw** it at an opponent's tower. A King makes a sturdy story and a devastating weapon, and you can't do both with it.

**You need:** a standard 52-card deck with no jokers. With 3–4 players, shuffle two decks together.

**Card values:** Ace = 1, 2–10 = their number, Jack = 11, Queen = 12, King = 13.

### Building

Your tower is a column of face-up cards, overlapped so every value stays visible. Each card is one **story**. The bottom card is your **Foundation**.

**The stacking rule:** a new story must be **equal to or lower than** the story it goes on. Stone gets lighter as the tower rises. On a 9 you can build an 8, 5 or 9, but not a 10.

So towers get weaker as they grow, and the top story is always the easiest to knock off. Two suits help when you build:

- **♥ Hearts ignore the stacking rule.** A Heart can go on anything, so it's how you put a strong card back on top of a weak one. On a 3 you can build a K♥.
- **♦ Diamonds draw a card.** When you build a Diamond, draw 1 card from the pile.

### Attacking

Play a card at an opponent's tower. It always hits the **top story**.

- **Hit:** if your card's value is **equal to or higher than** the story's value, the story is destroyed. Both cards go to the discard pile.
- **Miss:** if it's lower, nothing happens, and your card goes to the discard pile anyway.
- **Pairs:** you can throw two cards of the same rank together. They count as their sum (two 6s = 12).

Two cards are special when attacking:

- **♠ Spades smash through.** If an attack with a Spade destroys a story, the leftover value keeps going into the story below. For example, a J♠ (11) hits a 4: 11 − 4 = 7 is left over, which destroys the 6 underneath. 7 − 6 = 1 is left, which is too weak for the 9 below that, so it stops.
- **Aces are giant-killers.** An Ace that attacks a Jack, Queen or King destroys it, even though an Ace is only worth 1.

**♣ Clubs** have no special power.

Knock down an opponent's last story (their Foundation) and you **topple** them.

### Setup

1. Deal **10 cards** to each player.
2. Each player secretly picks a **Foundation** from their hand. Reveal them together and place them face up.
3. Each player secretly picks a **second story** and places it on their Foundation, following the stacking rule (or using a Heart). Reveal together.
4. Do the same for a **third story**. If you have no card that can legally go on, skip it. These opening cards don't trigger Diamond draws.
5. You now have a 3-story tower and **7 cards** in hand. Put the remaining cards face down as the draw pile.
6. **Who goes first:** with 2 players, whoever has the lower Foundation (a tie is a coin flip). With 3–4 players, pick at random.

### Your turn

You **don't draw** at the start of your turn. Take **one** action:

- **Build** one or two cards onto your tower, or
- **Attack** with one card, or a pair of the same rank.

If you somehow can't do either, discard a card. At the end of your turn you may hold at most 7 cards (this only matters after Diamond draws).

### Waves: where your cards come from

You don't get a new card every turn. Instead, cards come in **waves**:

1. Everyone starts a wave with **7 cards**. Your first wave is the 7 left over from setup.
2. Players take turns until their cards run out. **If your hand is empty, you sit out**: you skip your turns until the wave ends.
3. **Last stand:** when only one player still has cards, they make **one final move**: either throw **all** their cards as one big attack (add up every value; any Spade among them still smashes through), or make one normal Build. Then they discard whatever is left.
4. **New wave:** everyone is dealt 7 cards. The player with the **shortest tower** goes first (if tied, flip a coin).

So spend carefully: when you run out first, your opponent gets free turns.

**The deck never runs out.** When the draw pile is empty, shuffle the discard pile to make a new one. (If both piles are ever empty, the tallest tower wins, then the highest total value. This almost never happens.)

### Winning

- **Raise your tower to 10 stories** and you win immediately.
- **Topple an opponent** by destroying their Foundation. With 2 players, that wins. With 3–4 players, the toppled player is out, and the last player standing wins.

**Recommended for 3–4 players:** play to **8 stories**. At 10, a 4-player game takes about an hour, and a few games never finish. At 8, each player gets about as many turns as in a 2-player game. Try it with `node src/simulate.js --ruleset v12 --players 4 --target 8`.

### Quick reference

| | |
| --- | --- |
| **On your turn** | No draw. Build 1–2 cards **or** attack with 1 card / a pair. |
| **Stacking rule** | Each new story ≤ the one below it. |
| **♥ Hearts** | Ignore the stacking rule when built. |
| **♦ Diamonds** | Draw 1 card when built. |
| **♠ Spades** | Leftover attack damage carries down to the next story. |
| **Aces** | Destroy a J, Q or K they attack. |
| **♣ Clubs** | No power. |
| **Out of cards** | Sit out. The last player with cards makes one all-in attack or one Build, then a new wave of 7 is dealt. The shortest tower starts. |
| **Win** | 10 stories (8 with 3–4 players), or topple the last opponent. |

### How it plays (20,000 simulated games per player count)

| | 2 players | 4 players |
| --- | ---: | ---: |
| Seat win rates | 49 / 51% | 24–26% |
| Raise the tower / topple (last standing with 4) | 80 / 20% | 97 / 3% |
| Turns per player (median) | 15 | 29 (16 at 8 stories) |
| Waves per game (average) | 4.3 | 8.5 |
| Lead changes per game | 7.3 | 34 |

## The simulator

This repository also holds a Monte Carlo simulator that plays thousands of games with computer players, to test how balanced a set of rules is. It has no dependencies and needs Node 18 or later.

```bash
npm test               # rule tests, including the original rulebook's example opening
npm run sim:v12        # full report for the current rules: 2 players/1 deck and 4 players/2 decks
npm run sim            # the same report for the original rules as written
npm run sim:journey    # every rule version and alternative tried, as Markdown tables
npm run sim:matrix     # 2-player round robin between bot strategies
npm run sim:game       # play-by-play of one game
node src/simulate.js --help
```

The tutorial animation is generated from [docs/tutorial/build.mjs](docs/tutorial/build.mjs). To re-render it, run `npm run render:mp4` and then `npm run render:gif` in that folder.

### Rule versions

Every version tried while balancing is defined in [src/rulesets.js](src/rulesets.js). Run any of them with `--ruleset <id>`:

| Id | Version | What changes |
| --- | --- | --- |
| `v0` | Rules as written (default) | — |
| `v1` | Two-story start | Deal 7 cards; each player also places a second story during setup |
| `v2` | Free-for-all: a topple eliminates | With 3–4 players, toppling knocks that player out instead of winning |
| `v3` | Build up to two cards | A Build may place one or two cards |
| `v4` | Seat balance | 2 players: target 8 stories. 3–4 players: highest Foundation goes first |
| `v5` | Remove Walls and Scrap | No Raise a Wall or Scrap actions; Clubs are ordinary cards |
| `v6` | Clubs parry (experimental) | When attacked, discard a Club from hand to add half its value to the first target's defence |
| `v7` | Any card + black defence (experimental) | v6, plus a Spade higher than the attack ripostes, and an attack may add a black card for half its value. 3–4 players: 9 stories |
| `v8` | Red castle, black weapons (experimental) | Red cards build and defend (Heart parry, Diamond riposte), black cards attack, and a black attack may add a red card for half its value. 3–4 players: 9 stories |
| `v9` | Waves (experimental) | v5 with no draw each turn: hands of 7 are dealt per wave, the shortest tower starts each wave, and the last player with cards gets an all-in attack or a Build. 3–4 players: random first player |
| `v10` | Waves + red castle (experimental) | v8 played in waves, plus Guard (pass and keep cards to defend) |
| `v11` | Waves, endless deck (experimental) | v9, but the discard pile is reshuffled into a new draw pile whenever it runs out, so there are no deck-outs |
| `v12` | Tall towers, endless deck (**current rules**) | v11 with a 3-story start, 7 cards in the first wave (deal 10, place 3) and a 10-story target |

Single rules can also be changed with flags, which override the rule set:

| Flag | Values | Rule |
| --- | --- | --- |
| `--target <n>` | number | Stories needed to win |
| `--variant` | `standard`, `skirmish`, `long` | Rulebook variants (7 / 5 / 9 stories + one reshuffle) |
| `--start-stories` | `1`, `2` | Two-story start |
| `--build` | `1`, `2` | Most cards one Build may place |
| `--strict` | — | Ties miss: an attack must be strictly higher than its target |
| `--foundation-rule` | `exposed`, `after-build`, `catapult-only`, `fortified` | How a Foundation can be attacked |
| `--grace <n>` | number | No attacks in the first n rounds |
| `--first` | `lowest`, `highest`, `random` | Whose Foundation decides who goes first |
| `--ffa` | `win`, `eliminate` | 3–4 players: what a topple does |

These options have no flag but can be set in a rule set: `walls`, `scrap`, `wallStopsCarry`, `freeWall`, `parry` (`true`/`'full'` or `'half'`), `parrySuit`, `riposte` (a suit letter or `'any'`), `riposteDamage` (`'excess'` or `'full'`), `defenseSuits`, `defenseCanBuild`, `supportAttack` (`'half'` or `'full'`), `supportSuits`, `drawPerTurn`, `refillTo`, `defendDraw`, `waves`, `waveHand`, `waveStart` (`'rotate'` or `'trailing'`), `guard`, `lastStand` (`'attack'` or `'attack-or-build'`). Flags: `--wave-hand <n>`, `--reshuffles <n|unlimited>`.

Simulation flags: `--players`, `--games`, `--seed`, `--strategies balanced,builder,...` (custom bot weights for experiments: `balanced@wall=3,scrapBonus=5`), `--foundation high|mid|low|random`, `--log`, `--json out.json`.

### Layout

| File | What it does |
| --- | --- |
| `src/engine.js` | Rules: setup, Foundation pick, turn order, build/attack/wall/scrap, suit powers, win and deck-out checks, and every rule option |
| `src/bots.js` | Strategies: `balanced`, `builder`, `aggressor` (weighted heuristics), `simple` (fixed rules), `random` (baseline) |
| `src/rulesets.js` | The named rule versions (v0–v4) and the alternatives that were tested |
| `src/evaluate.js` | Plays a batch of games under one rule set and returns the balance numbers |
| `src/stats.js` | Aggregates results and prints report tables |
| `src/economy.js` | Card income and spending, hand sizes, defence availability and card-advantage win rates |
| `src/dynamics.js` | Lead changes, comebacks, collapses and early-leader win rates from the per-turn history |
| `src/simulate.js` | Command-line entry point |
| `test/engine.test.js` | Rule tests |
| `docs/BALANCE.md` | Balancing write-up |
| `docs/journey-results.md` | Full generated tables behind the write-up |

### How unclear rules are handled

- **Deck-out** happens only on the turn's required draw. Bonus draws (Diamond, Scrap) from an empty pile just don't happen.
- **Catapult** leftover can carry into the Foundation and destroy it, as in the rulebook example ("carries 2 into the 6♥").
- **Giant-killer** applies to the first target an Ace hits, a Wall included. Nothing carries over after a giant-kill.
- **Free-for-all**: under the original rules, toppling any Foundation wins the game, as written.
- **"Cannot finish"** means the game hit the 1,000-turn cap. Every turn draws from a pile that never refills (except in the original rulebook's long-game variant), so this can't actually happen.
- **3 players** use one deck. The rulebook only says two decks for 4 players.

### Original rules vs v4 (20,000 games per configuration, `balanced` bots)

| | 2p as written | 2p v4 | 4p as written | 4p v4 |
| --- | ---: | ---: | ---: | ---: |
| Game over on turn 1 | 62.3% | 0.5% | 70.2% | 0.0% |
| Seat win rates, 1st → last | 86 / 14% | 47 / 52% | 70 / 26 / 4 / 0% | 27 / 23 / 25 / 25% |
| Tower / topple / deck-out wins | 0 / 98 / 2% | 60 / 19 / 21% | 0 / 100 / 0% | 74 / 4.5 / 21% |
| Truce / cannot finish | 0.0% / 0% | 0.1% / 0% | 0% / 0% | 0.5% / 0% |
| Median rounds | 0.5 | 9.5 | 0.3 | 8.8 |

For how the game got from the left columns to the right ones, see [docs/BALANCE.md](docs/BALANCE.md).
