# SENJA TERAKHIR — Last Ember

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Hendr1010/best-survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Hendr1010/best-survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that runs offline in a desktop browser from its own static files. One emberkeeper on a small island at dusk: gather wood, stone and berries, build a campfire and fences, cook meat, and survive the wolves until the dawn of day two.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

- **Survive until dawn of day 2.** A full day lasts 4 minutes: morning is safe to gather, dusk turns orange, night brings wolves.
- **Gather with the axe**: click a tree (+wood), a rock (+stone), a berry bush (+berries), a rabbit (+raw meat). Click a wolf to fight it (+meat).
- **Build**: `1` campfire (5 wood + 3 stone) — its light holds wolves back; `2` fence (3 wood). Click to place.
- **Cook and eat**: stand near a campfire and press `3`/`C` to cook raw meat; `4`/`Q` eats a berry, `5`/`E` eats cooked meat (restores hunger and health).
- **The night rule**: wolves will not enter campfire light and will not bite you while you stand in it. Outside the light, you are prey.

`WASD` / arrows move · mouse gathers, fights and places · `P` pause · `M` mute · `R` restart.

## What makes it a survival game

- **Gather → craft → survive**: wood and stone become fire and fences; raw meat becomes cooked food at the fire; every build spends wood you could have spent on something else.
- **A day-night rhythm that changes what is safe**: days are for gathering, nights are for holding the firelight while wolves pace its edge.
- **Feel**: damage numbers and floating pickups, screen-edge threat arrows for wolves outside the view, hit flash, procedural WebAudio sounds (chop, pickup, bite, fire) — no audio files.
- **Look**: a dusk island with its own mood — golden afternoons, purple dusks, starry nights lit by torch and campfire, a HUD drawn in the same wood-and-ember art as the world.

## Structure

- `game/src/config.js` — constants, costs, timings
- `game/src/random.js` — seeded RNG (mulberry32) and hashing
- `game/src/world.js` — deterministic 60 Hz survival simulation (gather, build, cook, wolves, day/night, win/lose)
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/render.js` — island, sky, creatures, firelight, night darkness
- `game/src/hud.js` — health, hunger, inventory, day dial, build menu, title/end screens
- `game/src/shots.js` — staged states for the four screenshots
- `game/src/main.js` — game loop and screen flow

The simulation in `world.js` is pure (no DOM): the same seed and inputs always produce the same game, verified by the local determinism test (`node test-sim.mjs`, two autopilot runs byte-identical).

## License

MIT — see `LICENSE`.
