"""Kronika 2 free-placed terrain decals + plain ground tiles.

Why: any decoration baked into a 64 px tile repeats on the grid. So grass, forest and rock tiles are now
almost flat ground, and trees, boulders, tufts and colour patches are separate sprites (decal_*) that the
game scatters at jittered, non-grid positions; they may overlap tile edges and each other.

Overwrites grass/forest/rock(.svg, _v1.._v3) with plain ground and writes decal_*.svg.
Usage: python3 design/kronika2/tools/decals.py   (after terrain.py, which still makes fertile and water)
"""
import random
from lib import write, OL, f
from terrain import blob, crown, boulder

GROUND = {'grass': ('#7f8f52', ['#7a8a4f', '#849456']), 'forest': ('#55663a', ['#4f6036', '#5b6c3f']), 'rock': ('#878575', ['#817f70', '#8e8c7c'])}


def ground(name, rng):
    base, specks = GROUND[name]
    o = [f'<rect width="64" height="64" fill="{base}"/>']
    # Tiny, low-contrast specks only: nothing large enough to read as a repeating shape.
    for _ in range(rng.randint(10, 16)):
        x, y = rng.uniform(1, 63), rng.uniform(1, 63)
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(rng.uniform(0.5, 0.9))}" fill="{rng.choice(specks)}"/>')
    return o


def tree(rng, r):
    w, h = 84, 96
    cx, cy = 42, 36
    o = [f'<ellipse cx="{f(cx + 4)}" cy="{f(cy + 1.55 * r)}" rx="{f(1.0 * r)}" ry="{f(0.3 * r)}" fill="#252f1c" opacity="0.35"/>',
         f'<rect x="{f(cx - 2.2)}" y="{f(cy + 0.3 * r)}" width="4.4" height="{f(1.2 * r)}" fill="#5e4430" stroke="{OL}" stroke-width="1"/>',
         crown(cx, cy, r, rng)]
    return w, h, o


def main():
    for name in GROUND:
        for v in range(0, 4):
            rng = random.Random(f'k2-ground-{name}-{v}')
            write(name if v == 0 else f'{name}_v{v}', 64, 64, '\n'.join(ground(name, rng)))
    for i, r in enumerate([21, 19, 17, 15], start=1):
        w, h, o = tree(random.Random(f'tree-{i}'), r)
        write(f'decal_tree_{i}', w, h, '\n'.join(o))
    write('decal_bush_1', 40, 36, crown(20, 16, 9.5, random.Random('bush')))
    write('decal_bush_2', 30, 28, crown(15, 12, 7, random.Random('bush-2')))
    for i, s in enumerate([44, 32, 22, 14], start=1):
        write(f'decal_boulder_{i}', s + 4, round(s * 0.8 + 4), boulder(2, 2, s, random.Random(f'boulder-{i}')))
    pebbles = ''.join(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{c}"/>' for x, y, r, c in [(3, 5, 1.6, '#6f6b62'), (8, 3, 1.1, '#a8a397'), (11, 7, 1.4, '#77736a'), (6, 8, 0.9, '#a8a397')])
    write('decal_pebbles_1', 14, 10, pebbles)
    # Soft colour patches, 3 tones per ground type; low contrast, they melt tiles together.
    patches = {'grass': ['#85955a', '#7a8a4f', '#889858', '#75854b'], 'forest': ['#4a5b33', '#5a6b3e', '#44552f'], 'rock': ['#8f8c7c', '#7d7b6c', '#96937f']}
    for name, cols in patches.items():
        for i, col in enumerate(cols, start=1):
            rng = random.Random(f'patch-{name}-{i}')
            if name == 'rock':
                write(f'decal_patch_{name}_{i}', 72, 44, blob(36, 22, rng.uniform(26, 32), rng.uniform(14, 18), rng, col))
            else:
                write(f'decal_patch_{name}_{i}', 48, 30, blob(24, 15, rng.uniform(17, 21), rng.uniform(9, 12), rng, col))
    for i in (1, 2, 3):
        rng = random.Random(f'tuft-{i}')
        hgt = rng.uniform(3, 4.2)
        write(f'decal_tuft_{i}', 8, 8, f'<path d="M2 7.4l1 -{f(hgt)}M3.8 7.4l0.4 -{f(hgt * 1.15)}M5.4 7.4l-0.6 -{f(hgt * 0.9)}" stroke="#5f6e3c" stroke-width="0.9" stroke-linecap="round"/>')
    write('decal_flower_1', 6, 6, '<circle cx="3" cy="3" r="1.1" fill="#d3c47c"/><circle cx="4.6" cy="4.4" r="0.8" fill="#e8e0c8"/>')
    print('decals ok')


if __name__ == '__main__':
    main()
