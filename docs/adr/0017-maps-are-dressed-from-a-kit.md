# ADR 0017 — Maps are dressed from a kit

Status: Accepted. Built for `lg-72t` after James said the meadow looked flat and empty.

## What we decided

A map is its path JSON plus a theme (`src/render/map/themes.ts`). The board is not one painted image and not a hand-placed pile of sprites. A pure, seeded dresser (`src/render/map/dress.ts`) turns the map's path, blockers, and the theme into a list of painted pieces from the scenery kit. `board.ts` stamps that list into one texture (1.5 pixels per unit) and shows it as a single image.

## Why

The first board was one grass tile, a hard-outlined road, and one sprite per blocker. It looked flat and repeated. Painting a whole map by hand does not scale to more maps. The kit lets a new map get trees, rocks, pebbles, worn road edges, and soft shadows for the cost of a path and a theme. One baked image also keeps the iPad's draw calls low.

## What this means

- The dresser has no Phaser and no `Math.random`. Same seed, same meadow.
- Big pieces (trees, bushes, rocks, ponds) stay clear of the path and the top and shop strips, and never stand on a spot where the sim's `canPlace` says a friend could. Small ground bits (pebbles, patches, road wear) may go anywhere on the grass.
- Derived pieces (bush, pebbles, patch) are cut from the painted art by `tools/make-kit.py`, then packed by `tools/pack-atlases.ps1`.
- The soft shadow is the one generated texture (a blurred ellipse).
- Themes are visual only. Gameplay numbers stay in `data/`.
