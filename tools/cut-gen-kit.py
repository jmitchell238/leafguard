"""Cut the generated map kit in art/gen/ into trimmed sprites in art/paint/kit_*.png.

props_a.png  (4x4 props on transparent), trees_a.png (3x3 trees), grass.png (lawn), road_strip.png (footpath).
Sprites are found by connected alpha blobs (nearby bits are merged), then named by grid order.
Grass and road are made seamless. Then run tools/pack-atlases.ps1 (frames kit/<name>).
Run: python tools/cut-gen-kit.py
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


if __name__ == '__main__':
    cut('props_a.png', PROPS, 4, PROP_SCALE)
    cut('trees_a.png', TREES, 3, TREE_SCALE)
    grass()
    road()
