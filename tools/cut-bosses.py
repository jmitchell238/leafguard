"""Cut art/gen/bosses.png (2x2: Big Berry, Pumpkin Pudding, Grape Gulper, King Jelly) into art/paint/boss_<id>.png.

Every piece in a quadrant is kept (Big Berry's tiny raspberries stay with it), the picture is trimmed, and its
longest side is set to BOSS_PX. Then run tools/pack-atlases.ps1 gloops (frames boss/<id>) and tools/optimize-atlases.py gloops.
Run: python tools/cut-bosses.py
"""
import os

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GEN = os.path.join(ROOT, 'art', 'gen', 'bosses.png')
OUT = os.path.join(ROOT, 'art', 'paint')
KINDS = ['big_berry', 'pumpkin_pudding', 'grape_gulper', 'king_jelly']
BOSS_PX = 320


def main():
    im = Image.open(GEN).convert('RGBA')
    half = im.width // 2
    for idx, kind in enumerate(KINDS):
        y, x = divmod(idx, 2)
        piece = np.array(im.crop((x * half, y * half, (x + 1) * half, (y + 1) * half)))
        piece[:, :, 3] = np.where(piece[:, :, 3] < 12, 0, piece[:, :, 3])
        img = Image.fromarray(piece)
        img = img.crop(img.getchannel('A').getbbox())
        scale = BOSS_PX / max(img.size)
        img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
        name = f'boss_{kind}.png'
        img.save(os.path.join(OUT, name), optimize=True)
        print(name, img.size)


if __name__ == '__main__':
    main()
