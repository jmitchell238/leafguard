# Leafguard: Treehouse Defenders

A free, kid-friendly tower defense game for the browser and the iPad, made for James's son Anakin.

Friendly garden animals defend their treehouse from wobbly jelly blobs called gloops. You place animal friends beside a winding path, they toss acorns, quills, snowballs, and honey on their own, and every pop earns seeds you can spend on more friends and upgrades. No ads, no purchases, no accounts, nothing scary.

It is an original game inspired by the tower defense genre. All names, art, and sounds are original.

## Why this repo is docs-first

This repo starts with documents and data, not code. A coding agent (Cursor with Grok) builds the game one small step at a time from the docs, and James reviews each step. Start with **AGENTS.md**.

| File | What it is |
|---|---|
| AGENTS.md | Rules and entry point for the coding agent |
| docs/GAME_SPEC.md | The full game design, with exact numbers |
| docs/ARCHITECTURE.md | Code structure, data interfaces, game loop, saves |
| docs/BUILD_PLAN.md | The numbered build steps and their pass/fail checks |
| docs/ART_PIPELINE.md | Blender-to-sprite art pipeline and placeholder art |
| docs/ARCADE_HUB.md | How it plugs into the Arcade Hub |
| data/ | Starter game data (towers, enemies, rounds, difficulties, map) |

## How to run (after step 0.1 of the build plan exists)

Windows PowerShell:

```powershell
npm install
npm run dev        # open http://localhost:5173/leafguard/
npm test           # Vitest unit tests
npm run typecheck
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

Until step 0.1 is done there is nothing to run: the repo contains only documents and data.

## Where it will live

Planned home: https://jmitchell238.github.io/leafguard/ (its own GitHub Pages site), linked from the Arcade Hub at https://jmitchell238.github.io/arcade-hub/. See docs/ARCADE_HUB.md. The git repo is local only for now, with no remote.
