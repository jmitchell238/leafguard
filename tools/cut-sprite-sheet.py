"""Cuts the generated squirrel action sheets in art/gen/ into ONE atlas: public/assets/anim/squirrel.png + .json,
plus public/assets/anim/squirrel_anchors.json (where the acorn leaves the paw).

Sources (each is a row of 4 frames on white, same character facing right; the first also has a second row):
  squirrel_sheet.png        4 x 2  row 1 = idle, row 2 = throw_side
  squirrel_throw_up.png     4 x 1  throw_up
  squirrel_throw_down.png   4 x 1  throw_down
  squirrel_special.png      4 x 1  special (triple toss)
Steps:
  1. flatten onto white and key the white out (flood fill from the border, feathered edge);
  2. find the pieces and give each to the grid cell its centre falls in (a flying acorn may sit near a cell edge);
  3. match each action sheet to the idle sheet: the fur colour is nudged to the idle fur colour, and the
     character is scaled so its body size (square root of the main piece's area, median over the frames)
     matches the idle frames;
  4. re-pad EVERY frame of EVERY action onto ONE canvas, all feet on the same baseline and the feet centre (the
     horizontal centre of mass of the lowest part of the body) on the canvas centre, so switching actions never jumps;
  5. write the packed atlas (Phaser JSON hash; meta.origin is the feet point as a 0..1 origin) and the launch points.
Run: python tools/cut-sprite-sheet.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _cutlib import components, key_white, load_flat  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'art', 'gen')
OUT = os.path.join(ROOT, 'public', 'assets', 'anim')
COLS = 4
# (file, rows, [action per row]) in atlas order. The first entry is the reference for size and colour.
SHEETS = [
    ('squirrel_sheet.png', 2, ['idle', 'throw_side']),
    ('squirrel_throw_up.png', 1, ['throw_up']),
    ('squirrel_throw_down.png', 1, ['throw_down']),
    ('squirrel_special.png', 1, ['special']),
]
# Direction a throw goes (unit-ish vector, y down): the paw is the point of the body furthest that way.
THROW_DIR = {
    'idle': (1.0, 0.0),
    'throw_side': (1.0, 0.0),
    'throw_up': (0.6, -0.8),
    'throw_down': (0.75, 0.66),
    'special': (1.0, 0.0),
}
# The frame in each action where the acorn(s) leave the paw (0 based). Idle has none.
RELEASE = {'throw_side': 2, 'throw_up': 2, 'throw_down': 2, 'special': 2}
SCALE = 0.62
MARGIN = 14
FEET_BAND = 0.15
ATLAS_COLS = 5
# A piece within this many source pixels of the body counts as attached (held acorn); anything further is dropped.
ATTACH_PX = 9


def feet_centre(alpha, bbox):
    """Horizontal centre of mass of the lowest FEET_BAND of the main piece (its feet)."""
    x0, y0, x1, y1 = bbox
    top = int(y1 - max(8, (y1 - y0) * FEET_BAND))
    band = alpha[top:y1, x0:x1].astype(float)
    cols = band.sum(axis=0)
    return x0 + float((cols * np.arange(len(cols))).sum() / cols.sum())


def fur_colour(arr):
    """Median colour of the saturated mid-tone pixels (the fur), as float RGB."""
    px = arr[arr[..., 3] > 250][:, :3].astype(float)
    sat = px.max(axis=1) - px.min(axis=1)
    fur = px[(sat > 60) & (px[:, 0] > 100) & (px[:, 0] < 235)]
    return np.median(fur, axis=0)


def read_sheet(path, rows):
    """Key the sheet and return (rgba array, [ (cell index -> pieces) ]), the label image and the cells."""
    rgba = key_white(load_flat(path))
    arr = np.asarray(rgba).copy()
    h, w = arr.shape[:2]
    labels, found = components(arr[..., 3], min_area=150)
    cells = {}
    for c in found:
        col = min(COLS - 1, int(c[3][0] / (w / COLS)))
        row = min(rows - 1, int(c[3][1] / (h / rows)))
        cells.setdefault(row * COLS + col, []).append(c)
    return arr, labels, cells


def cut_frames(arr, labels, cells, count):
    """For each cell: (RGBA crop, feet x, baseline y, sqrt area of the main piece), all in the crop's own pixels."""
    frames = []
    for idx in range(count):
        comps = cells[idx]
        main_c = max(comps, key=lambda c: c[1])
        # Keep only the squirrel and anything touching it (a held acorn). Flying acorns, motion streaks and
        # sparkles painted into the art are dropped: the game draws its own projectiles.
        near = Image.fromarray(((labels == main_c[0]) * 255).astype('uint8'), 'L').filter(ImageFilter.MaxFilter(2 * ATTACH_PX + 1))
        near = np.asarray(near) > 0
        comps = [c for c in comps if c is main_c or near[labels == c[0]].any()]
        keep = np.isin(labels, [c[0] for c in comps])
        alpha = np.where(keep, arr[..., 3], 0).astype('uint8')
        x0 = min(c[2][0] for c in comps)
        y0 = min(c[2][1] for c in comps)
        x1 = max(c[2][2] for c in comps)
        y1 = max(c[2][3] for c in comps)
        fx = feet_centre(alpha, main_c[2])
        base = main_c[2][3]  # baseline = bottom of the main piece (a flying acorn does not count)
        piece = arr.copy()
        piece[..., 3] = alpha
        crop = Image.fromarray(piece, 'RGBA').crop((x0, y0, x1, y1))
        frames.append((crop, fx - x0, base - y0, float(np.sqrt(main_c[1])), main_c[2], (x0, y0)))
    return frames


def paw_point(im, main_box, origin, direction):
    """The point of the main body furthest along `direction`, found on the eroded shape so whiskers do not count.
    Returns (x, y) in the crop's pixels."""
    mx0, my0, mx1, my1 = main_box
    ox, oy = origin
    a = im.getchannel('A').crop((mx0 - ox, my0 - oy, mx1 - ox, my1 - oy))
    a = a.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(7))
    m = np.asarray(a) > 0
    m[int(m.shape[0] * 0.7):, :] = False  # the paw is never down at the feet
    ys, xs = np.nonzero(m)
    score = xs * direction[0] + ys * direction[1]
    i = int(np.argmax(score))
    return float(xs[i] + mx0 - ox), float(ys[i] + my0 - oy)


def main():
    names, frames, colours = [], [], []
    ref_size = ref_fur = None
    for file, rows, actions in SHEETS:
        arr, labels, cells = read_sheet(os.path.join(GEN, file), rows)
        fur = fur_colour(arr)
        if ref_fur is None:
            ref_fur = fur
        gain = np.clip(ref_fur / fur, 0.85, 1.2)
        arr[..., :3] = np.clip(arr[..., :3].astype(float) * gain, 0, 255).astype('uint8')
        cut = cut_frames(arr, labels, cells, COLS * rows)
        size = float(np.median([f[3] for f in cut]))
        if ref_size is None:
            ref_size = size
        scale = ref_size / size
        print(f'{file}: fur {fur.round()} gain {gain.round(3)} size scale {scale:.3f}')
        for r, action in enumerate(actions):
            for n in range(COLS):
                crop, fx, base, _, box, (x0, y0) = cut[r * COLS + n]
                names.append((action, n))
                paw = paw_point(crop, box, (x0, y0), THROW_DIR[action])
                frames.append((crop, fx, base, scale, paw))
    # Common canvas over every frame of every action, in final (scaled) pixels.
    left = max(fx * s for _, fx, _, s, _ in frames) * SCALE
    right = max((im.width - fx) * s for im, fx, _, s, _ in frames) * SCALE
    up = max(b * s for _, _, b, s, _ in frames) * SCALE
    down = max((im.height - b) * s for im, _, b, s, _ in frames) * SCALE
    cw = int(round(2 * max(left, right) + 2 * MARGIN))
    ch = int(round(up + max(down, 0) + 2 * MARGIN))
    base_y = int(round(up + MARGIN))
    rows_n = -(-len(frames) // ATLAS_COLS)
    sheet = Image.new('RGBA', (cw * ATLAS_COLS, ch * rows_n), (0, 0, 0, 0))
    atlas = {}
    anchors = {}
    for idx, ((im, fx, base, s, paw), (action, n)) in enumerate(zip(frames, names)):
        k = s * SCALE
        im2 = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        px, py = round(cw / 2 - fx * k), round(base_y - base * k)
        cell.paste(im2, (px, py), im2)
        gx, gy = (idx % ATLAS_COLS) * cw, (idx // ATLAS_COLS) * ch
        sheet.paste(cell, (gx, gy))
        name = f'{action}_{n}'
        atlas[name] = {
            'frame': {'x': gx, 'y': gy, 'w': cw, 'h': ch},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': cw, 'h': ch},
            'sourceSize': {'w': cw, 'h': ch},
        }
        # Launch point relative to the feet (x right, y down; negative y is above the ground), in atlas pixels.
        lx = px + paw[0] * k - cw / 2
        ly = py + paw[1] * k - base_y
        a = anchors.setdefault(action, {'frames': 0, 'release': RELEASE.get(action), 'launch': []})
        a['frames'] += 1
        a['launch'].append({'x': round(lx, 1), 'y': round(ly, 1)})
    os.makedirs(OUT, exist_ok=True)
    png = os.path.join(OUT, 'squirrel.png')
    sheet.save(png, optimize=True)
    meta = {
        'app': 'leafguard',
        'image': 'squirrel.png',
        'format': 'RGBA8888',
        'size': {'w': sheet.width, 'h': sheet.height},
        'scale': '1',
        'origin': {'x': 0.5, 'y': round(base_y / ch, 4)},
    }
    with open(os.path.join(OUT, 'squirrel.json'), 'w') as f:
        json.dump({'frames': atlas, 'meta': meta}, f, indent=2)
    with open(os.path.join(OUT, 'squirrel_anchors.json'), 'w') as f:
        json.dump({'cell': {'w': cw, 'h': ch}, 'actions': anchors}, f, indent=2)
    print('cell', cw, 'x', ch, 'baseline y', base_y, 'atlas', sheet.size, os.path.getsize(png) // 1024, 'KB')


main()
