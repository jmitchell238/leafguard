"""Shrinks the packed atlas PNGs in public/assets to 8-bit palette PNGs with alpha.
Run after tools/pack-atlases.ps1. Needs Python 3 + Pillow.
Atlases bigger than the PWA precache limit (2 MB) are not cached offline, so keep each one under it."""
import os, sys
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
names = sys.argv[1:] or ['kit', 'gloops', 'scenery', 'friends', 'fx', 'kit_autumn', 'kit_pond', 'kit_snow',
                       'kit_twilight', 'kit_beach', 'kit_mushroom', 'kit_orchard', 'kit_canyon', 'kit_cloud']
for name in names:
    path = os.path.join(root, name + '.png')
    before = os.path.getsize(path)
    img = Image.open(path).convert('RGBA')
    pal = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    pal.save(path, optimize=True)
    print('%s %d -> %d bytes' % (name, before, os.path.getsize(path)))
