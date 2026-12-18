"""Cuts the generated parts layout art/gen/squirrel_parts.png into public/assets/anim/squirrel_parts/*.png.

The layout holds, left to right: body, head, tail, front arm, back arm, acorn. White that touches the
border is keyed out, tiny loose bits (whiskers, fur wisps) join the nearest big piece, and every piece is
trimmed and scaled by the same factor so the parts keep their relative sizes.
Run: python tools/cut-squirrel-parts.py
"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _cutlib import components, key_white, load_flat  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'gen', 'squirrel_parts.png')
OUT = os.path.join(ROOT, 'public', 'assets', 'anim', 'squirrel_parts')
NAMES = ['body', 'head', 'tail', 'arm_front', 'arm_back', 'acorn']
SCALE = 0.7
BIG = 3000
# The generated tail curls to the right; the squirrel's tail sits behind him on the left, so it is mirrored.
MIRROR = {'tail'}


def main():
    rgba = key_white(load_flat(SRC))
    arr = np.asarray(rgba)
    labels, found = components(arr[..., 3], min_area=1)
    big = sorted([c for c in found if c[1] >= BIG], key=lambda c: c[2][0])
    if len(big) != len(NAMES):
        raise SystemExit(f'expected {len(NAMES)} pieces, found {len(big)}')
    groups = {c[0]: [c[0]] for c in big}
    for c in found:
        if c[1] >= BIG:
            continue
        cx, cy = c[3]
        best = min(big, key=lambda b: np.hypot(cx - (b[2][0] + b[2][2]) / 2, cy - (b[2][1] + b[2][3]) / 2))
        groups[best[0]].append(c[0])
    os.makedirs(OUT, exist_ok=True)
    for name, b in zip(NAMES, big):
        keep = np.isin(labels, groups[b[0]])
        piece = arr.copy()
        piece[..., 3] = np.where(keep, piece[..., 3], 0)
        im = Image.fromarray(piece, 'RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        if name in MIRROR:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        im = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
        path = os.path.join(OUT, f'{name}.png')
        im.save(path, optimize=True)
        print(name, im.size, os.path.getsize(path) // 1024, 'KB')


main()
