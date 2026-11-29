"""Generates extra terrain tiles (<id>_v1..v3.svg) for the Kronika set so the 64 px grid stops showing.

Each variant keeps the base colour and any full-width bands (furrows, water band) so tiles still join
seamlessly, and re-scatters the decorations (stamps) at seeded random positions. Stamps never cross the
tile edge, so any variant can sit next to any other. Light stays top-left: stamps are moved, never flipped.

Usage: python3 design/kronika/tools/terrain_variants.py
"""
import os
import random

OUT = os.path.join(os.path.dirname(__file__), '..', 'sprites')
VARIANTS = 3
PAD = 1.5

HEAD = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\n'

# Stamp: (svg in its own coordinates, bbox x0, y0, x1, y1 in those coordinates)
GRASS_BLOB_A = ('<path d="M4 10q8-6 18-2q6 6-2 10q-12 2-16-8Z" fill="#9db063"/>', 3, 6, 25, 19)
GRASS_BLOB_B = ('<path d="M36 36q10-6 20 0q4 8-6 10q-12 0-14-10Z" fill="#9db063"/>', 35, 32, 60, 47)
TUFT = ('<path d="M0 6l2-6l2 6" stroke="#6a7c38" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', -1, -1, 5, 7)
TUFT_S = ('<path d="M0 4l1.5-4l1.5 4" stroke="#6a7c38" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', -1, -1, 4, 5)
FLOWER_Y = ('<circle cx="0" cy="0" r="1.6" fill="#f0d36a"/>', -1.6, -1.6, 1.6, 1.6)
FLOWER_W = ('<circle cx="0" cy="0" r="1.4" fill="#f4efe0"/>', -1.4, -1.4, 1.4, 1.4)

TREE_BIG = ('''<ellipse cx="22" cy="40" rx="14" ry="4" fill="#2b1d14" opacity="0.3"/>
    <rect x="18.5" y="26" width="7" height="14" fill="#6b4428" stroke="#2b1d14" stroke-width="1.6"/>
    <path d="M7 24q-3-12 8-15q3-8 12-6q10 1 10 10q6 6 0 12q-4 5-15 4q-13 0-15-5Z" fill="#3e6b35" stroke="#2b1d14" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M11 18q0-7 8-8q4-5 10-2q-6 1-8 6q-4 0-10 4Z" fill="#5f9142"/>
    <path d="M35 14q4 7-2 12q-5 4-13 3q8-3 10-8q3-4 5-7Z" fill="#2c4f28"/>''', 3, 1.5, 39, 44.5)
TREE_SMALL = ('''<ellipse cx="46" cy="60" rx="13" ry="3.5" fill="#2b1d14" opacity="0.3"/>
    <rect x="43" y="47" width="6" height="13" fill="#6b4428" stroke="#2b1d14" stroke-width="1.6"/>
    <path d="M32 44q-3-11 7-14q3-7 11-5q9 1 9 9q5 6 0 11q-4 4-14 4q-11 0-13-5Z" fill="#386431" stroke="#2b1d14" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M36 39q0-6 7-7q4-5 9-2q-5 1-7 5q-4 0-9 4Z" fill="#5a8a3f"/>''', 28.5, 23.5, 60, 63.5)
BUSH = ('<path d="M0 6q0-6 6-6q6 0 7 5q-1 4-7 4q-5 0-6-3Z" fill="#2c4f28" stroke="#2b1d14" stroke-width="1.6"/>', -1, -1, 14, 10)

ROCK_BIG = ('''<path d="M4 44L10 24L26 16L40 24L44 42L36 48H10Z" fill="#9d978a" stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"/>
    <path d="M10 24L26 16L24 28L12 32Z" fill="#c4bdaf"/><path d="M40 24L44 42L36 48L30 34Z" fill="#6f6a60"/>
    <path d="M26 16L24 28L30 34" stroke="#2b1d14" stroke-width="1.2" fill="none"/>''', 3, 15, 45, 49)
ROCK_SMALL = ('''<path d="M38 60L44 48L56 46L62 58L58 62H40Z" fill="#9d978a" stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"/>
    <path d="M44 48L56 46L52 52Z" fill="#c4bdaf"/><path d="M56 46L62 58L58 62L52 54Z" fill="#6f6a60"/>''', 37, 45, 63, 63)
PEBBLE = ('<circle cx="0" cy="0" r="2.5" fill="#6f6a60"/>', -2.5, -2.5, 2.5, 2.5)
PEBBLE_S = ('<circle cx="0" cy="0" r="2" fill="#6f6a60"/>', -2, -2, 2, 2)

SPROUT = ('<path d="M0 4q1-4 3-5" stroke="#7fa046" stroke-width="2" fill="none" stroke-linecap="round"/>', -1, -2, 4, 5)
GLINT = ('<path d="M0 0h12" stroke="#cfe8ee" stroke-width="2.2" stroke-linecap="round"/>', -1.1, -1.1, 13.1, 1.1)
GLINT_S = ('<path d="M0 0h6" stroke="#cfe8ee" stroke-width="2.2" stroke-linecap="round"/>', -1.1, -1.1, 7.1, 1.1)

FERTILE_BASE = '''<rect width="64" height="64" fill="#8b6236"/>
    <rect y="4" width="64" height="8" fill="#a07444"/><rect y="20" width="64" height="8" fill="#a07444"/><rect y="36" width="64" height="8" fill="#a07444"/><rect y="52" width="64" height="8" fill="#a07444"/>
    <rect y="4" width="64" height="2" fill="#b98a55"/><rect y="20" width="64" height="2" fill="#b98a55"/><rect y="36" width="64" height="2" fill="#b98a55"/><rect y="52" width="64" height="2" fill="#b98a55"/>
    <rect y="12" width="64" height="2" fill="#6b4a27"/><rect y="28" width="64" height="2" fill="#6b4a27"/><rect y="44" width="64" height="2" fill="#6b4a27"/><rect y="60" width="64" height="2" fill="#6b4a27"/>'''
WATER_BASE = '<rect width="64" height="64" fill="#3f7f95"/>'
WAVE = ('<path d="M0 3q4-4 8 0q4 4 8 0" stroke="#4a8ea4" stroke-width="3" fill="none" stroke-linecap="round"/>', -1.5, -1.5, 17.5, 6.5)
WAVE_S = ('<path d="M0 3q3-3 6 0q3 3 6 0" stroke="#4a8ea4" stroke-width="2.6" fill="none" stroke-linecap="round"/>', -1.3, -1.3, 13.3, 5.5)


def place(rng, stamps, taken, fixed_y=None):
    """Places each stamp at a random spot inside the tile without overlapping earlier ones."""
    out = []
    for svg, x0, y0, x1, y1 in stamps:
        w, h = x1 - x0, y1 - y0
        for _ in range(200):
            tx = rng.uniform(PAD, 64 - PAD - w)
            ty = rng.choice(fixed_y) - (y1 - y0) / 2 if fixed_y else rng.uniform(PAD, 64 - PAD - h)
            if ty < 0 or ty + h > 64:
                continue
            box = (tx - PAD, ty - PAD, tx + w + PAD, ty + h + PAD)
            if all(box[2] <= b[0] or box[0] >= b[2] or box[3] <= b[1] or box[1] >= b[3] for b in taken):
                taken.append(box)
                out.append(f'<g transform="translate({tx - x0:.1f} {ty - y0:.1f})">{svg}</g>')
                break
    return out


def grass(rng):
    stamps = rng.sample([GRASS_BLOB_A, GRASS_BLOB_B], rng.randint(1, 2))
    stamps += [TUFT] * rng.randint(2, 4) + [TUFT_S] * rng.randint(1, 3)
    stamps += rng.sample([FLOWER_Y, FLOWER_W], rng.randint(0, 2))
    return '<rect width="64" height="64" fill="#8fa257"/>\n    ' + '\n    '.join(place(rng, stamps, []))


def forest(rng):
    stamps = rng.choice([[TREE_BIG, TREE_SMALL], [TREE_SMALL, TREE_BIG], [TREE_BIG, BUSH, BUSH], [TREE_SMALL, TREE_SMALL, BUSH]])
    return '<rect width="64" height="64" fill="#5f7340"/>\n    ' + '\n    '.join(place(rng, stamps, []))


def rock(rng):
    stamps = rng.choice([[ROCK_BIG, ROCK_SMALL], [ROCK_SMALL, ROCK_SMALL, PEBBLE], [ROCK_BIG, PEBBLE, PEBBLE_S]])
    stamps = stamps + [PEBBLE_S] * rng.randint(0, 2)
    return '<rect width="64" height="64" fill="#8d8a80"/>\n    ' + '\n    '.join(place(rng, stamps, []))


def fertile(rng):
    # Sprouts sit on the furrow tops (y = 4, 20, 36, 52) so the rows stay aligned between tiles.
    return FERTILE_BASE + '\n    ' + '\n    '.join(place(rng, [SPROUT] * rng.randint(2, 6), [], fixed_y=[3, 19, 35, 51]))


def water(rng):
    # No full-width band: short wavelets only, so water has no stripes every 64 px.
    stamps = [WAVE] * rng.randint(2, 3) + [WAVE_S] * rng.randint(1, 2) + [GLINT_S] * rng.randint(1, 2)
    return WATER_BASE + '\n    ' + '\n    '.join(place(rng, stamps, []))


def main():
    for name, fn in [('grass', grass), ('forest', forest), ('rock', rock), ('fertile', fertile), ('water', water)]:
        # Water's base tile is regenerated too (its old wave band would clash with the variants).
        for v in range(0 if name == 'water' else 1, VARIANTS + 1):
            rng = random.Random(f'{name}-{v}')
            body = fn(rng)
            fname = f'{name}.svg' if v == 0 else f'{name}_v{v}.svg'
            with open(os.path.join(OUT, fname), 'w', encoding='utf-8') as f:
                f.write(HEAD + body + '\n</svg>\n')
    print('ok')


if __name__ == '__main__':
    main()
