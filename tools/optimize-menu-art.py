"""Shrinks the menu sign PNGs in public/assets/ui to 8-bit palette PNGs with alpha.
Run after prep-menu-art.ps1 (it calls this). Needs Python 3 + Pillow."""
import glob, os, sys
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'ui')
for path in sorted(glob.glob(os.path.join(root, '*.png'))):
    before = os.path.getsize(path)
    img = Image.open(path).convert('RGBA')
    pal = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    pal.save(path, optimize=True)
    print('%s %d -> %d bytes' % (os.path.basename(path), before, os.path.getsize(path)))
