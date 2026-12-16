"""Derive extra scenery kit pieces from the painted art in art/paint/.

Writes art/paint/bush.png, pebble_a.png, pebble_b.png, patch.png.
Then run tools/pack-atlases.ps1 to put them in public/assets/scenery.png.
Run: python tools/make-kit.py
"""
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

PAINT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'paint')


def load(name):
    return Image.open(os.path.join(PAINT, name)).convert('RGBA')


def save(img, name):
    img.save(os.path.join(PAINT, name), optimize=True)
    print(name, img.size)


def ellipse_mask(size, box, feather):
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse(box, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(feather))


def bush():
    """The tree's crown without its trunk."""
    tree = load('tree.png')
    px = tree.load()
    w, h = tree.size
    for y in range(200, h):
        for x in range(150, 360):
            r, g, b, a = px[x, y]
            if a and r > g - 8:  # brown bark, not green leaves
                px[x, y] = (r, g, b, 0)
    # Soft lower edge: fade out everything under the crown.
    alpha = tree.getchannel('A')
    fade = Image.new('L', tree.size, 255)
    d = ImageDraw.Draw(fade)
    for y in range(250, 360):
        d.line([(0, y), (w, y)], fill=int(255 * max(0.0, 1 - (y - 250) / 100)))
    alpha = ImageChops.multiply(alpha, fade)
    tree.putalpha(alpha)
    box = tree.getbbox()
    save(tree.crop(box), 'bush.png')


def pebbles():
    rock = load('rock.png')
    for name, box, ell in (
        ('pebble_a.png', (70, 235, 270, 385), (80, 242, 262, 372)),
        ('pebble_b.png', (245, 255, 440, 405), (252, 262, 424, 395)),
    ):
        part = rock.crop(box)
        local = (ell[0] - box[0], ell[1] - box[1], ell[2] - box[0], ell[3] - box[1])
        mask = ellipse_mask(part.size, local, 2)
        part.putalpha(ImageChops.multiply(part.getchannel('A'), mask))
        save(part.crop(part.getbbox()), name)


def patch():
    """A soft round patch of the grass texture, tinted darker or lighter in the game."""
    grass = load('grass.png')
    size = grass.size
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse((40, 60, size[0] - 40, size[1] - 60), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(55))
    grass.putalpha(mask)
    save(grass, 'patch.png')


if __name__ == '__main__':
    bush()
    pebbles()
    patch()
