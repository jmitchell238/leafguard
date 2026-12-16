"""Cut the generated gloop sheets in art/gen/ into art/paint/gloop_<id>_<n>.png (4 looks per kind).

gloops_a.png rows: berry, blueberry, lime, lemon. gloops_b.png rows: bubblegum, shadow, clay, jelly_blimp.
Each sprite is resized so sqrt(opaque area) is the same for all 4 looks of a kind (the "body" size,
see GLOOP_BODY_PX in src/render/art.ts), and padded so its body center is the image center.
Then run tools/pack-atlases.ps1. Run: python tools/cut-gloops.py
"""
import importlib.util
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('kitcut', os.path.join(HERE, 'cut-gen-kit.py'))
kitcut = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kitcut)

SHEETS = {'gloops_a.png': ['berry', 'blueberry', 'lime', 'lemon'],
          'gloops_b.png': ['bubblegum', 'shadow', 'clay', 'jelly_blimp']}
BODY_PX = {'jelly_blimp': 240}
DEFAULT_BODY = 150


def main():
    for sheet, kinds in SHEETS.items():
        im = Image.open(os.path.join(kitcut.GEN, sheet)).convert('RGBA')
        arr = np.array(im)
        alpha = arr[:, :, 3]
        labels, n = kitcut.blobs(alpha, merge=6)
        cell = alpha.shape[0] / 4
        cells = np.zeros(alpha.shape, dtype=np.int32)
        for i in range(1, n + 1):
            ys, xs = np.where((labels == i) & (alpha > 40))
            if len(ys) < 60:
                continue
            cells[labels == i] = int(ys.mean() // cell) * 4 + int(xs.mean() // cell) + 1
        comps = [(c + 1, 0, 0) for c in range(16)]
        labels = cells
        for idx, (i, _, _) in enumerate(comps):
            kind = kinds[idx // 4]
            piece = arr.copy()
            piece[labels != i, 3] = 0
            piece[:, :, 3] = np.where(piece[:, :, 3] < 12, 0, piece[:, :, 3])
            img = Image.fromarray(piece)
            img = img.crop(img.getchannel('A').getbbox())
            a = np.array(img.getchannel('A')).astype(np.float32) / 255
            area = float(a.sum())
            target = BODY_PX.get(kind, DEFAULT_BODY)
            s = target / (area ** 0.5)
            img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
            a = np.array(img.getchannel('A')).astype(np.float32) / 255
            ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
            cx = (a * xs).sum() / a.sum()
            cy = (a * ys).sum() / a.sum()
            half_w = int(max(cx, img.width - cx)) + 2
            half_h = int(max(cy, img.height - cy)) + 2
            canvas = Image.new('RGBA', (half_w * 2, half_h * 2), (0, 0, 0, 0))
            canvas.alpha_composite(img, (int(round(half_w - cx)), int(round(half_h - cy))))
            name = f'gloop_{kind}_{idx % 4}.png'
            canvas.save(os.path.join(kitcut.OUT, name), optimize=True)
            print(name, canvas.size)


if __name__ == '__main__':
    main()
