# Saltfog Belfry

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kongfuchongerhao/saltfog-belfry-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kongfuchongerhao/saltfog-belfry-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete original roguelike deckbuilder: climb the flooded clocktower, toll the
bell, spend Oil, build your deck. Static files, no network. Built for the
make.fun roguelike deckbuilder competition.

## How to play

Open `game/index.html`. Pick a room on the tower map, then fight: play cards
from your hand (mouse, or keys 1–9), watch the enemy intent, Block before big
hits, and End Turn (Space) when your Oil is spent. Victory offers 1 of 3 new
cards for your deck; beating the floor-3 elite also grants a relic choice
(the risk/reward fork against resting); rest rooms heal or upgrade a card;
the vault grants a relic. Reach floor 7 and silence the Heart of the Fog Bell. `?seed=N` replays
a deterministic run.

## Systems

- **Deck** — 10-card starter (Toll / Tide Guard / Wick), 18-card reward pool
  across Bell, Tide and Lamp families; every reward offers at least one
  Block/draw card, so a pure-attack deck is a choice, never a trap.
- **Hand & Oil** — draw 5, 3 Oil per turn, discard-and-redraw, reshuffle on
  empty; hand cap 10, energy can never go negative.
- **Enemy intents** — 6 enemies with readable, rotating intent cards
  (Attack 7 / Charging / Summon Fog / Vulnerable …); the boss enrages below
  half HP.
- **Map of rooms** — 7-floor branching tower (battle / elite / rest / treasure
  / boss), visible both as the room picker and as a mini-map on the battle
  screen.
- **Relics & upgrades** — 6 relics from the vault; rest rooms heal 22 or
  upgrade a card (+40% numbers).

## Architecture

| File | Responsibility |
| --- | --- |
| `game/src/cards.js` | card definitions, starter deck, reward rolls |
| `game/src/enemies.js` | enemy roster and intent rotations |
| `game/src/battle.js` | battle state machine (draw / play / end turn) |
| `game/src/map.js` | tower generation, relics, rest rules |
| `game/src/ui.js` | rendering: map, battle, rewards, rest, end screen |
| `game/index.html` | static page + styles (no network, local font stack) |
| `main.ts` | make.fun hand-in entry (builds the dossier) |
| `tests/selftest.mjs` | self-tests + 200-run balance simulation |

## Self-tests (measured)

`node tests/selftest.mjs` — ALL PASS, including: 200 simulated full runs,
win rate **51.0%**, average battle 6.52 turns, average Block 5.48/turn;
energy never negative; card conservation across draw/hand/discard; reward
guarantee (≥1 Block/draw in every 1-of-3); same seed, same shuffle.

## Screenshots

`screenshots/` — real renders of the battle screen (deck, hand, Oil counter,
enemy intent and room map in one frame), the tower map, and the end screen.
Render them from `game/index.html?shot=battle|map|reward|end` (deterministic
mid-run presets of the same UI).
