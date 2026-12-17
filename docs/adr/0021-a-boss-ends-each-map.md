# ADR 0021 — A boss ends each map

Status: Accepted. James decided this on 16 December 2026.

## What we decided

Every map's last round (10, 20, 30, 40) ends with that map's own boss. It walks in after the round's normal wave has finished spawning. Beating the boss, and the rest of the round, wins the map. Bosses are friendly giant fruit jellies, never scary.

1. Sunny Meadow: Big Berry. It sheds 2 or 3 little berry gloops onto the road every few seconds.
2. Autumn Woods: Pumpkin Pudding. It hides under a leaf pile for about 2 seconds at a time: untargetable, no damage, still walking slowly.
3. Lily Pond: Grape Gulper. It hops a fixed distance along the road every few seconds.
4. Snowy Hill: King Jelly. Phase one wears a snowy helmet (double health). When that is gone the helmet breaks, a Jelly Blimp is summoned, and phase two carries on at normal health.

A boss that reaches the treehouse costs a fixed number of hearts (40, 60, 80, 100), so a leak hurts but never ends an Easy game on its own. Each boss is tougher than the last. Numbers are in `data/enemies.json` and are James's to change. Eventually a fifth, special map may bring back bosses already beaten.

## Why

A boss gives each ten-round level a clear last moment to prepare for and celebrate, and each one asks the player to do something a little different.

## What this means

- Data: a boss is an `EnemyDef` with a `boss` block (`move`: shed, hide, hop or phases, plus its numbers and `leakHearts`). A round names it with `boss`. The validator checks the references and that a boss has no children and no regrow.
- Sim: `World.bossPending` and `bossAt` hold the boss until it arrives. `src/sim/systems/boss.ts` runs the timed moves. A hidden boss (`EnemyPool.hidden`) is skipped by targeting, shots, splash and pulses. The helmet break is in `src/sim/damage.ts`. `finishRound` waits for the boss. New events: `bossSpawned` and `bossMove`.
- Look: `src/render/view/bossFx.ts` paints the boss, its leaf pile, helmet, hop arc and confetti. The HUD boss bar is in `HudScene.ts`.
- Existing numbers in the rounds, friends, difficulties and gloops did not change. Round hints for rounds 10, 20, 30 and 40 were rewritten for the bosses.
