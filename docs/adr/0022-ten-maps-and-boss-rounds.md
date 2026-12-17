# ADR 0022 — Ten maps, multi-boss rounds, and new boss moves

Status: Accepted for lg-xvm. Numbers are starting values chosen with the test bot and are James's to change.

## What we decided

1. The game grows from four maps to ten. Maps 5 to 10 are rounds 41-100, ten rounds each, each map built differently (spiral, reversed with a sea, three lanes, two entrances, narrow canyon, three entrances merging) and each ended by a boss.
2. A round may name `bosses`, a list of `{id, delay}`, as well as the single `boss`. `delay` is seconds after the round's last gloop spawns and replaces that boss's own `arrivalDelay`. The round names one form or the other. The sim keeps `World.bossQueue` (sorted by arrival time) instead of `bossPending` and `bossAt`. Twilight Garden (rounds 41-50) uses this to bring back the earlier four bosses.
3. Three new boss moves. `shell` (Shell Shock): immune for a few seconds each interval, still visible and targetable (`EnemyPool.bossActive`). `heal` (Petal Puff): regains a share of its health each interval. `dash` (Rocky Roll): moves at a multiple of its speed for a short time each interval. Storm Squish reuses `phases` with `summonCount`. Spore Splat reuses `shed`.
4. Water is real. A map's `water` polygons block placement of land friends (`canPlace`), and the board paints them as sea (`stampSea` in `board.ts`).
5. Roads may start at any edge of the play area (left, top, right, bottom). Gloops fade in by road distance (`entryFade`), so an entrance on any edge looks the same.
6. The six new theme kits load lazily, when their map starts (`src/render/kitLoad.ts`), so iPad memory does not grow with every map. The first four kits stay eager.
7. The map select shows ten cards (two rows of five on a 4:3 screen) with two stars each and a lock on closed ones. The unlock rule did not change.
8. The test bot is split. `levels.test.ts` plays maps 1-4, and `levels-bot-5-6`, `-7-8` and `-9-10` play the rest, so each test file stays inside a sane time. A coverage test makes sure every map is in one of them. The bot may place 36 friends on maps 5-10 (18 before).

## Why

Ten maps give a long run of levels. Giving each map its own shape and boss keeps them from feeling copied. Small data-driven changes (a list of bosses, a few new move names) keep the sim simple, pure and testable.

## What this means

- Rounds 1-40, the first four maps and their numbers did not change.
- Balance: Easy has hearts to spare on every map; Normal is tighter on the later maps. Boss health was tuned down for Petal Puff (800) and Storm Squish (350) so the bot wins Normal.
- The difficulty value in the new map files is "expert", copied from the existing map files.
