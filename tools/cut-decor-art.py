"""Cuts art/gen/decor_sheet.png (4x3 grid of treehouse decorations on white) into public/assets/decor/<id>.png.

Same keying as tools/cut-powerup-art.py: border-connected white is keyed out, edge feathered,
each cell trimmed and fitted into a transparent 256 square. Run: python tools/cut-decor-art.py
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET = os.path.join(ROOT, 'art', 'gen', 'decor_sheet.png')
OUT = os.path.join(ROOT, 'public', 'assets', 'decor')
GRID = [
    ['pumpkin', 'flag', 'flower_pots', 'lantern'],
    ['bird_house', 'wind_chime', 'string_lights', 'rope_swing'],
    ['telescope', 'hammock', 'pet_bird', 'slide'],
]
SIZE = 256
MAXA = 255


def key(im):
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
    return alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))


def main():
    src = Image.open(SHEET)
    # The image tool may hand back the sheet already cut out (RGBA); then its own alpha is the mask.
    has_alpha = src.mode == 'RGBA' and src.getchannel('A').getextrema()[0] == 0
    sheet = src.convert('RGBA') if has_alpha else src.convert('RGB')
    global MAXA
    MAXA = src.getchannel('A').getextrema()[1] if has_alpha else 255
    cw, ch = sheet.width // 4, sheet.height // 3
    os.makedirs(OUT, exist_ok=True)
    for r, row in enumerate(GRID):
        for c, name in enumerate(row):
            cell = sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            if has_alpha:
                out = cell
                alpha = cell.getchannel('A').point(lambda v: min(255, v * 255 // max(1, MAXA)))
                out.putalpha(alpha)
            else:
                alpha = key(cell)
                out = cell.convert('RGBA')
                out.putalpha(alpha)
            out = out.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
            scale = (SIZE - 6) / max(out.size)
            out = out.resize((max(1, round(out.width * scale)), max(1, round(out.height * scale))), Image.LANCZOS)
            square = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
            square.paste(out, ((SIZE - out.width) // 2, (SIZE - out.height) // 2), out)
            path = os.path.join(OUT, f'{name}.png')
            square.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE).save(path, optimize=True)
            print(name, os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    main()
