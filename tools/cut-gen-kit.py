"""Cut the generated map kit in art/gen/ into trimmed sprites in art/paint/kit_*.png.

props_a.png  (4x4 props on transparent), trees_a.png (3x3 trees), grass.png (lawn), road_strip.png (footpath).
Sprites are found by connected alpha blobs (nearby bits are merged), then named by grid order.
Grass and road are made seamless. Then run tools/pack-atlases.ps1 (frames kit/<name>).
Run: python tools/cut-gen-kit.py          (everything)
     python tools/cut-gen-kit.py themes   (only the theme kits: autumn, pond, snow, twilight, beach, mushroom, orchard, canyon, cloud)

The theme kits (autumn_props / pond_props / snow_props 4x4 sheets, autumn and snow ground and road) are cut by grid cell,
so a sprite made of several pieces (three lily pads, a fence) stays whole. Pack them with
tools/pack-atlases.ps1 kit_autumn kit_pond kit_snow kit_twilight kit_beach kit_mushroom kit_orchard kit_canyon kit_cloud.
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GEN = os.path.join(ROOT, 'art', 'gen')
OUT = os.path.join(ROOT, 'art', 'paint')

PROPS = ['bush_round', 'bush_flower', 'grass_tuft', 'mushrooms',
         'stump', 'log', 'daisies', 'wildflowers',
         'fence', 'stepping_stone', 'stones', 'clover',
         'fern', 'sunflowers', 'lilypad', 'signpost']
TREES = ['tree_oak', 'tree_oak_small', 'tree_poplar',
         'tree_cherry', 'tree_fir', 'tree_birch',
         'tree_apple', 'tree_maple', 'sapling']
PROP_SCALE = 0.6
TREE_SCALE = 1.0


def blobs(alpha, merge=10):
    """Label blobs of alpha > 40, merging pieces closer than `merge` px. Returns a label array at full size."""
    step = 4
    small = (alpha[::step, ::step] > 40)
    r = max(1, merge // step)
    h, w = small.shape
    grown = small.copy()
    for _ in range(r):
        g = grown.copy()
        g[1:, :] |= grown[:-1, :]
        g[:-1, :] |= grown[1:, :]
        g[:, 1:] |= grown[:, :-1]
        g[:, :-1] |= grown[:, 1:]
        grown = g
    labels = np.zeros((h, w), dtype=np.int32)
    n = 0
    for y in range(h):
        for x in range(w):
            if grown[y, x] and labels[y, x] == 0:
                n += 1
                q = deque([(y, x)])
                labels[y, x] = n
                while q:
                    cy, cx = q.popleft()
                    for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                        if 0 <= ny < h and 0 <= nx < w and grown[ny, nx] and labels[ny, nx] == 0:
                            labels[ny, nx] = n
                            q.append((ny, nx))
    full = np.kron(labels, np.ones((step, step), dtype=np.int32))
    full = np.pad(full, ((0, alpha.shape[0] - full.shape[0]), (0, alpha.shape[1] - full.shape[1])))
    return full, n


def cut(sheet, names, cols, scale):
    im = Image.open(os.path.join(GEN, sheet)).convert('RGBA')
    arr = np.array(im)
    alpha = arr[:, :, 3]
    labels, n = blobs(alpha)
    comps = []
    for i in range(1, n + 1):
        ys, xs = np.where((labels == i) & (alpha > 40))
        if len(ys) < 400:
            continue
        comps.append((i, ys.mean(), xs.mean()))
    if len(comps) != len(names):
        raise SystemExit(f'{sheet}: found {len(comps)} sprites, expected {len(names)}')
    rows = len(names) // cols
    cell = alpha.shape[0] / rows
    comps.sort(key=lambda c: (int(c[1] // cell), c[2]))
    for (i, _, _), name in zip(comps, names):
        mask = labels == i
        piece = arr.copy()
        piece[~mask, 3] = 0
        piece[:, :, 3] = np.where(piece[:, :, 3] < 12, 0, piece[:, :, 3])
        img = Image.fromarray(piece)
        img = img.crop(img.getchannel('A').getbbox())
        if scale != 1:
            img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
        img.save(os.path.join(OUT, f'kit_{name}.png'), optimize=True)
        print(name, img.size)


def seamless_h(img, blend):
    """Make left and right edges meet: roll by half, then blend the original back over the new seam."""
    arr = np.array(img).astype(np.float32)
    h, w = arr.shape[:2]
    rolled = np.roll(arr, w // 2, axis=1)
    x = np.arange(w, dtype=np.float32)
    d = np.abs(x - w / 2) / blend
    m = np.clip(1 - d, 0, 1)
    m = (0.5 - 0.5 * np.cos(m * np.pi))[None, :, None]
    return Image.fromarray(np.clip(rolled * (1 - m) + arr * m, 0, 255).astype(np.uint8), img.mode)


def seamless_both(img, blend):
    return seamless_h(seamless_h(img, blend).transpose(Image.TRANSPOSE), blend).transpose(Image.TRANSPOSE)


def grass():
    im = Image.open(os.path.join(GEN, 'grass.png')).convert('RGB')
    im = seamless_both(im, 220)
    im.save(os.path.join(OUT, 'kit_grass.png'), optimize=True)
    print('grass', im.size)


def road():
    im = Image.open(os.path.join(GEN, 'road_strip.png')).convert('RGBA')
    im = im.crop((0, 90, im.width, 550))
    im = seamless_h(im, 420)
    im = im.resize((1024, round(im.height * 1024 / 1920)), Image.LANCZOS)
    im.save(os.path.join(OUT, 'kit_road.png'), optimize=True)
    print('road', im.size)


AUTUMN = ['tree_autumn_maple', 'tree_autumn_oak', 'tree_autumn_birch', 'tree_autumn_pine',
          'tree_autumn_sapling', 'autumn_bush', 'autumn_leaves', 'autumn_mushrooms',
          'autumn_log', 'autumn_stump', 'autumn_pumpkins', 'autumn_basket',
          'autumn_fence', 'autumn_stones', 'autumn_grass', 'autumn_fern']
POND = ['pond_big', 'pond_small', 'tree_pond_willow', 'tree_pond_round',
        'pond_cattails', 'pond_lily_flower', 'pond_lilies', 'pond_jetty',
        'pond_bridge', 'pond_rock', 'pond_stones', 'pond_irises',
        'pond_daisies', 'pond_bush', 'pond_log', 'pond_grass']
SNOW = ['tree_snow_fir', 'tree_snow_fir_small', 'tree_snow_birch', 'snow_bush',
        'snow_snowman', 'snow_rock', 'snow_balls', 'snow_pond',
        'snow_stump', 'snow_sled', 'snow_fence', 'snow_cabin',
        'snow_holly', 'snow_firewood', 'snow_cones', 'snow_sign']
TWILIGHT = ['twilight_pool', 'twilight_fountain', 'tree_twilight_topiary', 'tree_twilight_glow',
            'twilight_lantern', 'twilight_paperlantern', 'twilight_hedge', 'twilight_roses',
            'twilight_bench', 'twilight_birdbath', 'twilight_moonflowers', 'twilight_statue',
            'twilight_stones', 'twilight_arch', 'twilight_lavender', 'twilight_wheelbarrow']
BEACH = ['beach_pool_big', 'beach_pool_small', 'tree_beach_palm', 'tree_beach_palm_short',
         'beach_umbrella', 'beach_sandcastle', 'beach_spiral', 'beach_scallop',
         'beach_pebbles', 'beach_rock', 'beach_grass', 'beach_driftwood',
         'beach_bucket', 'beach_ball', 'beach_starfish', 'beach_rowboat']
MUSHROOM = ['mushroom_red', 'mushroom_blue', 'mushroom_purple', 'mushroom_orange',
            'tree_mushroom_fairy', 'tree_mushroom_mossy', 'mushroom_log', 'mushroom_boulder',
            'mushroom_ring', 'mushroom_glowflower', 'mushroom_fern', 'mushroom_house',
            'mushroom_stump', 'mushroom_acorns', 'mushroom_lantern', 'mushroom_grass']
ORCHARD = ['tree_orchard_cherry', 'tree_orchard_apple', 'tree_orchard_white', 'orchard_strawberry',
           'orchard_blueberry', 'orchard_raspberry', 'orchard_crate', 'orchard_basket',
           'orchard_hive', 'orchard_pond', 'orchard_tulips', 'orchard_sunflowers',
           'orchard_wheelbarrow', 'orchard_windmill', 'orchard_fence', 'orchard_bush']
CANYON = ['canyon_mesa', 'canyon_boulder', 'canyon_balanced', 'canyon_saguaro',
          'canyon_cactus_round', 'canyon_pricklypear', 'canyon_sage', 'canyon_tumbleweed',
          'canyon_oasis', 'tree_canyon_palm', 'canyon_arch', 'canyon_pebbles',
          'canyon_minecart', 'canyon_barrel', 'canyon_flowers', 'canyon_cave']
CLOUD = ['cloud_tower', 'cloud_bush', 'cloud_mound', 'cloud_rainbow',
         'cloud_starflower', 'cloud_balloon', 'tree_cloud_candy', 'tree_cloud_lavender',
         'cloud_column', 'cloud_gate', 'cloud_pool', 'cloud_crystals',
         'cloud_kite', 'cloud_gifts', 'cloud_windmill', 'cloud_flowers']
THEME_PREFIXES = ('autumn_', 'pond_', 'snow_', 'twilight_', 'beach_', 'mushroom_', 'orchard_', 'canyon_', 'cloud_')
# Trees are cut at 1.25x: they are drawn large on the board.
BIG = {'tree_twilight_topiary', 'tree_twilight_glow', 'twilight_pool', 'twilight_fountain',
       'tree_beach_palm', 'tree_beach_palm_short', 'beach_pool_big', 'beach_pool_small',
       'tree_mushroom_fairy', 'tree_mushroom_mossy', 'mushroom_house',
       'tree_orchard_cherry', 'tree_orchard_apple', 'tree_orchard_white', 'orchard_pond', 'orchard_windmill',
       'canyon_mesa', 'canyon_arch', 'canyon_oasis', 'tree_canyon_palm', 'canyon_cave',
       'tree_cloud_candy', 'tree_cloud_lavender', 'cloud_pool', 'cloud_tower', 'cloud_windmill',
'tree_autumn_maple', 'tree_autumn_oak', 'tree_autumn_birch', 'tree_autumn_pine', 'tree_autumn_sapling',
       'tree_pond_willow', 'tree_pond_round', 'pond_big', 'pond_small',
       'tree_snow_fir', 'tree_snow_fir_small', 'tree_snow_birch', 'snow_pond', 'snow_cabin'}


def _dilate(mask, r):
    out = mask.copy()
    for _ in range(r):
        g = out.copy()
        g[1:, :] |= out[:-1, :]
        g[:-1, :] |= out[1:, :]
        g[:, 1:] |= out[:, :-1]
        g[:, :-1] |= out[:, 1:]
        out = g
    return out


def cut_cells(sheet, names, cols, tidy=False):
    """Cut a 4x4 sheet: every blob belongs to the cell its center is in; all blobs of one cell make one sprite."""
    im = Image.open(os.path.join(GEN, sheet)).convert('RGBA')
    arr = np.array(im)
    alpha = arr[:, :, 3]
    labels, n = blobs(alpha, merge=2)
    rows = len(names) // cols
    ch = alpha.shape[0] / rows
    cw = alpha.shape[1] / cols
    cells = {}
    for i in range(1, n + 1):
        ys, xs = np.where((labels == i) & (alpha > 40))
        if len(ys) < 60:
            continue
        keys = (ys // ch).astype(int) * 100 + (xs // cw).astype(int)
        counts = np.bincount(keys)
        main = int(counts.argmax())
        region = labels == i
        if counts[main] >= 0.65 * len(ys):
            cells.setdefault((main // 100, main % 100), np.zeros(alpha.shape, dtype=bool))
            cells[(main // 100, main % 100)] |= region
        else:
            # Two sprites joined by their sand or cloud base: each pixel goes to the sprite whose solid core is nearest.
            used = [int(k) for k in np.unique(keys) if counts[k] >= 0.15 * len(ys)]
            cores = {}
            for k in used:
                sel = (keys == k) & (alpha[ys, xs] > 200)
                cores[k] = np.stack([ys[sel][::6], xs[sel][::6]], axis=1).astype(np.float32)
            pts = np.stack([ys, xs], axis=1).astype(np.float32)
            best = np.full(len(ys), np.inf, dtype=np.float32)
            owner = np.zeros(len(ys), dtype=np.int64)
            for k in used:
                core = cores[k]
                if len(core) == 0:
                    continue
                for start in range(0, len(pts), 4000):
                    chunk = pts[start:start + 4000]
                    d = ((chunk[:, None, :] - core[None, :, :]) ** 2).sum(axis=2).min(axis=1)
                    better = d < best[start:start + 4000]
                    best[start:start + 4000][better] = d[better]
                    owner[start:start + 4000][better] = k
            for k in used:
                cell = np.zeros(alpha.shape, dtype=bool)
                cell[ys[owner == k], xs[owner == k]] = True
                # the soft rim (alpha below 40) rides along with the nearest sprite
                cell = cell | (region & ~(alpha > 40) & _dilate(cell, 6))
                cells.setdefault((k // 100, k % 100), np.zeros(alpha.shape, dtype=bool))
                cells[(k // 100, k % 100)] |= cell
    for idx, name in enumerate(names):
        key = (idx // cols, idx % cols)
        if key not in cells:
            raise SystemExit(f'{sheet}: nothing in cell {key} for {name}')
        mask = cells[key]
        if tidy:
            # Drop stray slivers of a neighbour's base: keep only pieces near the biggest one.
            lab, count = blobs(np.where(mask, alpha, 0).astype(np.uint8), merge=18)
            sizes = [int(((lab == j) & mask & (alpha > 40)).sum()) for j in range(1, count + 1)]
            if sizes:
                keep = [j + 1 for j, size in enumerate(sizes) if size >= 0.15 * max(sizes)]
                mask = mask & np.isin(lab, keep)
        piece = arr.copy()
        piece[~mask, 3] = 0
        piece[:, :, 3] = np.where(piece[:, :, 3] < 12, 0, piece[:, :, 3])
        img = Image.fromarray(piece)
        img = img.crop(img.getchannel('A').getbbox())
        scale = 1.25 if name in BIG else (0.9 if name.startswith(THEME_PREFIXES) else 1)
        if scale != 1:
            img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
        img.save(os.path.join(OUT, f'kit_{name}.png'), optimize=True)
        print(name, img.size)


def ground(src, name, shade=1.0):
    im = Image.open(os.path.join(GEN, src)).convert('RGB')
    im = seamless_both(im, 220)
    if shade != 1.0:
        # Snow is darkened a little (and a touch bluer) so the pale road and its white drifts stand out.
        a = np.array(im).astype(np.float32) * np.array([shade * 0.96, shade * 0.98, shade], dtype=np.float32)
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im.save(os.path.join(OUT, f'kit_{name}.png'), optimize=True)
    print(name, im.size)


def strip(src, name):
    im = Image.open(os.path.join(GEN, src)).convert('RGBA')
    box = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    im = im.crop((0, max(0, box[1] - 8), im.width, min(im.height, box[3] + 8)))
    im = seamless_h(im, 420)
    im = im.resize((1024, round(im.height * 1024 / 1920)), Image.LANCZOS)
    im.save(os.path.join(OUT, f'kit_{name}.png'), optimize=True)
    print(name, im.size)


def themes():
    cut_cells('autumn_props.png', AUTUMN, 4)
    cut_cells('pond_props.png', POND, 4)
    cut_cells('snow_props.png', SNOW, 4)
    ground('autumn_ground.png', 'autumn_ground')
    ground('snow_ground.png', 'snow_ground', 0.88)
    strip('autumn_road.png', 'autumn_road')
    strip('snow_road.png', 'snow_road')
    for sheet, names in (('twilight', TWILIGHT), ('beach', BEACH), ('mushroom', MUSHROOM),
                         ('orchard', ORCHARD), ('canyon', CANYON), ('cloud', CLOUD)):
        cut_cells(f'{sheet}_props.png', names, 4, tidy=True)
        ground(f'{sheet}_ground.png', f'{sheet}_ground')
        strip(f'{sheet}_road.png', f'{sheet}_road')


if __name__ == '__main__':
    import sys
    if 'themes' not in sys.argv[1:]:
        cut('props_a.png', PROPS, 4, PROP_SCALE)
        cut('trees_a.png', TREES, 3, TREE_SCALE)
        grass()
        road()
    themes()
