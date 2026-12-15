# ADR 0013 — Win, lose, and remember

Status: Accepted. A leak can already end the game (step 1.4). The snapshot, Try Again, and the real screens are steps 3.3, 4.4, and 4.5 (`lg-gj5.17`, `lg-gj5.21`, `lg-gj5.22`).

## What we decided

Clear round 40 with hearts left and you win. Reach 0 hearts and you lose, and spawning stops. The game remembers the start of the next round on this iPad, so Continue and Try Round Again put the same friends back. There is no account and no server.

## Why

A five-year-old will close the tab. Coming back should be the same garden, not a login. Losing a round should offer the same round again, free.

## What this means

The remembered state is the start of a round, not the middle of one. Restoring a friend rebuilds its attack from its upgrade steps. A broken save is ignored, not crashed on. The file stays on the device, under a name that starts with `leafguard`.
