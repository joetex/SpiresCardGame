# Siege simulator

A Monte Carlo simulator for **Siege: A Tower Duel Card Game**, used to test how balanced the rules are and to tune them. It has no dependencies and needs Node 18 or later.

**→ For the balancing write-up (the original rules, what broke, each change and the recommended v5 rules), see [docs/BALANCE.md](docs/BALANCE.md).**

```bash
npm test               # rule tests, including the rulebook's example opening
npm run sim            # full reports, rules as written: 2 players/1 deck and 4 players/2 decks
npm run sim:v5         # the same reports under the recommended v5 rules
npm run sim:journey    # every rule version and alternative tried, as Markdown tables
npm run sim:matrix     # 2-player round robin between bot strategies
npm run sim:game       # play-by-play of one game
node src/simulate.js --help
```

## Rule versions

Every version tried while balancing is defined in [src/rulesets.js](src/rulesets.js). Run any of them with `--ruleset <id>`:

| Id | Version | What changes |
| --- | --- | --- |
| `v0` | Rules as written (default) | — |
| `v1` | Two-story start | Deal 7 cards; each player also places a second story during setup |
| `v2` | Free-for-all: a topple eliminates | With 3–4 players, toppling knocks that player out instead of winning |
| `v3` | Build up to two cards | A Build may place one or two cards |
| `v4` | Seat balance | 2 players: target 8 stories. 3–4 players: highest Foundation goes first |
| `v5` | Remove Walls and Scrap (**recommended**) | No Raise a Wall or Scrap actions; Clubs are ordinary cards |
| `v6` | Clubs parry (experimental) | When attacked, discard a Club from hand to add half its value to the first target's defence |
| `v7` | Any card + black defence (experimental) | v6, plus a Spade higher than the attack ripostes, and an attack may add a black card for half its value. 3–4 players: 9 stories |
| `v8` | Red castle, black weapons (experimental) | Red cards build and defend (Heart parry, Diamond riposte), black cards attack, and a black attack may add a red card for half its value. 3–4 players: 9 stories |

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

These options have no flag but can be set in a rule set: `walls`, `scrap`, `wallStopsCarry`, `freeWall`, `parry` (`true`/`'full'` or `'half'`), `parrySuit`, `riposte` (a suit letter or `'any'`), `riposteDamage` (`'excess'` or `'full'`), `defenseSuits`, `defenseCanBuild`, `supportAttack` (`'half'` or `'full'`), `supportSuits`, `drawPerTurn`, `refillTo`, `defendDraw`.

Simulation flags: `--players`, `--games`, `--seed`, `--strategies balanced,builder,...` (custom bot weights for experiments: `balanced@wall=3,scrapBonus=5`), `--foundation high|mid|low|random`, `--log`, `--json out.json`.

## Layout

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

## How unclear rules are handled

- **Deck-out** happens only on the turn's required draw. Bonus draws (Diamond, Scrap) from an empty pile just don't happen.
- **Catapult** leftover can carry into the Foundation and destroy it, as in the rulebook example ("carries 2 into the 6♥").
- **Giant-killer** applies to the first target an Ace hits, a Wall included. Nothing carries over after a giant-kill.
- **Free-for-all**: under the original rules, toppling any Foundation wins the game, as written.
- **"Cannot finish"** means the game hit the 1,000-turn cap. Every turn draws from a pile that never refills (except in the long-siege variant), so this can't actually happen.
- **3 players** use one deck. The rulebook only says two decks for 4 players.

## Headline results (20,000 games per configuration, `balanced` bots)

| | 2p as written | 2p v4 | 4p as written | 4p v4 |
| --- | ---: | ---: | ---: | ---: |
| Game over on turn 1 | 62.3% | 0.5% | 70.2% | 0.0% |
| Seat win rates, 1st → last | 86 / 14% | 47 / 52% | 70 / 26 / 4 / 0% | 27 / 23 / 25 / 25% |
| Tower / topple / deck-out wins | 0 / 98 / 2% | 60 / 19 / 21% | 0 / 100 / 0% | 74 / 4.5 / 21% |
| Truce / cannot finish | 0.0% / 0% | 0.1% / 0% | 0% / 0% | 0.5% / 0% |
| Median rounds | 0.5 | 9.5 | 0.3 | 8.8 |

For how the game got from the left columns to the right ones, see [docs/BALANCE.md](docs/BALANCE.md).
