"""Cuts the generated sprite sheet art/gen/squirrel_sheet.png into public/assets/anim/squirrel_sheet.png + .json.

The generation is a 4 x 2 grid (row 1: idle, row 2: throw) on white. Steps:
  1. flatten onto white and key the white out (flood fill from the border, feathered edge);
  2. find the pieces and give each to the grid cell its centre falls in (a flying acorn may sit near a cell edge);
  3. trim each frame, then re-pad every frame onto ONE canvas size, so that all feet stand on the same baseline
     and the feet centre (the horizontal centre of mass of the lowest part of the body) is the canvas centre.
     The frames then do not jitter when they play one after another.
  4. write the packed sheet and a Phaser JSON-hash atlas. meta.origin is the feet point as a 0..1 origin.
Run: python tools/cut-sprite-sheet.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _cutlib import components, key_white, load_flat  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'gen', 'squirrel_sheet.png')
OUT = os.path.join(ROOT, 'public', 'assets', 'anim')
COLS, ROWS = 4, 2
NAMES = [f'idle_{n}' for n in range(4)] + [f'throw_{n}' for n in range(4)]
SCALE = 0.8
MARGIN = 14
FEET_BAND = 0.15


def feet_centre(alpha, bbox):
    """Horizontal centre of mass of the lowest FEET_BAND of the main piece (its feet)."""
    x0, y0, x1, y1 = bbox
    top = int(y1 - max(8, (y1 - y0) * FEET_BAND))
    band = alpha[top:y1, x0:x1].astype(float)
    cols = band.sum(axis=0)
    return x0 + float((cols * np.arange(len(cols))).sum() / cols.sum())


def main():
    rgba = key_white(load_flat(SRC))
    arr = np.asarray(rgba)
    h, w = arr.shape[:2]
    labels, found = components(arr[..., 3], min_area=150)
    cells = {}
    for c in found:
        col = min(COLS - 1, int(c[3][0] / (w / COLS)))
        row = min(ROWS - 1, int(c[3][1] / (h / ROWS)))
        cells.setdefault(row * COLS + col, []).append(c)
    frames = []
    for idx in range(COLS * ROWS):
        comps = cells[idx]
        main_c = max(comps, key=lambda c: c[1])
        keep = np.isin(labels, [c[0] for c in comps])
        alpha = np.where(keep, arr[..., 3], 0).astype('uint8')
        x0 = min(c[2][0] for c in comps)
        y0 = min(c[2][1] for c in comps)
        x1 = max(c[2][2] for c in comps)
        y1 = max(c[2][3] for c in comps)
        fx = feet_centre(alpha, main_c[2])
        base = main_c[2][3]  # baseline = bottom of the main piece (the flying acorn does not count)
        piece = arr.copy()
        piece[..., 3] = alpha
        frames.append((Image.fromarray(piece, 'RGBA').crop((x0, y0, x1, y1)), fx - x0, base - y0))
    # Common canvas: the widest reach left/right of the feet centre, the highest reach above, a margin below.
    left = max(fx for _, fx, _ in frames)
    right = max(im.width - fx for im, fx, _ in frames)
    up = max(b for _, _, b in frames)
    down = max(im.height - b for im, _, b in frames)
    half = max(left, right)
    cw = round((2 * half + 2 * MARGIN) * SCALE)
    ch = round((up + max(down, 0) + 2 * MARGIN) * SCALE)
    base_y = round((up + MARGIN) * SCALE)
    sheet = Image.new('RGBA', (cw * COLS, ch * ROWS), (0, 0, 0, 0))
    atlas = {}
    for idx, (im, fx, base) in enumerate(frames):
        im = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
        cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        cell.paste(im, (round(cw / 2 - fx * SCALE), round(base_y - base * SCALE)), im)
        gx, gy = (idx % COLS) * cw, (idx // COLS) * ch
        sheet.paste(cell, (gx, gy))
        atlas[NAMES[idx]] = {
            'frame': {'x': gx, 'y': gy, 'w': cw, 'h': ch},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': cw, 'h': ch},
            'sourceSize': {'w': cw, 'h': ch},
        }
    os.makedirs(OUT, exist_ok=True)
    png = os.path.join(OUT, 'squirrel_sheet.png')
    sheet.save(png, optimize=True)
    meta = {
        'app': 'leafguard',
        'image': 'squirrel_sheet.png',
        'format': 'RGBA8888',
        'size': {'w': sheet.width, 'h': sheet.height},
        'scale': '1',
        'origin': {'x': 0.5, 'y': round(base_y / ch, 4)},
    }
    with open(os.path.join(OUT, 'squirrel_sheet.json'), 'w') as f:
        json.dump({'frames': atlas, 'meta': meta}, f, indent=2)
    print('cell', cw, 'x', ch, 'baseline y', base_y, 'sheet', sheet.size, os.path.getsize(png) // 1024, 'KB')


main()
