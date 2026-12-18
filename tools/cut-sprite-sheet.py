"""Cuts one friend's generated action sheets in art/gen/ into ONE atlas: public/assets/anim/<friend>.png + .json,
plus public/assets/anim/<friend>_anchors.json (where the acorn leaves the paw).

Sources (each is a row of 4 frames on white, same character facing right; the first also has a second row):
  <friend>_sheet.png   4 x 2  row 1 = idle, row 2 = attack_side
  <friend>_up.png      4 x 1  attack_up   (the squirrel keeps its old names, see FRIENDS)
  <friend>_down.png    4 x 1  attack_down
  <friend>_special.png 4 x 1  special
Steps:
  1. flatten onto white and key the white out (flood fill from the border, feathered edge);
  2. find the pieces and give each to the grid cell its centre falls in (a flying acorn may sit near a cell edge);
  3. match each action sheet to the idle sheet: the fur colour is nudged to the idle fur colour, and the
     character is scaled so its body size (square root of the main piece's area, median over the frames)
     matches the idle frames;
  4. re-pad EVERY frame of EVERY action onto ONE canvas, all feet on the same baseline and the feet centre (the
     horizontal centre of mass of the lowest part of the body) on the canvas centre, so switching actions never jumps;
  5. write the packed atlas (Phaser JSON hash; meta.origin is the feet point as a 0..1 origin) and the launch points.
Run: python tools/cut-sprite-sheet.py <friend>  (squirrel, porcupine_pal, thunderclap_bear, snowball_penguin, honey_bee).
Actions: idle, attack_side, attack_up, attack_down, special; the sheet list per friend is FRIENDS below.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _cutlib import components, key_white, load_flat, load_matte  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'art', 'gen')
OUT = os.path.join(ROOT, 'public', 'assets', 'anim')
COLS = 4
ATLAS_COLS = 5
MARGIN = 14
FEET_BAND = 0.15
# A piece within this many source pixels of the body counts as attached (held acorn); anything further is dropped.
ATTACH_PX = 9
MATTE = False

# Per friend: the sheets (file, rows, [action per row]) in atlas order (the first is the reference for size and
# colour), `scale` (source pixels -> atlas pixels), `dirs` (the way each action throws: the "paw" is the body point
# furthest that way), `release` (frame where the projectile leaves), `colour` (nudge fur to the idle fur) and
# `jump` (sheets where it leaves the ground: the baseline is the sheet's lowest point so the jump shows),
# `matte` (use the picture's own cut-out alpha instead of keying white: for white bellies/wings),
# `hover` (a flier: no feet, so every frame of an action shares the sheet's median bottom instead of its own).
SIDE = (1.0, 0.0)
UP = (0.6, -0.8)
DOWN = (0.75, 0.66)
FRIENDS = {
    'squirrel': {
        'sheets': [
            ('squirrel_sheet.png', 2, ['idle', 'attack_side']),
            ('squirrel_throw_up.png', 1, ['attack_up']),
            ('squirrel_throw_down.png', 1, ['attack_down']),
            ('squirrel_special.png', 1, ['special']),
        ],
        'scale': 0.62, 'colour': True, 'hover': False,
    },
    'porcupine_pal': {
        'sheets': [
            ('porcupine_sheet.png', 2, ['idle', 'attack_side']),
            ('porcupine_up.png', 1, ['attack_up']),
            ('porcupine_down.png', 1, ['attack_down']),
            ('porcupine_special.png', 1, ['special']),
        ],
        'scale': 0.62, 'colour': False, 'hover': False,
    },
    'thunderclap_bear': {
        'sheets': [
            ('bear_sheet.png', 2, ['idle', 'attack_side']),
            ('bear_up.png', 1, ['attack_up']),
            ('bear_down.png', 1, ['attack_down']),
            ('bear_special.png', 1, ['special']),
        ],
        'scale': 0.55, 'colour': False, 'hover': False, 'jump': ('bear_special.png',),
    },
    'snowball_penguin': {
        'sheets': [
            ('penguin_sheet.png', 2, ['idle', 'attack_side']),
            ('penguin_up.png', 1, ['attack_up']),
            ('penguin_down.png', 1, ['attack_down']),
            ('penguin_special.png', 1, ['special']),
        ],
        'scale': 0.62, 'colour': False, 'hover': False, 'matte': True,
    },
    'honey_bee': {
        'sheets': [
            ('bee_sheet.png', 2, ['idle', 'attack_side']),
            ('bee_up.png', 1, ['attack_up']),
            ('bee_down.png', 1, ['attack_down']),
            ('bee_special.png', 1, ['special']),
        ],
        'scale': 0.62, 'colour': False, 'hover': True, 'matte': True,
    },
}
THROW_DIR = {'idle': SIDE, 'attack_side': SIDE, 'attack_up': UP, 'attack_down': DOWN, 'special': SIDE}
# The frame in each action where the projectile(s) leave (0 based). Idle has none.
RELEASE = {'attack_side': 2, 'attack_up': 2, 'attack_down': 2, 'special': 2}

def feet_centre(alpha, bbox):
    """Horizontal centre of mass of the lowest FEET_BAND of the main piece (its feet)."""
    x0, y0, x1, y1 = bbox
    top = int(y1 - max(8, (y1 - y0) * FEET_BAND))
    band = alpha[top:y1, x0:x1].astype(float)
    cols = band.sum(axis=0)
    return x0 + float((cols * np.arange(len(cols))).sum() / cols.sum())


def fur_colour(arr):
    """Median colour of the saturated mid-tone pixels (the fur), as float RGB."""
    px = arr[arr[..., 3] > 250][:, :3].astype(float)
    sat = px.max(axis=1) - px.min(axis=1)
    fur = px[(sat > 60) & (px[:, 0] > 100) & (px[:, 0] < 235)]
    return np.median(fur, axis=0)


def read_sheet(path, rows):
    """Key the sheet and return (rgba array, [ (cell index -> pieces) ]), the label image and the cells."""
    rgba = load_matte(path) if MATTE else key_white(load_flat(path))
    arr = np.asarray(rgba).copy()
    h, w = arr.shape[:2]
    labels, found = components(arr[..., 3], min_area=150)
    cells = {}
    for c in found:
        col = min(COLS - 1, int(c[3][0] / (w / COLS)))
        row = min(rows - 1, int(c[3][1] / (h / rows)))
        cells.setdefault(row * COLS + col, []).append(c)
    return arr, labels, cells


def cut_frames(arr, labels, cells, count, hover=False, jump=False, rows=1):
    """For each cell: (RGBA crop, feet x, baseline y, sqrt area of the main piece), all in the crop's own pixels."""
    frames = []
    bottoms = [max(cells[i], key=lambda c: c[1])[2][3] for i in range(count)]
    hover_base = float(max(bottoms) if jump else np.median(bottoms))
    # A flier has no feet: its pin is the body centre (median per row of the sheet, so the bob and wing flaps stay),
    # and `half` is how far the bottom of the body hangs below it.
    per_row = count // rows
    cell_w = arr.shape[1] / COLS
    centres = {}
    for r in range(rows):
        mains = [max(cells[i], key=lambda c: c[1]) for i in range(r * per_row, (r + 1) * per_row)]
        centres[r] = (float(np.median([m[3][0] - (k % COLS) * cell_w for k, m in enumerate(mains)])), float(np.median([m[3][1] for m in mains])))
    for idx in range(count):
        comps = cells[idx]
        main_c = max(comps, key=lambda c: c[1])
        # Keep only the squirrel and anything touching it (a held acorn). Flying acorns, motion streaks and
        # sparkles painted into the art are dropped: the game draws its own projectiles.
        near = Image.fromarray(((labels == main_c[0]) * 255).astype('uint8'), 'L').filter(ImageFilter.MaxFilter(2 * ATTACH_PX + 1))
        near = np.asarray(near) > 0
        comps = [c for c in comps if c is main_c or near[labels == c[0]].any()]
        keep = np.isin(labels, [c[0] for c in comps])
        alpha = np.where(keep, arr[..., 3], 0).astype('uint8')
        x0 = min(c[2][0] for c in comps)
        y0 = min(c[2][1] for c in comps)
        x1 = max(c[2][2] for c in comps)
        y1 = max(c[2][3] for c in comps)
        cx, cy = centres[idx // per_row]
        cx += (idx % COLS) * cell_w
        fx = cx if hover else feet_centre(alpha, main_c[2])
        base = cy if hover else hover_base if jump else main_c[2][3]  # baseline = bottom of the main piece (a flying acorn does not count)
        piece = arr.copy()
        piece[..., 3] = alpha
        crop = Image.fromarray(piece, 'RGBA').crop((x0, y0, x1, y1))
        frames.append((crop, fx - x0, base - y0, float(np.sqrt(main_c[1])), main_c[2], (x0, y0), main_c[2][3] - cy))
    return frames


def paw_point(im, main_box, origin, direction):
    """The point of the main body furthest along `direction`, found on the eroded shape so whiskers do not count.
    Returns (x, y) in the crop's pixels."""
    mx0, my0, mx1, my1 = main_box
    ox, oy = origin
    a = im.getchannel('A').crop((mx0 - ox, my0 - oy, mx1 - ox, my1 - oy))
    a = a.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(7))
    m = np.asarray(a) > 0
    m[int(m.shape[0] * 0.7):, :] = False  # the paw is never down at the feet
    ys, xs = np.nonzero(m)
    score = xs * direction[0] + ys * direction[1]
    i = int(np.argmax(score))
    return float(xs[i] + mx0 - ox), float(ys[i] + my0 - oy)


def main():
    friend = sys.argv[1] if len(sys.argv) > 1 else 'squirrel'
    cfg = FRIENDS[friend]
    SCALE = cfg['scale']
    global MATTE
    MATTE = cfg.get('matte', False)
    names, frames, colours = [], [], []
    ref_size = ref_fur = None
    for file, rows, actions in cfg['sheets']:
        arr, labels, cells = read_sheet(os.path.join(GEN, file), rows)
        fur = fur_colour(arr) if cfg['colour'] else np.ones(3)
        if ref_fur is None:
            ref_fur = fur
        gain = np.clip(ref_fur / fur, 0.85, 1.2) if cfg['colour'] else np.ones(3)
        arr[..., :3] = np.clip(arr[..., :3].astype(float) * gain, 0, 255).astype('uint8')
        cut = cut_frames(arr, labels, cells, COLS * rows, cfg['hover'], file in cfg.get('jump', ()), rows)
        size = float(np.median([f[3] for f in cut]))
        if ref_size is None:
            ref_size = size
        scale = ref_size / size
        if ref_size == size and cfg['hover']:
            ref_half = float(np.median([f[6] for f in cut]))
        print(f'{file}: fur {fur.round()} gain {gain.round(3)} size scale {scale:.3f}')
        for r, action in enumerate(actions):
            for n in range(COLS):
                crop, fx, base, _, box, (x0, y0), half = cut[r * COLS + n]
                if cfg['hover']:
                    base += ref_half / scale  # pin = the body centre plus the idle bottom-below-centre
                names.append((action, n))
                paw = paw_point(crop, box, (x0, y0), THROW_DIR[action])
                frames.append((crop, fx, base, scale, paw))
    # Common canvas over every frame of every action, in final (scaled) pixels.
    left = max(fx * s for _, fx, _, s, _ in frames) * SCALE
    right = max((im.width - fx) * s for im, fx, _, s, _ in frames) * SCALE
    up = max(b * s for _, _, b, s, _ in frames) * SCALE
    down = max((im.height - b) * s for im, _, b, s, _ in frames) * SCALE
    cw = int(round(2 * max(left, right) + 2 * MARGIN))
    ch = int(round(up + max(down, 0) + 2 * MARGIN))
    base_y = int(round(up + MARGIN))
    rows_n = -(-len(frames) // ATLAS_COLS)
    sheet = Image.new('RGBA', (cw * ATLAS_COLS, ch * rows_n), (0, 0, 0, 0))
    atlas = {}
    anchors = {}
    for idx, ((im, fx, base, s, paw), (action, n)) in enumerate(zip(frames, names)):
        k = s * SCALE
        im2 = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        px, py = round(cw / 2 - fx * k), round(base_y - base * k)
        cell.paste(im2, (px, py), im2)
        gx, gy = (idx % ATLAS_COLS) * cw, (idx // ATLAS_COLS) * ch
        sheet.paste(cell, (gx, gy))
        name = f'{action}_{n}'
        atlas[name] = {
            'frame': {'x': gx, 'y': gy, 'w': cw, 'h': ch},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': cw, 'h': ch},
            'sourceSize': {'w': cw, 'h': ch},
        }
        # Launch point relative to the feet (x right, y down; negative y is above the ground), in atlas pixels.
        lx = px + paw[0] * k - cw / 2
        ly = py + paw[1] * k - base_y
        a = anchors.setdefault(action, {'frames': 0, 'release': RELEASE.get(action), 'launch': []})
        a['frames'] += 1
        a['launch'].append({'x': round(lx, 1), 'y': round(ly, 1)})
    os.makedirs(OUT, exist_ok=True)
    png = os.path.join(OUT, friend + '.png')
    sheet.save(png, optimize=True)
    meta = {
        'app': 'leafguard',
        'image': friend + '.png',
        'format': 'RGBA8888',
        'size': {'w': sheet.width, 'h': sheet.height},
        'scale': '1',
        'origin': {'x': 0.5, 'y': round(base_y / ch, 4)},
    }
    with open(os.path.join(OUT, friend + '.json'), 'w') as f:
        json.dump({'frames': atlas, 'meta': meta}, f, indent=2)
    with open(os.path.join(OUT, friend + '_anchors.json'), 'w') as f:
        json.dump({'cell': {'w': cw, 'h': ch}, 'actions': anchors}, f, indent=2)
    print('cell', cw, 'x', ch, 'baseline y', base_y, 'atlas', sheet.size, os.path.getsize(png) // 1024, 'KB')


main()
