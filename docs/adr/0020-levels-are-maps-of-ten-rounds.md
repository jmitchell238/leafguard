# ADR 0020 — Levels are maps of ten rounds

Status: Accepted. James decided this on 15 December 2026.

## What we decided

A level is a map. The 40 rounds in `data/rounds.json` stay exactly as they are, and they are split across four maps, ten rounds each, played in order:

| Order | Map | Rounds | Starting seeds Easy | Starting seeds Normal |
|---|---|---|---|---|
| 1 | Sunny Meadow | 1-10 | 650 | 650 |
| 2 | Autumn Woods | 11-20 | 2400 | 2400 |
| 3 | Lily Pond | 21-30 | 5300 | 6000 |
| 4 | Snowy Hill | 31-40 | 9700 | 11000 |

On the first two maps the starting seeds are the same on Easy and Normal. On the last two, James gave Normal more (decided 16 December 2026), because the simple test bot could not win Snowy Hill on Normal with 9700. In the map file `level.startSeeds` is either one number or `{ "easy": n, "normal": n }`. Hearts are full on every map and still come from the difficulty. Seeds, hearts and friends do not carry over. Winning a map on Easy or Normal opens the next one. Stars are kept per map and per difficulty. No number in `rounds.json`, `enemies.json`, `towers.json` or `difficulties.json` changed.

## Why

Forty rounds in one sitting is a lot for a five-year-old. Ten rounds is a short game with a clear end, a new place to look at, and a star to earn. The later maps start with more seeds because their rounds are tougher, so a new map is a fresh start and not a continuation that needs the old board.

## What this means

- Each `data/maps/*.json` has a `theme` ("meadow", "autumn", "pond" or "snow") and a `level` with `order`, `firstRound`, `lastRound` and `startSeeds`. The loader reads every file in `data/maps/` and sorts by `level.order`. The validator rejects a level that is out of order, past the last round, or shares a round with another map.
- The sim plays only its map's rounds. A new world starts at `firstRound` with `level.startSeeds`. The round bonus still uses the real round number. Victory fires after `lastRound`. The difficulty's own `startSeeds`, `firstRound` and `lastRound` are no longer read.
- The HUD shows the round within the map ("3 / 10"). Hints are looked up by the real round.
- A map is open when it is the first one, or the map before it has any star. Nothing new is saved for this; it comes from the stars.
- The save version stays 1. An autosave whose map is unknown, or whose round is outside that map's rounds (an old 40-round meadow save past round 10), is dropped when the game loads. Stars from the old game stay, so an old meadow star opens Autumn Woods.
- A won map clears its autosave. The Victory screen has a Next button when another map follows, and it starts that map on the same difficulty.
- The map select screen shows four painted cards, and a locked card is greyed with a padlock.
- If the balance is wrong for a map, change the starting seeds in the map file. That is James's call.
