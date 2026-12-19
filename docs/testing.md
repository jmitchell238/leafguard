# Testing and coverage

Run all tests: `npm test` (Vitest, node environment, no browser).
Run coverage: `npm run coverage` (V8 provider, `text-summary` plus a per-file `text` table).
No pass/fail threshold is set yet; the table below is the target to protect.

## What is covered

Everything that can run in plain node is tested: all of `src/sim`, `src/save`, `src/data`,
`src/platform`, `src/about`, the pure parts of `src/audio`, and every pure helper in `src/render`
(layout math, `animMath`, `volley`, `slideSwitchLayout`, `titleLayout`, `mapCards`, `place`,
`holdSell`, `helpSteps`, `backdropFor`, `junctions`, `themes`, `towerHit`, `victoryLayout`, `flow`).

Two small pure helpers were pulled out of scenes so they could be tested, with identical behaviour:
`src/render/ui/towerHit.ts` (the tap hit-box from `HudScene.towerAt`) and
`src/render/ui/victoryLayout.ts` (which win-screen buttons show, from `VictoryScene`).

Behaviours worth knowing are pinned, not just lines: every map plays each round from `firstRound` to
`lastRound` exactly once and then wins; price, every upgrade price and the sell refund per difficulty
for every friend; every power-up's preview, refusal and use; boss drops and win awards (seeded, no
limit); daily gift streaks, gaps, leap years and broken saves; old and broken save migration; the
debug switches (`changesRun`, `openMaps`); data validators rejecting each kind of bad data file.

## Coverage by folder (lines)

| Folder | Before | After |
| --- | --- | --- |
| src/sim (+ systems) | 98.7% / 97.9% | 100% / 100% |
| src/save | 84.1% | 100% |
| src/data | 95.4% | 98.3% |
| src/platform | 33.3% | 100% |
| src/about | 100% | 100% |
| src/audio | 88.6% | 99.1% |
| src/render (root: art, flow, fx; scale/kitLoad/placeholders are Phaser) | 10.4% | 26.7% |
| src/render/anim | 91.1% | 91.9% |
| src/render/map | 87.7% | 95.4% |
| src/render/ui | 22.5% | 25.2% (all pure helper files are 100%; the rest is Phaser drawing) |
| src/render/view | 6.0% | 6.0% (Phaser drawing) |
| src/render/scenes | 0% | 0% |
| src/main.ts | 0% | 0% |

Whole project lines: 40.7% before, about 44% after. The rest is Phaser drawing code.

## What stays untested, and why

These need a real Phaser renderer (canvas/WebGL, textures, tweens, input). Faking them with large
mocks would test the mock, not the game, so they are checked by playing the game instead.

- Scenes: everything in `src/render/scenes/` (Boot, Preload, Title, MapSelect, Difficulty, Game, Hud,
  Pause, Victory, Defeat, Settings, Parent, About, Rotate, Debug, AnimalsDebug).
- Actors and effects: `render/view/actors.ts`, `board.ts`, `bossFx.ts`, `pulseFx.ts` (the `PulseFx`
  class; its math helpers are tested), `viewport.ts` (the `bindView`/`centerCamera`/`contextOf`
  scene functions; its math is tested).
- UI widgets: `render/ui/GiftBox.ts`, `HelpHand.ts`, `PowerupBar.ts`, `PowerupFx.ts`,
  `TitleBackpack.ts`, `TitleLife.ts`, `UpgradePanel.ts` (its pure helpers are tested), `menu.ts`,
  `slideSwitch.ts` (layout is tested), `icons.ts` (the `UpgradeIcon` class), `backdrop.ts`
  (`drawBackdrop`; `backdropFor` is tested).
- Art loading and placeholders: `render/kitLoad.ts`, `render/placeholders.ts`, `render/scale.ts`.
- `render/anim/AnimalSprite.ts` (partly) and `render/map/dress.ts` (a few Phaser draw branches).
- `src/main.ts` (boot).
- Defensive lines that data validation makes unreachable (three in `data/validators.ts`, the double
  check in `audio/audio.ts` 211-212).

## Reading device logs

The game keeps its own log on the device (last 5000 lines, kept across relaunches, each launch starts with
`=== launch N ===`). To read what happened on the iPad or iPhone:

1. On the title screen, hold the version tag (bottom right) for 3 seconds, then tap the big **Share log**
   button. (Or tap the version tag 5 times for the Debug menu and tap **Share log** there.)
2. Pick **Mail** in the share sheet and send it to yourself. The file is called
   `leafguard-log-<version>-<date-time>.txt` and the mail starts with "Leafguard log <version> <device> <date time>".
   On a desktop browser the same button downloads the file.
3. Summarize it: `node tools/read-log.mjs path/to/leafguard-log-....txt` prints launches, errors and warnings,
   lost taps and input-off periods, rounds per run (repeated rounds flagged) and the last 50 lines.

Line format: `+12345ms 2026-12-18T14:03:22.123Z WARN [tap] message {"data":1}`. Categories: start, boot, page, tap,
input, scene, game, run, save, storage, sw, audio, share, backup, powerup, stickers, flow, gl, load, error, console.
A `LOST TAP` warning means the canvas got a touch that no Phaser scene saw (the first-load "touch does nothing" bug);
the line lists each scene, whether it is active, and whether its input is on.

The same hold-the-version-tag overlay and the Debug menu also have **Back up save** (one encoded text file with every
player's save, mailed or downloaded) and **Restore save** (pick that file, confirm with the check mark).

## Saves

Each blob is stored as `LG1:` + base64(JSON) + `.` + checksum. The last good copy is kept as `<key>.prev` and an unreadable
one as `<key>.corrupt`. Older plain-object saves still load and are re-written encoded on the next save.
`tests/save/survive-update.test.ts` loads fixtures of every past save shape through the real store.
