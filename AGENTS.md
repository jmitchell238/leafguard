# AGENTS.md — read this first, every session

You are helping James build **Leafguard: Treehouse Defenders**, a free, kid-friendly tower defense game that runs in the browser on an iPad. James's son Anakin (age 5) will play it. James is a software engineer and a pastor; keep everything clean and family-friendly.

You do not know this game yet. This file explains it. Then you read the docs in order. **Do not write code until you have read all four docs below.**

## 1. Read these, in this order

1. `docs/GAME_SPEC.md` — what the game is and does, with exact numbers. (Source of truth for gameplay.)
2. `docs/ARCHITECTURE.md` — how the code is organized, interfaces, game loop, save format.
3. `docs/BUILD_PLAN.md` — the numbered steps. You do them one at a time.
4. `docs/ART_PIPELINE.md` — how art works, and how to use placeholder art.

Also: `docs/ARCADE_HUB.md` (how it plugs into James's Arcade Hub; needed in steps 0.2, 0.3, 4.7), `docs/WHERE_WE_ARE.md` (what is built right now), `docs/adr/` (decisions already made), `README.md`, and the JSON files in `data/`.

When you start a session: read this file, open `docs/BUILD_PLAN.md`, find the first unticked step, and tell James which step you are about to do. Then do only that step.

## 2. The game, in plain words (for someone who has never played this kind of game)

This is a **tower defense** game. Picture a garden with a winding dirt **path**. At one end the path starts off-screen. At the other end is a **treehouse**.

- **Enemies** are wobbly jelly blobs called **gloops**. In each **round**, a group of gloops comes in at the start of the path and walks along it toward the treehouse. The player cannot steer them. They always follow the path.
- The player places animal **friends** (called "towers" in the genre) on the open grass **beside** the path. Not on the path, and not on top of each other.
- Friends **attack by themselves**. Each one looks for gloops within its range and throws something at them (acorns, quills, a boom of confetti, snowballs, honey). The player does not aim.
- Gloops have **layers**, like an onion. Popping the outer layer reveals a smaller, faster-or-slower gloop inside (its "child"). A Bubblegum gloop pops into a Lemon, which pops into a Lime, then a Blueberry, then a Berry, then it is gone. Some bigger gloops pop into two or four gloops at once.
- Every pop earns **seeds** (money). The player spends seeds to **buy more friends** and to **upgrade** friends (each friend has 3 upgrade paths with 3 tiers each, with a rule about mixing paths).
- If a gloop reaches the treehouse it **leaks**, and the player loses **hearts** (lives). Lose all hearts and the game is lost.
- The player taps **Play** to start each round, and can tap **Fast** to run time at triple speed. Between rounds there is no time pressure.
- After each round the player gets a flat **bonus** of seeds. If the player survives all 40 rounds, they win.
- Some gloops are special: **Shadow** gloops ignore boom attacks; **sneaky** gloops are see-through and only some friends can see them; **bouncy** gloops heal; **helmet** gloops are twice as tough; the **Jelly Blimp** is a huge slow gloop that bursts into smaller ones.

The player's decisions are: which friend to buy, where to put it, what to upgrade, and what each friend targets (First, Last, Close, or Strong). That is the whole game.

Your first job each time is to make sure you understand the rule you are about to code by finding it in `docs/GAME_SPEC.md`.

## 3. Hard rules (never break these)

1. **One build-plan step at a time.** Do exactly the step James names (or the first unticked step). When it is done and committed, **stop and report**, then wait for James's review. **Never skip ahead, never start the next step, never "also quickly add" something from a later step.**
2. **Use only the data and names in the spec.** Names of towers, enemies, currencies, and screens are the ones in `docs/GAME_SPEC.md` and `data/`. Numbers live in `data/*.json`, not in code. Do not rename things. Do not invent new towers, enemies, upgrades, or rules.
3. **Never use Ninja Kiwi names, art, or sounds.** This game is inspired by a popular tower defense game, but it is an original game. Do not use the name of that game or its series, "Bloons", "MOAB", "BFB", "ZOMG", "DDT", "BAD" (as an enemy name), "Monkey" in any tower name, Ninja Kiwi, or any hero, tower, upgrade, map, or enemy name from that game. Do not download, trace, copy, or imitate their art, sounds, music, or screens. Do not look up their data to copy it. The only place the other game is mentioned is the "Concept reference" in `docs/GAME_SPEC.md`, and it must not be copied into code, data, comments, filenames, UI text, or commit messages.
   - Before each commit, run this in PowerShell and fix anything it finds (it should print nothing):
     `Get-ChildItem -Recurse -File src,tests,data,tools,public -Include *.ts,*.json,*.md,*.html,*.css,*.mjs,*.webmanifest -ErrorAction SilentlyContinue | Select-String -Pattern 'bloon','moab','ninja ?kiwi','monkey'`
4. **The game logic is pure TypeScript with no Phaser imports.** Everything in `src/sim` must work in plain Node. It may not import Phaser, touch the DOM, or use `Date.now`, `performance.now`, `Math.random`, `window`, or `document`. It must have unit tests (Vitest). Phaser code lives only in `src/render` (and `src/main.ts`). Rendering reads sim state; input goes into the sim only as commands. See `docs/ARCHITECTURE.md`.
5. **Tech stack is fixed:** Phaser 4 + TypeScript (strict) + Vite + Vitest. Do not add a game engine, UI framework, or large library. Small tools listed in ARCHITECTURE.md (zod, idb-keyval, vite-plugin-pwa) are allowed. Ask before adding anything else.
6. **The target is iPad Safari**, as an installable PWA. Think about touch (no hover, no right-click, no keyboard), memory (keep textures small), and 60 fps. Do not use browser features Safari lacks.
7. **Kid-friendly, age 5.** No ads. No in-app purchases. No accounts or sign-in. No analytics or trackers. No chat. No external links except the Home button to the Arcade Hub. No violence, blood, weapons, or scary things. No loot boxes, gambling-style mechanics, daily streaks, or timers that pressure the player. Touch targets are at least 110 x 110 world units. The game must be playable with no reading.
8. **Do not change `data/` numbers or the docs to make a test pass.** If a number looks wrong, or a test cannot pass with the data as it is, stop and tell James what you found. Balance is James's call.
9. **Ask, don't guess.** If the spec is silent or unclear, or two docs disagree, **stop and ask James a specific question** (with your suggested answer). Do not invent a rule and keep going.
10. **Stay inside the step's file list.** If you need to touch another file, say why in your report. Do not do drive-by refactors.

## 4. Environment

- James's PC runs **Windows**. The shell is **PowerShell**. Use PowerShell syntax. Chain commands with `;` (Windows PowerShell 5.1 does not support `&&`). Paths use `\` in the shell but `/` in code and config.
- The GitHub repo is **https://github.com/jmitchell238/leafguard**. Remote `origin` is `git@github.com:jmitchell238/leafguard.git`. After each step is committed, **push `main`** (`git push origin main`) so Pages and the next session match this PC. Never force-push. Never rename the repo. Never add another remote. See `docs/adr/0016-one-step-then-push.md`.
- **Commit after every step**, on the current branch, with a clear message in the form `step 1.4: spawner, movement, leaks, round flow` (see each step in the build plan). One step = one commit when possible. Only stage files you meant to change (`git add <paths>`, not `git add .` unless you checked `git status`). Never commit `node_modules`, `dist`, or secrets.
- Node: an LTS version. Package manager: **npm**. Do not switch to pnpm or yarn.
- Run the dev server with `npm run dev` and open http://localhost:5173/leafguard/ (the base path is /leafguard/ because the game will be hosted at https://jmitchell238.github.io/leafguard/).
- Windows line endings: `.gitattributes` is already set. Do not "fix" line endings across the repo.

## 5. Definition of done (every step)

A step is done only when **all** of these are true:

1. The step's **acceptance checks** in `docs/BUILD_PLAN.md` all pass, with the exact numbers given there.
2. `npm test` passes (all Vitest tests, including the new ones for this step).
3. `npm run typecheck` passes (no TypeScript errors; no `any` unless justified in a comment).
4. `npm run build` passes.
5. It **runs in the browser** (`npm run dev`): load the page, exercise what you changed, and confirm it works. If the step has no visible change, confirm the page still loads with no console errors. (Steps 0.1 to 0.3 follow the checks written in the plan.)
6. The banned-names search in rule 3 prints nothing.
7. The step's box is ticked in the **Progress** list at the top of `docs/BUILD_PLAN.md`, everything is **committed** with the message from the plan, the matching bead is closed, and `main` is pushed to `origin`.
8. You wrote a short report to James (see below) and stopped.

If you cannot meet one of these, do not mark the step done. Say exactly which check failed and why.

## 6. What to report after each step

Keep it short and plain:

- Which step, and the commit hash.
- Which acceptance checks passed (list them) and the test counts.
- Anything that surprised you, anything you were unsure about, and any questions.
- What James should look at (a URL or a screen), if anything.
- "Waiting for your OK before step X.Y."

## 7. Where things go

| Thing | Location |
|---|---|
| Game logic (pure) | `src/sim/` |
| Data loading and validation | `src/data/` |
| Phaser scenes, views, UI | `src/render/` |
| Audio, save, platform helpers | `src/audio/`, `src/save/`, `src/platform/` |
| Tests | `tests/` (mirrors `src/`) |
| Game data (JSON) | `data/` |
| Source art (not shipped) | `art/` |
| Shipped art and audio | `public/assets/` |
| Dev scripts | `tools/` |

## 8. Issue tracking

Beads are set up. The issue prefix is `lg`. The checklist at the top of `docs/BUILD_PLAN.md` is still the order of work. Beads record the same steps and what each one is for.

- `bd ready` shows the next step. `bd show lg-gj5` is the 0.1.0 release.
- When you start a step, `bd update <id> --status in_progress`. When you commit it, `bd close <id> --reason "..."`.
- Commit `.beads/issues.jsonl` with the step. Do not commit `.beads/embeddeddolt/`.
- Phases 5 through 10 are `lg-gj5.25`. They stay deferred. Do not start them unless James says so.
- Do not create a second markdown TODO list. `docs/WHERE_WE_ARE.md` is the map, not a checklist.

## 9. If you are stuck

Stop. Write what you tried, what you expected, and what happened. Ask James. A good question is better than a guess that has to be undone.
