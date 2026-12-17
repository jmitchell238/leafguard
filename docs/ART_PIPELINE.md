# Art Pipeline

Goal: high-quality, textured, warm storybook art made in Blender, shipped as small 2D sprite atlases. The game itself is 2D (Phaser). The board never changes camera angle, so pre-rendered 3D looks the same as real-time 3D and runs much faster on an iPad.

**Placeholder art comes first.** The game must be fully playable with generated placeholder art (Section 7) before any real art exists. Real art swaps in later (step 4.6) by using the **same frame keys**, with no logic changes.

All art is original. Never trace, copy, or imitate art from other games.

## 1. Units and sizes

- The game board is 1600 x 1200 **world units**. The game draws at 2732 x 2048 physical pixels at most (iPad Pro 12.9 in landscape), which is about 1.7 pixels per unit.
- **Art scale: 1.5 pixels per world unit.** A thing that is 100 units wide in the game is 150 px wide in its image. Phaser scales it to the screen.

| Asset | Size in world units | Image size (px) | Notes |
|---|---|---|---|
| Map background | 1600 x 1200 | 2400 x 1800 | one image, no gloops or friends in it; WebP |
| Map overlay | 1600 x 1200 | 2400 x 1800 (or smaller pieces) | tree tops, bridges; drawn above gloops. Mostly transparent |
| Friend (tower) | 128 x 128 box | 192 x 192 | base look and a look per upgrade path (Section 4) |
| Small gloop (berry to bubblegum) | 64 x 64 box | 96 x 96 | |
| Shadow gloop | 72 x 72 box | 108 x 108 (use 112 x 112) | |
| Clay gloop | 88 x 88 box | 132 x 132 (use 136 x 136) | |
| Jelly Blimp | 200 x 200 box | 300 x 300 (use 304 x 304) | |
| Projectiles | 24 to 48 | 36 to 72 | |
| UI icons | 110 x 110 | 165 x 165 (use 168 x 168) | |
| App icons | n/a | 192, 512, maskable 512, apple-touch 180 | |

Keep every sprite's visual center at the middle of its box, with feet or base slightly below center. Gameplay uses the circle sizes in the data (footprint, radius), not the art size.

## 2. Blender setup

- Use the free Blender (current LTS or newer). Keep one .blend per asset group in `art/blender/`: `friends.blend`, `gloops.blend`, `projectiles.blend`, `ui.blend`, `map_meadow.blend`.
- **Camera**: orthographic, looking down at the scene at a fixed tilt of **55 degrees** from horizontal (a three-quarter view), the same camera for every friend, gloop, and the map, so everything lines up. Save it as a camera named `GameCam`.
- **Light**: one soft sun lamp from the top left, plus a soft world light. Use the same light setup everywhere. Turn on ambient occlusion. Eevee is enough; Cycles is fine for the map.
- **Style**: warm storybook, rounded shapes, hand-painted or simple PBR textures (no flat untextured gray polygons). Big friendly eyes. Clean silhouettes that read at small size.
- **Render settings**: transparent film, 8-bit PNG output, film filter 1.5 px, resolution as in Section 1.
- **Shadows**: render a separate soft contact shadow as its own frame (`shadow`) or let the game draw a blob shadow. Do not bake the ground into sprites.
- Keep poly counts small (a few thousand per friend). Texture size per asset at most 1024 x 1024.

## 3. Rendering sprites with a script

- Write `art/scripts/render_sprites.py` (Blender Python). It reads a small `art/scripts/render_manifest.json` listing objects, looks, animations, and frame counts, renders each frame to `art/out/<name>.png`, and writes the file names using the convention in Section 5.
- Run it headless: `blender -b art\blender\friends.blend -P art\scripts\render_sprites.py -- --out art\out`
- `art/out/` is git-ignored (big files). Packed atlases go to `public/assets/` and are committed.

### Animation frames

| Thing | Animations | Frames |
|---|---|---|
| Friend | idle (loop), attack (once) | idle 4, attack 6 |
| Gloop | idle wobble (loop), pop (once) | idle 6, pop 6 |
| Jelly Blimp | idle, pop | idle 6, pop 8 |
| Projectile | fly (loop) | 1 to 4 |
| UI icon | none | 1 |

Friends are drawn facing the lower right. The game flips the sprite horizontally when the target is on the left. (8-direction frames are a later polish.)

## 4. Looks (friend upgrades)

Each friend has a **base** look and, for each upgrade path, a look for tier 1, 2, and 3: keys `p1t1` ... `p3t3` (path number then tier). The picture shown is the look of the friend's highest-tier path (ties go to the lower path number), as in GAME_SPEC.md 8.3. For the MVP, art pass 1 only requires **base**; tiers can reuse the base picture plus small accessories (hat, scarf) added in the engine, then get their own looks later. 5 friends x 10 looks x 10 frames is a lot, so do it in order of value.

## 5. Naming conventions

### Atlas files (in `public/assets/`)

`friends.png` + `friends.json`, `gloops.png` + `gloops.json`, `fx.png` + `fx.json`, `ui.png` + `ui.json`, `scenery.png` (the map kit, see Section 11). Maps are dressed from that kit, not painted as single images. Atlas JSON uses Phaser's "JSON hash" format. Pages are at most 2048 x 2048.

### Frame keys (used in code)

| Kind | Key pattern | Example |
|---|---|---|
| Friend frame | `friend/<towerId>/<look>/<anim>_<NN>` | `friend/acorn_squirrel/base/idle_00` |
| Gloop frame | `gloop/<enemyId>/<anim>_<NN>` | `gloop/clay/pop_03` |
| Gloop modifier overlays | `gloop/mod/sneaky`, `gloop/mod/bouncy`, `gloop/mod/helmet_small`, `gloop/mod/helmet_medium`, `gloop/mod/helmet_large` | |
| Projectile | `fx/proj_<projectile>_<NN>` | `fx/proj_acorn_00` (ids from the data: acorn, quill, clap, chill_ring, honey) |
| Effects | `fx/confetti_<NN>`, `fx/seed_plus`, `fx/ring_<NN>` | |
| UI | `ui/<name>` | `ui/icon_seed`, `ui/icon_heart`, `ui/btn_play`, `ui/btn_fast`, `ui/btn_pause`, `ui/btn_check`, `ui/btn_x`, `ui/icon_first`, `ui/icon_last`, `ui/icon_close`, `ui/icon_strong`, `ui/icon_lock` |
| Shop card art | `ui/card_<towerId>` | `ui/card_honey_bee` |
| Map images | the exact strings in `data/maps/*.json` (`background`, `overlay`) | `map_meadow_bg`, `map_meadow_overlay` |

- `<towerId>` and `<enemyId>` are the ids from `data/towers.json` and `data/enemies.json` (lowercase, underscores).
- `<NN>` is a two-digit frame number starting at 00.
- Source PNG names from Blender: `<towerId>__<look>__<anim>_<NN>.png` (double underscores). The pack script turns them into the frame keys above.
- All code gets a frame key only through one helper module, `src/render/art.ts` (functions like `friendFrame(towerId, look, anim, n)`). Never type frame keys inline elsewhere.

## 6. Packing, compression, budgets

- Pack with a free tool such as free-tex-packer (MIT) through its command line, or TexturePacker if James has it. Trim transparent borders, 2 px padding, no rotation (keeps Phaser simple).
- Export PNG first. Try WebP (lossless or high quality) and keep it only if it loads fine in iPad Safari.
- **Size budgets (targets; measure and report actual sizes in step 4.6):**
  - first load (everything needed to reach the title and play the first map), compressed: under **15 MB**
  - each extra map: under **4 MB**
  - texture memory in use at once: under about **150 MB** decoded (width x height x 4 bytes per atlas page)
  - no texture bigger than 2048 x 2048 except the map images (2400 x 1800)
- Do not ship the .blend files or the raw renders. Keep them in `art/` (source).
- Preload the shared atlases at boot; load a map's images when that map is chosen.

## 7. Placeholder art (use this until real art exists)

Placeholder textures are **generated at runtime** in `PreloadScene` with Phaser Graphics (`generateTexture`), under the **same frame keys** as the real art, so nothing else changes later. No image files needed.

| Thing | Placeholder |
|---|---|
| Map background | flat grass-green (#CDE8B0) rectangle 1600 x 1200; the path drawn as a light-brown (#D9B382) band of width 68 following the baked path; blockers drawn from the map data (pond blue #7FB9E8, tree dark green with a lighter circle, rock gray); a small treehouse shape at `treehouse` |
| Map overlay | empty (transparent) |
| Gloops | filled circle of the enemy's `color`, radius from `radius`, a white eye circle with a dark pupil; idle wobble = scale pulse in code; pop frames = a few expanding confetti dots |
| Modifiers | sneaky: draw at 40% opacity and add a small sparkle; bouncy: a small zig-zag spring above; helmet: a gray band across the circle |
| Friends | rounded square (about 56 x 56 units) of the tower's `color` with a darker outline, a white initial letter of its name in the middle, and small tier dots under it |
| Projectiles | acorn: brown circle 12; quill: thin tan line; clap: expanding light-yellow circle; chill_ring: expanding light-blue ring; honey: amber circle 14 |
| UI | solid rounded rectangles with simple shapes: seed = brown oval, heart = red heart, play = green triangle, fast = double triangle, pause = two bars, check = green circle with a check, x = red circle with an X |
| Fonts | system font stack for placeholder text |

Rules:
- Placeholder art must look clean and readable, not like debug art, because Anakin will see it.
- Put all of it in `src/render/placeholders.ts`, behind the same key helper (`art.ts`) as real art. A single flag (`USE_PLACEHOLDERS`) picks which source is used for each atlas, so real art can arrive one atlas at a time.

## 8. Free sources and licenses

Always check the license on the page when you download. Record every asset in `CREDITS.md` with name, author, URL, license, and date. Prefer CC0.

| Source | License (as the site states it) | Good for |
|---|---|---|
| Kenney (kenney.nl) | CC0 | UI icons, sounds, placeholder shapes |
| Poly Haven (polyhaven.com) | CC0 | textures, HDRIs for lighting, models |
| ambientCG (ambientcg.com) | CC0 | PBR textures (grass, wood, stone, bark) |
| Quaternius (quaternius.com) | CC0 | stylized animals and nature models to restyle |
| Freesound (freesound.org) | per sound: CC0, CC-BY, or other | pops, boings, ambience (credit CC-BY) |
| OpenGameArt (opengameart.org) | per asset, mixed | music and sounds; check each |
| Google Fonts (fonts.google.com) | mostly SIL Open Font License | a round friendly font; check the font page |
| jsfxr (sfxr.me) | sounds you generate are yours | simple effect sounds |

Do not use: anything ripped from games, AI-generated art or sound that imitates a specific game, or assets with unclear or non-commercial-only licenses.

## 9. AI-generated painted art (approved by James, 2026-12-15)

- James approved shipping AI-generated painted art in the established storybook style (the friends and title art were made this way). See ADR 0018.
- It is generated with Figma's image generator. Prompts describe the original theme in plain words ("friendly storybook oak tree, warm colors, rounded shapes, transparent background"). Never name another game, its characters, or an artist.
- Keep the raw generated sheets in `art/gen/` (source, not shipped). Cut them into sprites with a script in `tools/` (for the map kit: `tools/cut-gen-kit.py`), then pack.
- Record each generated set in `CREDITS.md` as original, AI-generated.

- Bosses: `art/gen/bosses.png` (2x2: Big Berry, Pumpkin Pudding, Grape Gulper, King Jelly) is cut by `tools/cut-bosses.py` into `art/paint/boss_<id>.png` (every piece of a quadrant kept, longest side 320 px). They are packed into the gloops atlas as `boss/<enemy id>` (`bossFrame` in `src/render/art.ts`), then `python tools/optimize-atlases.py gloops`. The leaf pile Pumpkin Pudding hides under is the autumn kit's `kit/autumn_leaves`. King Jelly's helmet reuses the `gloop/mod/helmet_large` picture, tinted and scaled.

## 10. Checklist when adding an art asset

1. The asset is original and the license is recorded.
2. The frame key follows Section 5 and goes through `art.ts`.
3. Size matches Section 1.
4. The atlas page is at most 2048 x 2048 and the budgets in Section 6 still hold.
5. The game still runs with this atlas turned off (placeholders) and turned on.

## 11. What step 4.6 shipped

James did not have Blender renders yet. The pictures already painted for the meadow, the five friends, the eight gloops, and the shots were packed instead. Source PNGs live in `art/paint/`. `tools/pack-atlases.ps1` writes Phaser JSON-hash atlases to `public/assets/`:

| Atlas | What it holds |
|---|---|
| `friends.png` | each friend's base idle frame 00 |
| `gloops.png` | each gloop's idle frame 00 |
| `fx.png` | acorn, quill, honey, snow, clap, and confetti 00–05 |
| `scenery.png` | grass, dirt, road, tree, pond, rock, treehouse, plus derived bush, pebble_a, pebble_b, patch (the pond and treehouse are still used) |
| `kit.png` | the generated map kit: lawn, footpath strip, 9 trees, 16 props (`kit/<name>`) |

Pages are under 2048. Nothing is rotated. Preload copies each frame onto the same key the views already ask for, then `generatePlaceholders` fills only the keys that are still missing.

The title, map, and difficulty screens use painted pictures in `public/assets/ui/` (meadow background, Play, Continue, home, settings, Easy, Normal, Back, the Sunny Meadow sign, and the two stars). Sources are in `art/ui/`. Recut them with `powershell.exe -NoProfile -File tools\prep-menu-art.ps1`.

Still missing, and still placeholders or drawn shapes until James has the pictures:

- Blender files, idle loops, attack frames, and pop frames
- Upgrade looks (`p1t1` through `p3t3`)
- UI icons (`ui/icon_seed` and the rest of the UI row in Section 5)
- Sneaky, bouncy, and helmet badges

Repack after changing a source PNG: `powershell.exe -NoProfile -File tools\pack-atlases.ps1`

## 12. Map kit and dresser (ADR 0017, 0018)

Maps are not single painted images. The board is dressed from the kit:

- `src/render/map/dress.ts` is a pure, seeded function: map, baked path, theme, and a "can a friend stand here" check in, a list of placements out (frame, position, scale, flip, rotation, tint, alpha, depth).
- `src/render/map/themes.ts` holds one theme per map (tree mix, bushes, flowers, seed). A new map is its JSON path plus a theme.
- `src/render/view/board.ts` tiles the lawn, bends the footpath strip along the baked path with a Rope (dirt band = `trackWidth`, grassy edges overhang), stamps the decor, and bakes everything into one 2400 x 1800 texture.
- `tools/cut-gen-kit.py` cuts `art/gen/` into `art/paint/kit_*.png` (and makes the lawn and path seamless). Run it, then `tools/pack-atlases.ps1`. `tools/make-kit.py` makes the older derived pieces.

## 13. Theme kits and the ten maps (ADR 0017, 0018, 0022)

Each map has a `theme` in its JSON ("meadow", "autumn", "pond", "snow"). `src/render/view/board.ts` picks the theme from `src/render/map/themes.ts`, which names the lawn, the footpath strip, the trees, the props and the landmarks that map is dressed with. Three more generated kits ship beside the meadow kit:

| Atlas | Source sheets in `art/gen/` | Frames |
|---|---|---|
| `kit_autumn.png` | `autumn_props.png` (4x4), `autumn_ground.png`, `autumn_road.png` | maple, oak, birch, pine, sapling, bush, leaf pile, mushrooms, log, stump, pumpkins, basket, fence, stones, grass, fern, ground, road |
| `kit_pond.png` | `pond_props.png` (4x4); Lily Pond reuses the meadow lawn and road | big and small lake, willow, round tree, cattails, lilies, jetty, footbridge, rocks, irises, daisies, bush, log, grass |
| `kit_snow.png` | `snow_props.png` (4x4), `snow_ground.png`, `snow_road.png` | firs, bare birch, snowy bush, snowman, rock, snowballs, frozen pond, stump, sled, fence, cabin, holly, firewood, cones, signpost, ground, road |

Six more kits ship for maps 5 to 10, each from `<theme>_props.png` (4x4), `<theme>_ground.png` and `<theme>_road.png` in `art/gen/`:

| Atlas | Theme | Frames |
|---|---|---|
| `kit_twilight.png` | twilight | glow trees, topiary, roses, lavender, moonflowers, fountain, lantern, statue, bench, birdbath, ground, road |
| `kit_beach.png` | beach | palms-and-grass, umbrella, sandcastle, rowboat, driftwood, tide pools, shells, rocks, ground, boardwalk road |
| `kit_mushroom.png` | mushroom | giant and small mushrooms, mushroom house, ferns, logs, ground, road |
| `kit_orchard.png` | orchard | apple and cherry trees, berry bushes, baskets, barrel, cart, ground, road |
| `kit_canyon.png` | canyon | rocks, arch, cactus, barrel, cave, ground, road |
| `kit_cloud.png` | cloud | cloud puffs, towers, flowers, ground, road |

These six load lazily (`src/render/kitLoad.ts`: `ensureKit` in `GameScene` before the board is drawn) so memory stays low on an iPad. The meadow, autumn, pond and snow kits load at start. A sea (`map.water`) is painted onto a canvas by `stampSea` in `board.ts`, with colours from the theme's `sea`; the dresser keeps decor out of water. `art/gen/bosses_b.png` holds the five new boss jellies, cut by `tools/cut-bosses.py` into `boss/<id>` frames in the gloops atlas. `tools/cut-gen-kit.py` splits sprites that touch at their base and drops stray slivers. Pack with `tools\pack-atlases.ps1 kit_twilight kit_beach kit_mushroom kit_orchard kit_canyon kit_cloud gloops` and shrink with `tools/optimize-atlases.py`. The ten map-select pictures are `public/assets/ui/map_<id>.jpg` (480 x 360, about 60 KB).

Frames are `kit/<name>` like the meadow kit (`kit/tree_autumn_maple`, `kit/pond_big`, `kit/snow_cabin`). Make them with:

1. `python tools/cut-gen-kit.py themes` cuts each 4x4 sheet by grid cell (a sprite of several pieces, like three lily pads, stays whole), makes the grounds seamless (the snow ground is darkened a little so the pale road stands out) and crops the roads.
2. `powershell.exe -NoProfile -File tools\pack-atlases.ps1 kit_autumn kit_pond kit_snow` packs only those atlases (pages at most 2048; no names means every atlas).
3. `python tools/optimize-atlases.py kit_autumn kit_pond kit_snow` (they are in its default list) keeps each PNG under 1 MB.

Roads that fork or come in by two entrances are listed in the map's `paths`; every path ends at the treehouse. The board draws a shared stretch once (`src/render/map/junctions.ts`) and lays a feathered dirt patch where one road leaves or joins another. The treehouse sprite is the same on every map. The four map-select pictures are `public/assets/ui/map_<id>.jpg` (480 x 360, board only, no HUD).

