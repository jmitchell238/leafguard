"""Cuts the generated power-up pictures in art/gen/powerup_*.png into public/assets/ui/powerups/*.png.

Same pipeline as tools/cut-btn-art.py: white that touches the border is keyed out (flood fill),
the edge is feathered, the picture is trimmed and fitted into a transparent square.
Run: python tools/cut-powerup-art.py
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'art', 'gen')
OUT = os.path.join(ROOT, 'public', 'assets', 'ui', 'powerups')
NAMES = ['backpack', 'snail_shell', 'golden_acorn', 'seed_rain', 'heart_berry', 'leaf_storm', 'gift']
SIZE = 230


def cut(name):
    im = Image.open(os.path.join(GEN, f'powerup_{name}.png')).convert('RGB')
    a = np.asarray(im).astype(int)
    near_white = a.min(axis=2) > 225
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
    scale = (SIZE - 6) / max(out.size)
    out = out.resize((max(1, round(out.width * scale)), max(1, round(out.height * scale))), Image.LANCZOS)
    square = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    square.paste(out, ((SIZE - out.width) // 2, (SIZE - out.height) // 2), out)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{name}.png')
    square.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE).save(path, optimize=True)
    print(name, square.size, os.path.getsize(path) // 1024, 'KB')


for n in NAMES:
    cut(n)
