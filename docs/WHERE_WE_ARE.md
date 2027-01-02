# Where Leafguard is

A map of the game as it stands. The rules of play are in `docs/GAME_SPEC.md`. How the code is supposed to be shaped is in `docs/ARCHITECTURE.md`. The order of work is the checklist at the top of `docs/BUILD_PLAN.md`. Decisions are in `docs/adr/`. The same tasks are beads. `bd ready` shows the next open step.

## What you can play

Open http://localhost:5173/leafguard/ and reload the tab after a code change. A tab that was already open keeps the old screens.

The title is a painted meadow. Play, Continue, home, and settings are wooden signs. Play opens a map select with ten painted cards (Sunny Meadow, Autumn Woods, Lily Pond, Snowy Hill, Twilight Garden, Sandy Shore, Mushroom Hollow, Berry Orchard, Rocky Canyon, Cloud Castle). Each map is a level of ten rounds, and the next map opens when the one before it has a star. Easy and Normal are wooden signs. Then the round starts: five friends, gloops on the path, seeds, hearts, and a shop. Tap a friend already on the grass and a Back button at the top of the panel returns to the shop. Clear the ten rounds of a map to win it; the Victory screen then offers Next. Lose all hearts and the round can be tried again.

Music plays in the menus, in a level and for a boss (nine songs, shuffled, with quiet between them), and recorded sounds play for the friends' throws, pops, placing, upgrading, leaks, bosses, power-ups, winning and losing. Nothing plays until the first tap. Music gets quieter while the recorded voice speaks.

The public address is https://jmitchell238.github.io/leafguard/ once GitHub Pages is turned on for this repo. The workflow that would publish it is `.github/workflows/deploy.yml`. Do not turn Pages on unless James asks.

## What is built

Steps 0.1 through 4.6 are done, and the code half of 4.7 is in. Tests: 260 passing (the bot plays all ten maps on Easy and Normal). The simulation does not import Phaser, the page, or the clock.

| Piece | Where | What it does now |
|---|---|---|
| Page and canvas | `index.html`, `src/main.ts`, `src/render/scale.ts` | A 1600 by 1200 board that fits the screen. |
| Installable app | `vite.config.ts`, `public/icons/` | Home-screen install, fullscreen landscape, offline after one load. Icons are still placeholder leaves. |
| Publish | `.github/workflows/deploy.yml` | On a push to `main`: install, test, build, and publish `dist`. Pages itself is not switched on. |
| Bosses | `src/sim/systems/boss.ts`, `src/render/view/bossFx.ts`, HUD boss bar | Each map ends with a boss after round 10, 20, ... 100 (ADR 0021, 0022). Nine boss entries; leak costs 40 to 130. Round 41-50 is a boss rush with several bosses a round. |
| Game data | `data/`, `src/data/` | Five friends, eight gloops (plus nine bosses), 100 rounds, Easy and Normal, ten maps (the rounds split ten per map; ADR 0020, 0022). |
| Simulation | `src/sim/` | Path, rounds, leaks, layers, placement, targeting, shots, upgrades, sell, economy, win and lose. |
| Shop and play | `src/render/scenes/HudScene.ts` | Buy and place friends. One button is Play, then Fast. |
| Selected friend | `src/render/ui/UpgradePanel.ts`, `src/render/ui/icons.ts` | Range, target, three upgrade paths, sell, each with a picture and a seed price. Back returns to the shop. |
| First-time help | `src/render/ui/helpSteps.ts`, `src/render/ui/HelpHand.ts` | On a fresh round 1 a hand points at the first card, a spot, then Play. A big X skips it. Gone after a skip or the first win. |
| Saves and settings | `src/save/`, `src/render/scenes/SettingsScene.ts` | IndexedDB, with localStorage if that fails. Stars and one autosave. |
| Sound | `src/audio/` | `audio.ts` (switches, effects, voice), `jukebox.ts` (songs, cached for offline), `samples.ts` (recorded effects), `data/music.json` (which song plays where). |
| Painted art | `public/assets/`, `art/paint/`, `art/ui/` | Friends, gloops, shots, scenery, and the title, map, and difficulty signs. |

## What is next

The only open build step is **4.7**, bead `lg-gj5.24`. The help hand, picture-first upgrade panel, version 0.1.0 on the Parent screen, and smaller menu art are done. What is left is a full Easy game on James's iPad with Anakin. Do not tag `v0.1.0` until that playtest happens. Phases 5 through 10 stay deferred. Do not start them unless James says so.

`bd show lg-gj5` is the 0.1.0 release. `bd ready` is the next open step.

## What is still rough

- Every look is painted now: the meadow is dressed from a generated kit (`src/render/map/`, ADR 0017), the HUD, shop, upgrade panel, pause, victory, and defeat use painted wood and parchment, and the 8 gloops have 4 painted looks each. Painted art may be generated (ADR 0018); sources are in `art/gen/`.
- Friends still have one picture each. Upgrades do not change how a friend looks yet.
- The gloop story (runaway fruit jellies after the treehouse pantry's honey and jam) is agreed but not yet written into `docs/GAME_SPEC.md`.
- Levels are built (ADR 0020, bead lg-nap.2): four maps of ten rounds, starting seeds 650, 2400, 5300 (Normal 6000) and 9700 (Normal 11000), unlocked in order. Old 40-round autosaves past round 10 are dropped; stars stay. The map pictures (`ui/map_<id>`) and the three new maps come from the maps work; until a picture exists the card falls back to the meadow sign or a plain parchment card.
- Nobody has listened to the new music and effects yet. The iPad playtest has not been done. GitHub Pages is not turned on.

## How a change moves

1. Do the one open step in `docs/BUILD_PLAN.md`, or the fix James just asked for.
2. Mark that bead in progress, then close it when the step is committed.
3. Tick the box in the build plan in that same commit.
4. Push `main` to `origin` (https://github.com/jmitchell238/leafguard). Do not force-push.
