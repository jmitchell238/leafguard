"""Cut art/gen/bosses.png (2x2: Big Berry, Pumpkin Pudding, Grape Gulper, King Jelly) and
art/gen/bosses_b.png (3x2: Shell Shock, Spore Splat, Petal Puff, Rocky Roll, Storm Squish, and a small star jelly that is not used)
into art/paint/boss_<id>.png.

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
GEN_B = os.path.join(ROOT, 'art', 'gen', 'bosses_b.png')
KINDS_B = ['shell_shock', 'spore_splat', 'petal_puff', 'rocky_roll', 'storm_squish']
BOSS_PX = 320


def save(piece, kind):
    piece[:, :, 3] = np.where(piece[:, :, 3] < 12, 0, piece[:, :, 3])
    img = Image.fromarray(piece)
    img = img.crop(img.getchannel('A').getbbox())
    scale = BOSS_PX / max(img.size)
    img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
    name = f'boss_{kind}.png'
    img.save(os.path.join(OUT, name), optimize=True)
    print(name, img.size)


def cut_b():
    """The b sheet is 3 columns by 2 rows. Bosses reach past their cell, so find each by its solid body, then keep every piece near it."""
    arr = np.array(Image.open(GEN_B).convert('RGBA'))
    solid = arr[:, :, 3] > 200
    h, w = solid.shape
    # One body per cell: the centre of the solid pixels in each cell (the star jelly is the sixth and is skipped).
    centres = []
    for idx in range(6):
        row, col = divmod(idx, 3)
        ys, xs = np.where(solid[row * h // 2:(row + 1) * h // 2, col * w // 3:(col + 1) * w // 3])
        centres.append((ys.mean() + row * h // 2, xs.mean() + col * w // 3))
    yy, xx = np.indices(solid.shape)
    sy, sx = np.where(solid)
    # Every solid pixel goes to the nearest body centre (centres settle after a few rounds), so a hat or a rainbow stays with its jelly.
    for _ in range(8):
        dist = np.stack([(sy - cy) ** 2 + (sx - cx) ** 2 for cy, cx in centres])
        who = dist.argmin(axis=0)
        centres = [(sy[who == k].mean(), sx[who == k].mean()) for k in range(6)]
    dist = np.stack([(yy - cy) ** 2 + (xx - cx) ** 2 for cy, cx in centres])
    owner = dist.argmin(axis=0)
    visible = arr[:, :, 3] >= 12
    for idx, kind in enumerate(KINDS_B):
        body = solid & (owner == idx)
        # The soft glow only rides along within a few pixels of the body, so no glow of a neighbour or a hard cell edge shows.
        near = body.copy()
        for _ in range(8):
            g = near.copy()
            g[1:, :] |= near[:-1, :]
            g[:-1, :] |= near[1:, :]
            g[:, 1:] |= near[:, :-1]
            g[:, :-1] |= near[:, 1:]
            near = g
        piece = arr.copy()
        piece[~(visible & (owner == idx) & near), 3] = 0
        save(piece, kind)


def main():
    im = Image.open(GEN).convert('RGBA')
    half = im.width // 2
    for idx, kind in enumerate(KINDS):
        y, x = divmod(idx, 2)
        piece = np.array(im.crop((x * half, y * half, (x + 1) * half, (y + 1) * half)))
        save(piece, kind)
    cut_b()


if __name__ == '__main__':
    main()
