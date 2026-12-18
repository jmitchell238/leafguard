"""Cuts the generated round wood-disc buttons in art/gen/btn_*.png into public/assets/ui/btn_*.png.

The raw pictures have a plain white background. White that touches the border is keyed out
(flood fill), the edge is feathered, the disc is trimmed and scaled to the size the game loads.
Run: python tools/cut-btn-art.py
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'art', 'gen')
UI = os.path.join(ROOT, 'public', 'assets', 'ui')
SIZES = {'settings': (230, 234), 'back': (229, 234), 'home': (228, 234)}


def cut(name, size):
    im = Image.open(os.path.join(GEN, f'btn_{name}.png')).convert('RGB')
    a = np.asarray(im).astype(int)
    near_white = (a.min(axis=2) > 225)
    h, w = near_white.shape
    bg = np.zeros_like(near_white)
    q = deque()
    for x in range(w):
        q.extend([(0, x), (h - 1, x)])
    for y in range(h):
        q.extend([(y, 0), (y, w - 1)])
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and near_white[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.extend([(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)])
    alpha = Image.fromarray(np.where(bg, 0, 255).astype('uint8'), 'L')
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA')
    out.putalpha(alpha)
    out = out.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
    out = out.resize(size, Image.LANCZOS)
    path = os.path.join(UI, f'btn_{name}.png')
    out.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE).save(path, optimize=True)
    print(name, out.size, os.path.getsize(path) // 1024, 'KB')


for n, s in SIZES.items():
    cut(n, s)
