"""Kronika 2 terrain: <id>.svg plus <id>_v1..v3.svg, 64x64, tileable.

Rules (same as design/kronika/tools/terrain_variants.py): one flat base colour per terrain, stamps are re-scattered
per variant with a seeded RNG, no stamp crosses the tile edge, only furrows run full width (same rows in every
variant), light stays top-left (stamps are moved, never flipped). Any variant may sit next to any other.

Usage: python3 design/kronika2/tools/terrain.py
"""
import random
from lib import write, OL, f

PAD = 1.2


def blob(cx, cy, rx, ry, rng, fill, op=None):
    """Irregular soft patch made of 6 to 8 jittered points, smoothed with quadratic curves."""
    n = rng.randint(6, 8)
    import math
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = rng.uniform(0.75, 1.15)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    d = f'M{f((pts[0][0] + pts[-1][0]) / 2)} {f((pts[0][1] + pts[-1][1]) / 2)}'
    for i in range(n):
        p, q = pts[i], pts[(i + 1) % n]
        d += f'Q{f(p[0])} {f(p[1])} {f((p[0] + q[0]) / 2)} {f((p[1] + q[1]) / 2)}'
    o = f' opacity="{op}"' if op is not None else ''
    return f'<path d="{d}Z" fill="{fill}"{o}/>'


def spot(rng, w, h, taken=None, tries=200):
    """Top-left of a w x h box inside the tile; avoids boxes in taken when given."""
    for _ in range(tries):
        x = rng.uniform(PAD, 64 - PAD - w)
        y = rng.uniform(PAD, 64 - PAD - h)
        box = (x - PAD, y - PAD, x + w + PAD, y + h + PAD)
        if taken is None or all(box[2] <= b[0] or box[0] >= b[2] or box[3] <= b[1] or box[1] >= b[3] for b in taken):
            if taken is not None:
                taken.append(box)
            return x, y
    return None


def grass(rng):
    o = ['<rect width="64" height="64" fill="#7f8f52"/>']
    for col, k in (('#8a9a5c', rng.randint(2, 3)), ('#72824a', rng.randint(2, 3)), ('#94a363', rng.randint(0, 1))):
        for _ in range(k):
            rx, ry = rng.uniform(5, 11), rng.uniform(3, 6)
            x, y = spot(rng, 2.4 * rx, 2.4 * ry)
            o.append(blob(x + 1.2 * rx, y + 1.2 * ry, rx, ry, rng, col))
    for _ in range(rng.randint(5, 9)):
        x, y = spot(rng, 4, 5)
        h = rng.uniform(2.6, 4)
        o.append(f'<path d="M{f(x)} {f(y + 4.6)}l{f(1)} -{f(h)}M{f(x + 1.8)} {f(y + 4.6)}l0.4 -{f(h * 1.15)}M{f(x + 3.4)} {f(y + 4.6)}l-0.6 -{f(h * 0.9)}" stroke="#5f6e3c" stroke-width="0.9" stroke-linecap="round"/>')
    for _ in range(rng.randint(4, 8)):
        x, y = spot(rng, 2, 2)
        o.append(f'<circle cx="{f(x + 1)}" cy="{f(y + 1)}" r="{f(rng.uniform(0.6, 1.1))}" fill="{rng.choice(["#8b7652", "#7d6a4a", "#9a8a6a"])}"/>')
    if rng.random() < 0.45:
        x, y = spot(rng, 2, 2)
        o.append(f'<circle cx="{f(x + 1)}" cy="{f(y + 1)}" r="0.9" fill="#d3c47c"/>')
    return o


def crown(cx, cy, r, rng):
    """Dense tree crown: three overlapping lobes, lit top-left, dark lower right, soft outline."""
    lobes = [(-0.45 * r, 0.15 * r, 0.62 * r), (0.45 * r, 0.12 * r, 0.6 * r), (0.02 * r, -0.32 * r, 0.66 * r)]
    o = [f'<ellipse cx="{f(cx + 0.35 * r)}" cy="{f(cy + 0.75 * r)}" rx="{f(0.9 * r)}" ry="{f(0.32 * r)}" fill="#252f1c" opacity="0.4"/>']
    base = rng.choice(['#4a6236', '#46603a', '#4e6534'])
    for dx, dy, rr in lobes:
        o.append(f'<circle cx="{f(cx + dx)}" cy="{f(cy + dy)}" r="{f(rr)}" fill="{base}" stroke="{OL}" stroke-width="1"/>')
    for dx, dy, rr in lobes:
        o.append(f'<circle cx="{f(cx + dx)}" cy="{f(cy + dy)}" r="{f(rr - 0.6)}" fill="{base}"/>')
    o.append(f'<circle cx="{f(cx - 0.28 * r)}" cy="{f(cy - 0.42 * r)}" r="{f(0.34 * r)}" fill="#5f7843"/>')
    o.append(f'<circle cx="{f(cx + 0.42 * r)}" cy="{f(cy + 0.32 * r)}" r="{f(0.32 * r)}" fill="#34472a" opacity="0.85"/>')
    return ''.join(o)


def forest(rng):
    o = ['<rect width="64" height="64" fill="#3d4f2e"/>']
    for _ in range(3):
        rx, ry = rng.uniform(6, 10), rng.uniform(4, 6)
        x, y = spot(rng, 2.4 * rx, 2.4 * ry)
        o.append(blob(x + 1.2 * rx, y + 1.2 * ry, rx, ry, rng, '#354629'))
    for _ in range(rng.randint(2, 4)):
        x, y = spot(rng, 4, 3)
        o.append(f'<path d="M{f(x)} {f(y + 3)}q2-4 4 0" fill="#4d6038"/>')
    # Jittered 3x3 grid plus a few extra crowns: an even canopy, so no clumps repeat every 64 px.
    # Crown box: lobes reach about 1.12 r left/right and 1.0 r up, the shadow about 1.1 r down.
    crowns = []
    cells = [(cx, cy) for cy in (10.7, 32, 53.3) for cx in (10.7, 32, 53.3)]
    cells += [(rng.uniform(16, 48), rng.uniform(16, 48)) for _ in range(rng.randint(2, 3))]
    for cx, cy in cells:
        r = rng.uniform(7, 9.5)
        cx = min(max(cx + rng.uniform(-3, 3), PAD + 1.12 * r), 64 - PAD - 1.12 * r)
        cy = min(max(cy + rng.uniform(-3, 3), PAD + 1.0 * r), 64 - PAD - 1.15 * r)
        crowns.append((cy, cx, r))
    for cy, cx, r in sorted(crowns):
        o.append(crown(cx, cy, r, rng))
    return o


def boulder(x, y, s, rng):
    pts = [(0, 0.62), (0.12, 0.2), (0.42, 0), (0.78, 0.1), (1, 0.5), (0.86, 0.86), (0.2, 0.9)]
    P = [(x + px * s, y + py * s * 0.8) for px, py in pts]
    d = 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in P) + 'Z'
    lit = 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in [P[0], P[1], P[2], (x + 0.45 * s, y + 0.38 * s * 0.8), (x + 0.12 * s, y + 0.6 * s * 0.8)]) + 'Z'
    dark = 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in [P[3], P[4], P[5], (x + 0.6 * s, y + 0.62 * s * 0.8)]) + 'Z'
    o = [f'<ellipse cx="{f(x + 0.58 * s)}" cy="{f(y + 0.84 * s * 0.8)}" rx="{f(0.52 * s)}" ry="{f(0.14 * s)}" fill="{OL}" opacity="0.28"/>',
         f'<path d="{d}" fill="#a29d91" stroke="{OL}" stroke-width="1.1" stroke-linejoin="round"/>',
         f'<path d="{lit}" fill="#bbb6a9"/>', f'<path d="{dark}" fill="#78746b"/>',
         f'<path d="{d}" fill="none" stroke="{OL}" stroke-width="1.1" stroke-linejoin="round"/>']
    for _ in range(rng.randint(1, 3)):
        lx, ly = x + rng.uniform(0.2, 0.7) * s, y + rng.uniform(0.15, 0.45) * s * 0.8
        o.append(f'<ellipse cx="{f(lx)}" cy="{f(ly)}" rx="{f(rng.uniform(1.2, 2.6))}" ry="{f(rng.uniform(0.7, 1.3))}" fill="{rng.choice(["#8d9858", "#a3a35e"])}"/>')
    return ''.join(o)


def rock(rng):
    o = ['<rect width="64" height="64" fill="#8a867a"/>']
    for _ in range(2):
        rx, ry = rng.uniform(6, 11), rng.uniform(4, 6)
        x, y = spot(rng, 2.4 * rx, 2.4 * ry)
        o.append(blob(x + 1.2 * rx, y + 1.2 * ry, rx, ry, rng, rng.choice(['#938f82', '#7f7b70'])))
    taken = []
    sizes = rng.choice([[30, 16, 8], [24, 20, 10], [34, 12, 9], [22, 22, 12]])
    for s in sizes:
        p = spot(rng, s + 2, s * 0.8 + 2, taken)
        if p:
            o.append(boulder(p[0] + 1, p[1] + 1, s, rng))
    for _ in range(rng.randint(5, 9)):
        p = spot(rng, 3, 3, taken)
        if p:
            o.append(f'<circle cx="{f(p[0] + 1.5)}" cy="{f(p[1] + 1.5)}" r="{f(rng.uniform(0.7, 1.5))}" fill="{rng.choice(["#6f6b62", "#a8a397"])}"/>')
    return o


# Furrow rows: same in every variant so neighbours join. (top y, ridge height, furrow depth)
ROWS = [(2, 8, 2.2), (18, 8, 3.2), (34, 8, 2.6), (50, 8, 3.6)]


def fertile(rng):
    o = ['<rect width="64" height="64" fill="#73512f"/>']
    for y, h, dpt in ROWS:
        o.append(f'<rect y="{y}" width="64" height="{h}" fill="#8b6440"/>')
        o.append(f'<rect y="{y}" width="64" height="1.4" fill="#a07650"/>')
        o.append(f'<rect y="{y + h + 3.6 - dpt}" width="64" height="{dpt}" fill="#553a22"/>')
    for _ in range(rng.randint(6, 10)):
        y, h, _d = rng.choice(ROWS)
        x = rng.uniform(PAD + 2, 62 - PAD)
        cy = y + rng.uniform(2.5, h - 1.5)
        o.append(f'<ellipse cx="{f(x)}" cy="{f(cy)}" rx="{f(rng.uniform(1, 2))}" ry="{f(rng.uniform(0.6, 1))}" fill="{rng.choice(["#6a4a2b", "#9a7049"])}"/>')
    for _ in range(rng.randint(0, 4)):
        y, h, _d = rng.choice(ROWS)
        x = rng.uniform(PAD + 1, 60 - PAD)
        o.append(f'<path d="M{f(x)} {f(y + 1.6)}q0.8-2.6 2.4-3.2M{f(x + 1)} {f(y + 1.6)}q-0.8-2 -2-2.2" stroke="#738a45" stroke-width="1.1" fill="none" stroke-linecap="round"/>')
    if rng.random() < 0.5:
        y, h, _d = rng.choice(ROWS)
        x = rng.uniform(PAD + 2, 60 - PAD)
        o.append(f'<circle cx="{f(x)}" cy="{f(y + 4)}" r="1.3" fill="#9d978a" stroke="{OL}" stroke-width="0.5"/>')
    return o


def water(rng):
    o = ['<rect width="64" height="64" fill="#2e5f6a"/>']
    for col, k in (('#29545e', 2), ('#346a75', rng.randint(1, 2))):
        for _ in range(k):
            rx, ry = rng.uniform(7, 12), rng.uniform(3, 6)
            x, y = spot(rng, 2.4 * rx, 2.4 * ry)
            o.append(blob(x + 1.2 * rx, y + 1.2 * ry, rx, ry, rng, col))
    taken = []
    for _ in range(rng.randint(3, 5)):
        w = rng.uniform(6, 12)
        p = spot(rng, w, 3, taken)
        if p:
            x, y = p
            o.append(f'<path d="M{f(x)} {f(y + 2)}q{f(w / 4)} -2 {f(w / 2)} 0q{f(w / 4)} 2 {f(w / 2)} 0" stroke="#5f979b" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.9"/>')
    for _ in range(rng.randint(1, 2)):
        p = spot(rng, 5, 2, taken)
        if p:
            o.append(f'<path d="M{f(p[0])} {f(p[1] + 1)}h{f(rng.uniform(2.5, 4.5))}" stroke="#a9cfc8" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>')
    return o


def main():
    for name, fn in [('grass', grass), ('forest', forest), ('rock', rock), ('fertile', fertile), ('water', water)]:
        for v in range(0, 4):
            rng = random.Random(f'k2-{name}-{v}')
            body = '\n'.join(fn(rng))
            write(name if v == 0 else f'{name}_v{v}', 64, 64, body)
    print('terrain ok')


if __name__ == '__main__':
    main()
