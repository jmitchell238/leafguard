"""Cuts the generated painted UI sheets in art/gen/ into the pictures the HUD loads.

  art/gen/ui_wood.png  -> board, plank, parchment, frame, disc_big, disc_small, tag   (public/assets/ui/hud/)
  art/gen/icons_a.png  -> 16 square icons                                          (public/assets/ui/icons/)
  art/gen/hand.png     -> hand_point.png, fingertip printed for HelpHand.ts

Pieces are found as connected blobs of opaque pixels (blobs close together, like a leaf
beside a board, are merged), trimmed, and scaled to the size the game shows them at.
Run: python tools/cut-hud-art.py
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'art', 'gen')
HUD = os.path.join(ROOT, 'public', 'assets', 'ui', 'hud')
ICONS = os.path.join(ROOT, 'public', 'assets', 'ui', 'icons')
os.makedirs(HUD, exist_ok=True)
os.makedirs(ICONS, exist_ok=True)


def blobs(im, merge=14, min_area=4000):
    """Bounding boxes (image pixels) of connected opaque blobs."""
    a = im.getchannel('A')
    scale = 4
    small = a.resize((im.width // scale, im.height // scale), Image.BOX).point(lambda v: 255 if v > 40 else 0)
    small = small.filter(ImageFilter.MaxFilter(2 * (merge // scale) + 1))
    m = np.asarray(small) > 0
    h, w = m.shape
    seen = np.zeros_like(m)
    out = []
    for y in range(h):
        for x in range(w):
            if not m[y, x] or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            ys, xs = [y], [x]
            while q:
                cy, cx = q.popleft()
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
                        ys.append(ny)
                        xs.append(nx)
            if len(ys) * scale * scale < min_area // 4:
                continue
            out.append((min(xs) * scale, min(ys) * scale, (max(xs) + 1) * scale, (max(ys) + 1) * scale))
    return out


def trim(im, box):
    pad = 12
    ox, oy = max(0, box[0] - pad), max(0, box[1] - pad)
    crop = im.crop((ox, oy, min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    # Keep only what lies inside this piece's box, so a neighbour's edge never sneaks in.
    mask = Image.new('L', crop.size, 0)
    mask.paste(255, (box[0] - ox, box[1] - oy, box[2] - ox, box[3] - oy))
    crop.putalpha(Image.composite(crop.getchannel('A'), Image.new('L', crop.size, 0), mask))
    return crop.crop(crop.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def scaled(im, factor):
    return im.resize((max(1, round(im.width * factor)), max(1, round(im.height * factor))), Image.LANCZOS)


def save(im, folder, name):
    path = os.path.join(folder, name)
    im.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE).save(path, optimize=True)
    print(name, im.size, os.path.getsize(path) // 1024, 'KB')


def wood():
    im = Image.open(os.path.join(GEN, 'ui_wood.png')).convert('RGBA')
    found = blobs(im)
    assert len(found) == 7, found
    rows = sorted(found, key=lambda b: (b[1] + b[3]) / 2)
    top = sorted(rows[:2], key=lambda b: b[0])
    mid = sorted(rows[2:4], key=lambda b: b[0])
    bot = sorted(rows[4:], key=lambda b: b[0])
    # Scales put rims and leaves at the size they are shown, so slices are 1:1 on screen.
    plan = [
        ('board', top[0], 0.62),
        ('plank', top[1], 0.62),
        ('parchment', mid[0], 0.5),
        ('frame', mid[1], 0.46),
        ('disc_big', bot[0], 0.9),
        ('disc_small', bot[1], 0.9),
    ]
    for name, box, factor in plan:
        piece = scaled(trim(im, box), factor)
        save(piece, HUD, f'{name}.png')
        print('   ', name, 'margins l,t,r,b', measure(piece))


def measure(piece):
    """Margins (l, t, r, b) of the plain body (leaves left out), and of the parchment opening if there is one."""
    p = np.asarray(piece).astype(int)
    r, g, b, a = p[..., 0], p[..., 1], p[..., 2], p[..., 3]
    leaf = (g > r + 8) & (g > b + 20)
    body = (a > 128) & ~leaf
    cols, rows = body.sum(0), body.sum(1)
    xs = np.where(cols > 0.5 * cols.max())[0]
    ys = np.where(rows > 0.5 * rows.max())[0]
    h, w = a.shape
    out = (int(xs.min()), int(ys.min()), int(w - xs.max() - 1), int(h - ys.max() - 1))
    cream = (r > 215) & (g > 200) & (b > 150) & (a > 200)
    cc, cr = cream.sum(0), cream.sum(1)
    if cc.max() == 0:
        return out, None
    x2 = np.where(cc > 0.5 * cc.max())[0]
    y2 = np.where(cr > 0.5 * cr.max())[0]
    return out, (int(x2.min()), int(y2.min()), int(w - x2.max() - 1), int(h - y2.max() - 1))


ICON_NAMES = [
    'play', 'fastForward', 'pause', 'home',
    'gear', 'restart', 'check', 'cross',
    'lock', 'magnifier', 'target', 'arrowRight',
    'arrowLeft', 'basket', 'heart', 'acorn',
]


def icons():
    im = Image.open(os.path.join(GEN, 'icons_a.png')).convert('RGBA')
    found = blobs(im, merge=10, min_area=2000)
    assert len(found) == 16, len(found)
    rows = sorted(found, key=lambda b: (b[1] + b[3]) / 2)
    ordered = []
    for r in range(4):
        ordered += sorted(rows[r * 4:(r + 1) * 4], key=lambda b: b[0])
    for name, box in zip(ICON_NAMES, ordered):
        icon = trim(im, box)
        side = max(icon.size)
        square = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        square.alpha_composite(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
        save(square.resize((128, 128), Image.LANCZOS), ICONS, f'icon_{name}.png')


def hand():
    im = Image.open(os.path.join(GEN, 'hand.png')).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    a = np.asarray(im.getchannel('A'))
    tip_x = np.where((a > 128).any(axis=0))[0].max()
    tip_y = int(np.where(a[:, tip_x - 3] > 128)[0].mean())
    out = scaled(im, 420 / im.width)
    save(out, ICONS, 'hand_point.png')
    print('fingertip fraction', round(tip_x / im.width, 4), round(tip_y / im.height, 4), 'size', out.size)


if __name__ == '__main__':
    wood()
    icons()
    hand()
