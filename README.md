# Leafguard: Treehouse Defenders

A free, kid-friendly tower defense game for the browser and the iPad, made for James's son Anakin.

Friendly garden animals defend their treehouse from wobbly jelly blobs called gloops. You place animal friends beside a winding path, they toss acorns, quills, snowballs, and honey on their own, and every pop earns seeds you can spend on more friends and upgrades. No ads, no purchases, no accounts, nothing scary.

It is an original game inspired by the tower defense genre. All names, art, and sounds are original.

## Why this repo is docs-first

The game is playable locally through 40 rounds. A coding agent builds one step at a time from the docs, and James reviews each step. Start with **AGENTS.md**. What is on the screen today is `docs/WHERE_WE_ARE.md`.

| File | What it is |
|---|---|
| AGENTS.md | Rules and entry point for the coding agent |
| docs/GAME_SPEC.md | The full game design, with exact numbers |
| docs/ARCHITECTURE.md | Code structure, data interfaces, game loop, saves |
| docs/BUILD_PLAN.md | The numbered build steps and their pass/fail checks |
| docs/ART_PIPELINE.md | Blender-to-sprite art pipeline and placeholder art |
| docs/ARCADE_HUB.md | How it plugs into the Arcade Hub |
| data/ | Starter game data (towers, enemies, rounds, difficulties, map) |

## How to run

Windows PowerShell:

```powershell
npm install
npm run dev          # open http://localhost:5173/leafguard/
npm test             # Vitest unit tests
npm run typecheck    # tsc --noEmit
npm run build        # typecheck, then production build into dist/
npm run preview      # serve the production build locally
npm run report:rounds  # print the round balance report
```

The game is served under `/leafguard/`, so use that path, not the bare localhost address.

## How it is deployed

Pushing `main` runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages. The public URL https://jmitchell238.github.io/leafguard/ works only after GitHub Pages is turned on (Settings, Pages, Source: GitHub Actions).

## Where it lives

Source: https://github.com/jmitchell238/leafguard

Source is on `main`. Home in the game opens the Arcade Hub at https://jmitchell238.github.io/arcade-hub/. See `docs/ARCADE_HUB.md`.
