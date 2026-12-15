# Where Leafguard is

A map of the game as it stands. The rules of play are in `docs/GAME_SPEC.md`. How the code is supposed to be shaped is in `docs/ARCHITECTURE.md`. The order of work is the checklist at the top of `docs/BUILD_PLAN.md`. Decisions are in `docs/adr/`. The same tasks, with what each one is for, are beads (`bd ready` shows the next one).

## What you can play

Open http://localhost:5173/leafguard/ and press **Play**.

You see a green meadow, a tan path, and a simple treehouse. Twenty red berries walk the path. If they all reach the end, hearts go from 200 to 180. **Fast** runs the same round at triple speed. There are no animal friends on the board yet, and nothing to buy.

The hosted address, once GitHub Pages has published, is https://jmitchell238.github.io/leafguard/.

## What is built

| Piece | Where | What it does now |
|---|---|---|
| Page and canvas | `index.html`, `src/main.ts`, `src/render/scale.ts` | A 1600 by 1200 board that fits the screen. Background `#CDE8B0`. |
| Installable app | `vite.config.ts`, `public/icons/` | Home-screen install, fullscreen landscape, works offline after one load. Icons are placeholder leaves. |
| Publish | `.github/workflows/deploy.yml` | On a push to `main`: install, test, build, and publish `dist` to GitHub Pages. |
| Game data | `data/`, `src/data/` | Five friends, eight gloops, 40 rounds, Easy and Normal, the meadow. Bad data is refused, and the error names the file and the id. |
| Path | `src/sim/path.ts` | The meadow curve, about 5113 units, looked up by distance. |
| Clock and commands | `src/sim/loop.ts`, `src/sim/rng.ts`, `src/sim/world.ts` | Time moves in steps of 1/60 second. Speed 3 runs three steps per frame. The same seed gives the same numbers. |
| Rounds | `src/sim/systems/spawn.ts`, `move.ts`, `round.ts` | Gloops spawn on the schedule, walk the path, and cost hearts if they leak. A cleared round pays `100 + round` seeds. |
| Popping | `src/sim/damage.ts`, `src/sim/systems/regrow.ts`, `src/sim/stats.ts` | Layers, children, helmet, sneaky, bouncy, and slow. Covered by tests. Nothing on screen pops yet, because no friend can shoot. |
| Debug picture | `src/render/scenes/GameScene.ts` | The board, the path, the berries, Play, and Fast. `BootScene.ts` is the old hello screen and is unused. |

Tests: 27 passing, in `tests/data` and `tests/sim`. The simulation does not import Phaser, the page, or the clock.

## What is next

The next task is **lg-gj5.10**, step 2.1: the rule for where a friend may stand. After that, friends learn to aim and to throw, then the five real friends show up on the meadow. The full list, and what each step is for, is in beads. `bd show lg-gj5` is the release. `bd ready` is the next open step.

Steps 0.1 through 1.6 are closed (`lg-gj5.1` through `lg-gj5.9`). Phases 5 through 10 are `lg-gj5.25` and its children. They are hidden until James asks for them.

## What you will not find yet

No shop, no upgrade buttons, no sound, no save on the device, no title screen, and no real painted art. Those are steps 2.5 through 4.7. The decisions for them are already written in `docs/adr/`. The code for them is not.

## How a change moves

1. Do the one open step in `docs/BUILD_PLAN.md`.
2. Mark that bead in progress, then close it when the step is committed.
3. Tick the box in the build plan in that same commit.
4. Push `main` to `origin` (https://github.com/jmitchell238/leafguard). Do not force-push.
