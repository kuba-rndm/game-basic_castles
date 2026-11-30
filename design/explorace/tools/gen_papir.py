"""Exploration F: Papírový řez. Layered cut paper in the current 3/4 top-down view on a 64 px grid.

Every shape is a flat sheet of coloured paper with a slightly irregular cut edge; sheets cast a short soft
shadow to the lower right (light from the top left). Paper grain is one noise overlay for the whole scene.
Writes design/canvas/project/papir.dc.html. Usage: python3 design/explorace/tools/gen_papir.py
"""
import math
import os
import random
from common import f, hud, page, swatches

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'papir.dc.html')
R = random.Random(11)

# ---------- palette: nine papers ----------
CREAM = '#f3e9d4'
KRAFT = '#c99f6c'
KRAFT_D = '#9d7548'
SAGE = '#a9b878'
MOSS = '#6f8c4b'
PINE = '#3f5e3c'
TERRA = '#c45f3b'
MUSTARD = '#e3ae46'
INDIGO = '#2e4a7a'
SLATE = '#7c8993'
STONE = '#d8cfbd'
STONE_D = '#b3a993'
CHAR = '#2f2925'
TEAL = '#4c8c96'
TEAL_L = '#8cc0bf'
SHADOW_C = '#2a1f17'


def wob(P, amp=0.7, sub=True, rng=R):
    """Irregular cut edge: jitter the vertices and add a jittered midpoint on each longer side."""
    out = []
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        out.append((a[0] + rng.uniform(-amp, amp), a[1] + rng.uniform(-amp, amp)))
        if sub and math.dist(a, b) > 10:
            k = int(math.dist(a, b) // 14) + 1
            for j in range(1, k + 1):
                t = j / (k + 1)
                out.append((a[0] + (b[0] - a[0]) * t + rng.uniform(-amp, amp), a[1] + (b[1] - a[1]) * t + rng.uniform(-amp, amp)))
    return out


def sheet(P, fill, shadow='s', amp=0.7, rng=R):
    pts = ' '.join(f'{f(x)},{f(y)}' for x, y in wob(P, amp, rng=rng))
    flt = f' filter="url(#p-{shadow})"' if shadow else ''
    return f'<polygon points="{pts}" fill="{fill}"{flt}/>'


def disc(cx, cy, r, fill, shadow='s', n=14, ry=None, rng=R):
    ry = ry or r
    P = [(cx + math.cos(2 * math.pi * i / n) * r, cy + math.sin(2 * math.pi * i / n) * ry) for i in range(n)]
    return sheet(P, fill, shadow, amp=min(0.6, r * 0.08), rng=rng)


def rect(x, y, w, h, fill, shadow='s', rng=R):
    return sheet([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], fill, shadow, rng=rng)


def tri(a, b, c, fill, shadow='s', rng=R):
    return sheet([a, b, c], fill, shadow, rng=rng)


def arch(x, yb, w, h, fill, shadow='s', rng=R):
    r = w / 2
    P = [(x, yb), (x, yb - h + r)] + [(x + r - math.cos(math.pi * i / 8) * r, yb - h + r - math.sin(math.pi * i / 8) * r) for i in range(1, 8)] + [(x + w, yb - h + r), (x + w, yb)]
    return sheet(P, fill, shadow, amp=0.4, rng=rng)


def ground_shadow(cx, cy, rx, ry=6):
    return f'<ellipse cx="{f(cx + 4)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{SHADOW_C}" opacity="0.18"/>'


def crenel_top(x, y, w, n, h=7):
    """Top edge with merlons as one paper outline (points for a polygon)."""
    P = [(x, y + h)]
    step = w / (2 * n - 1)
    for i in range(2 * n - 1):
        x0 = x + i * step
        if i % 2 == 0:
            P += [(x0, y), (x0 + step, y)]
        else:
            P += [(x0, y + h), (x0 + step, y + h)]
    P.append((x + w, y + h))
    return P


# ---------- buildings (canvas = tiles*64 x tiles*64 + 64, door at the bottom centre) ----------
def keep():
    o = [ground_shadow(96, 248, 94, 8)]
    o.append(rect(30, 112, 132, 30, STONE_D))
    o.append(sheet([(64, 150), (64, 66), (128, 66), (128, 150)], CREAM))
    o.append(sheet(crenel_top(62, 58, 68, 5, 9) + [(130, 70), (62, 70)], CREAM))
    o.append(tri((68, 62), (96, 20), (124, 62), SLATE))
    o.append(tri((96, 20), (124, 62), (96, 62), '#66727c', shadow=None))
    o.append(arch(80, 104, 9, 18, CHAR) + arch(103, 104, 9, 18, CHAR))
    o.append(f'<path d="M96 20V4" stroke="{CHAR}" stroke-width="1.6"/>' + sheet([(96, 4), (114, 8), (96, 13)], INDIGO))
    o.append(sheet(crenel_top(26, 136, 140, 8, 10) + [(166, 248), (26, 248)], STONE))
    o.append(sheet([(26, 186), (166, 186), (166, 190), (26, 190)], STONE_D, shadow=None, amp=0.3))
    o.append(arch(74, 248, 44, 50, STONE_D) + arch(80, 248, 32, 40, CHAR))
    o.append(f'<path d="M88 214V248M96 210V248M104 214V248M82 226H110M81 238H111" stroke="{STONE}" stroke-width="1.4" opacity="0.85"/>')
    o.append(sheet([(50, 156), (64, 156), (64, 186), (57, 180), (50, 186)], INDIGO) + sheet([(128, 156), (142, 156), (142, 186), (135, 180), (128, 186)], INDIGO))
    o.append(rect(55.5, 160, 3, 18, MUSTARD, shadow=None) + rect(133.5, 160, 3, 18, MUSTARD, shadow=None))
    for x in (6, 140):
        o.append(sheet([(x, 248), (x, 104), (x + 46, 104), (x + 46, 248)], STONE))
        o.append(sheet(crenel_top(x - 2, 96, 50, 4, 9) + [(x + 48, 108), (x - 2, 108)], CREAM))
        o.append(tri((x - 4, 100), (x + 23, 52), (x + 50, 100), SLATE))
        o.append(tri((x + 23, 52), (x + 50, 100), (x + 23, 100), '#66727c', shadow=None))
        o.append(arch(x + 19, 170, 8, 18, CHAR))
    return 192, 256, ''.join(o)


def stockpile():
    o = [ground_shadow(96, 246, 92, 8)]
    o.append(sheet([(8, 84), (184, 82), (186, 244), (6, 246)], KRAFT, 'g', amp=1.4))
    o.append(rect(18, 100, 110, 18, CHAR, shadow=None))
    o.append(sheet([(10, 104), (28, 64), (120, 64), (138, 104)], TERRA))
    o.append(sheet([(28, 64), (120, 64), (124, 74), (24, 74)], '#d9764f', shadow=None, amp=0.4))
    for x in (18, 70, 124):
        o.append(rect(x, 104, 5, 18, KRAFT_D))
    for row in range(3):
        for i in range(4 - row):
            o.append(disc(26 + i * 13 + row * 6.5, 176 - row * 11, 6.4, '#e2c08e'))
    o.append(''.join(f'<circle cx="{f(26 + i * 13 + row * 6.5)}" cy="{f(176 - row * 11)}" r="2.6" fill="{KRAFT_D}"/>' for row in range(3) for i in range(4 - row)))
    o.append(sheet([(116, 184), (122, 162), (140, 154), (158, 160), (166, 184)], STONE_D) + sheet([(124, 166), (140, 158), (136, 172)], STONE, shadow=None))
    o.append(rect(138, 186, 16, 10, STONE) + rect(152, 190, 14, 9, STONE_D))
    for x in (60, 74):
        o.append(sheet([(x, 232), (x - 1, 218), (x + 3, 212), (x + 9, 212), (x + 13, 218), (x + 12, 232)], CREAM))
    o.append(rect(130, 210, 13, 18, KRAFT_D) + rect(144, 214, 12, 16, '#b88a58'))
    o.append(sheet([(4, 236), (82, 236), (82, 242), (4, 242)], KRAFT_D) + sheet([(110, 236), (188, 236), (188, 242), (110, 242)], KRAFT_D))
    o.append(''.join(rect(x, 228, 5, 18, '#8a6540') for x in (4, 40, 78, 110, 148, 184)))
    o.append(f'<path d="M176 104V62" stroke="{CHAR}" stroke-width="1.6"/>' + sheet([(176, 62), (192, 66), (176, 71)], INDIGO))
    return 192, 256, ''.join(o)


def mill():
    o = [ground_shadow(64, 184, 50, 7)]
    o.append(sheet([(38, 184), (48, 84), (80, 84), (90, 184)], CREAM))
    o.append(sheet([(64, 84), (80, 84), (90, 184), (64, 184)], '#e3d6bb', shadow=None, amp=0.4))
    o.append(arch(56, 184, 16, 22, CHAR) + rect(59, 118, 10, 12, CHAR))
    o.append(sheet([(40, 92), (64, 54), (88, 92)], TERRA))
    for a in (25, 115, 205, 295):
        rad = math.radians(a)
        c, s = math.cos(rad), math.sin(rad)

        def rot(px, py):
            return (64 + px * c - py * s, 72 + px * s + py * c)
        o.append(sheet([rot(-2, 0), rot(-2, -62), rot(2, -62), rot(2, 0)], KRAFT_D))
        o.append(sheet([rot(3, -14), rot(3, -60), rot(17, -60), rot(17, -14)], CREAM))
        o.append(f'<path d="M{f(rot(3, -30)[0])} {f(rot(3, -30)[1])}L{f(rot(17, -30)[0])} {f(rot(17, -30)[1])}M{f(rot(3, -45)[0])} {f(rot(3, -45)[1])}L{f(rot(17, -45)[0])} {f(rot(17, -45)[1])}" stroke="{KRAFT}" stroke-width="1.2"/>')
    o.append(disc(64, 72, 5.5, CHAR))
    o.append(sheet([(94, 184), (93, 170), (97, 165), (104, 165), (108, 170), (107, 184)], CREAM))
    return 128, 192, ''.join(o)


def woodcutter():
    o = [ground_shadow(32, 122, 28, 5)]
    o.append(rect(14, 94, 36, 28, KRAFT))
    o.append(f'<path d="M15 101H49M15 108H49M15 115H49" stroke="{KRAFT_D}" stroke-width="1.2"/>')
    o.append(rect(27, 104, 10, 18, CHAR))
    o.append(tri((6, 98), (32, 56), (58, 98), KRAFT_D))
    o.append(tri((32, 56), (58, 98), (32, 98), '#86623c', shadow=None))
    for i, (x, y) in enumerate(((5, 116), (13, 116), (9, 108))):
        o.append(disc(x, y, 4.4, '#e2c08e'))
    o.append(rect(52, 112, 10, 10, KRAFT_D) + sheet([(56, 112), (59, 98), (61, 98), (58, 112)], CHAR, shadow=None) + sheet([(57, 100), (63, 96), (64, 102)], STONE))
    return 64, 128, ''.join(o)


def hovel():
    o = [ground_shadow(32, 122, 28, 5)]
    o.append(rect(14, 96, 36, 26, CREAM))
    o.append(rect(28, 108, 9, 14, CHAR) + rect(17, 102, 6, 6, CHAR) + rect(17.8, 105, 4.4, 2.6, MUSTARD, shadow=None))
    o.append(rect(40, 64, 7, 20, STONE_D))
    P = [(5, 100)] + [(32 - math.cos(math.pi * i / 10) * 27, 100 - math.sin(math.pi * i / 10) * 40) for i in range(1, 10)] + [(59, 100)]
    o.append(sheet(P, MUSTARD, amp=0.9))
    o.append(f'<path d="M14 92Q32 86 50 92M20 80Q32 75 44 80" stroke="#c38f2f" stroke-width="1.4" fill="none"/>')
    o.append(disc(46, 56, 4, '#e8e1d4', shadow=None) + disc(51, 49, 3, '#efe9de', shadow=None))
    return 64, 128, ''.join(o)


def barracks():
    o = [ground_shadow(64, 184, 58, 7)]
    o.append(sheet([(92, 184), (92, 86), (122, 86), (122, 184)], STONE))
    o.append(sheet(crenel_top(90, 76, 34, 3, 10) + [(124, 90), (90, 90)], CREAM))
    o.append(arch(103, 120, 8, 16, CHAR))
    o.append(sheet([(100, 132), (114, 132), (114, 152), (107, 147), (100, 152)], INDIGO) + rect(105.5, 135, 3, 12, MUSTARD, shadow=None))
    o.append(rect(10, 132, 84, 52, STONE))
    o.append(sheet([(4, 136), (22, 102), (82, 102), (100, 136)], SLATE))
    o.append(sheet([(22, 102), (82, 102), (86, 110), (18, 110)], '#8f9ba4', shadow=None, amp=0.4))
    o.append(arch(56, 184, 16, 24, CHAR) + rect(36, 148, 9, 10, CHAR))
    for x in (24, 80):
        o.append(disc(x, 152, 6, INDIGO) + disc(x, 152, 1.8, MUSTARD, shadow=None))
    o.append(rect(14, 166, 26, 3, KRAFT_D) + rect(14, 176, 26, 3, KRAFT_D))
    for x in (18, 26, 34):
        o.append(sheet([(x, 184), (x + 1, 148), (x + 2.6, 148), (x + 1.6, 184)], KRAFT_D, shadow=None) + tri((x, 149), (x + 1.8, 142), (x + 3.6, 149), STONE))
    return 128, 192, ''.join(o)


def hunter_lodge():
    o = [ground_shadow(32, 122, 28, 5)]
    o.append(rect(14, 96, 36, 26, KRAFT_D))
    o.append(f'<path d="M15 103H49M15 110H49M15 117H49" stroke="#7d5a37" stroke-width="1.4"/>')
    o.append(rect(26, 106, 12, 16, CHAR))
    o.append(tri((6, 100), (32, 60), (58, 100), PINE))
    o.append(tri((32, 60), (58, 100), (32, 100), '#34502f', shadow=None))
    o.append(f'<path d="M31 78q-7-5-9-14M24 70l-6-1M33 78q7-5 9-14M40 70l6-1" stroke="{CREAM}" stroke-width="2.6" fill="none" stroke-linecap="round" filter="url(#p-s)"/>')
    o.append(rect(53, 100, 3, 22, '#8a6540') + rect(60, 100, 3, 22, '#8a6540') + sheet([(54, 104), (62, 104), (61, 118), (55, 118)], '#b9814f'))
    return 64, 128, ''.join(o)


BUILD = {'keep': keep, 'stockpile': stockpile, 'mill': mill, 'woodcutter': woodcutter, 'hovel': hovel, 'barracks': barracks, 'hunter_lodge': hunter_lodge}

# ---------- decals ----------


def tree(x, y, rng, s=1.0):
    g = rng.choice([(MOSS, '#86a35a'), (PINE, '#56794a'), ('#5d7c45', '#7f9c58')])
    return (ground_shadow(x, y, 12 * s, 4 * s) + rect(x - 2.5 * s, y - 14 * s, 5 * s, 14 * s, KRAFT_D, rng=rng)
            + disc(x, y - 24 * s, 14 * s, g[0], rng=rng) + disc(x - 3 * s, y - 28 * s, 8.5 * s, g[1], rng=rng))


def pine(x, y, rng, s=1.0):
    return (ground_shadow(x, y, 10 * s, 3.5 * s) + rect(x - 2 * s, y - 8 * s, 4 * s, 8 * s, KRAFT_D, rng=rng)
            + tri((x - 13 * s, y - 6 * s), (x, y - 26 * s), (x + 13 * s, y - 6 * s), PINE, rng=rng)
            + tri((x - 10 * s, y - 18 * s), (x, y - 36 * s), (x + 10 * s, y - 18 * s), '#4d6e45', rng=rng))


def boulder(x, y, rng, s=1.0):
    return (ground_shadow(x, y, 13 * s, 4 * s)
            + sheet([(x - 13 * s, y), (x - 9 * s, y - 11 * s), (x, y - 16 * s), (x + 10 * s, y - 11 * s), (x + 13 * s, y)], STONE_D, rng=rng)
            + sheet([(x - 9 * s, y - 11 * s), (x, y - 16 * s), (x + 4 * s, y - 9 * s), (x - 4 * s, y - 6 * s)], STONE, shadow=None, rng=rng)
            + disc(x - 3 * s, y - 12 * s, 2.4 * s, '#97a564', shadow=None, ry=1.2 * s, rng=rng))


def tuft(x, y, rng):
    return sheet([(x - 4, y), (x - 3, y - 6), (x - 1, y - 1), (x, y - 8), (x + 1.5, y - 1), (x + 3.5, y - 6), (x + 4, y)], MOSS, rng=rng)


def reeds(x, y, rng):
    return ''.join(sheet([(x + k * 3, y), (x + k * 3 + 0.6, y - 12 - k), (x + k * 3 + 1.8, y)], MOSS, rng=rng) for k in range(3)) + disc(x + 3.5, y - 13, 1.6, KRAFT_D, ry=3, rng=rng)


# ---------- units (24x32 frame, feet at y = 29.5) ----------
def figure(d, kind):
    rng = random.Random(d + kind)
    tun, tun_d, hood = (('#b8603e', '#93492e', CREAM) if kind == 'peasant' else ('#a39378', '#857759', SLATE))
    o = [f'<ellipse cx="13" cy="30" rx="6" ry="1.8" fill="{SHADOW_C}" opacity="0.22"/>']
    o.append(rect(9.6, 22, 2.4, 7.5, CHAR, rng=rng) + rect(12.4, 22, 2.4, 7.5, '#463c34', rng=rng))
    o.append(sheet([(7.6, 23), (8.6, 12), (15.4, 12), (16.4, 23)], tun, rng=rng))
    if kind == 'soldier':
        if d != 'n':
            o.append(rect(10.4, 13, 3.2, 10, INDIGO, shadow=None, rng=rng))
        sx = {'s': 4, 'n': 20, 'e': 17, 'w': 7}[d]
        o.append(f'<path d="M{sx} 30V4" stroke="{KRAFT_D}" stroke-width="1.3"/>' + tri((sx - 1.5, 5), (sx, 0.5), (sx + 1.5, 5), STONE, rng=rng))
        shx = {'s': 17.5, 'n': 12, 'e': 10, 'w': 14}[d]
        o.append(disc(shx, 17, 3.6, INDIGO, rng=rng) + disc(shx, 17, 1, MUSTARD, shadow=None, rng=rng))
    hx = {'s': 12, 'n': 12, 'e': 12.8, 'w': 11.2}[d]
    o.append(disc(hx, 8, 3.6, '#e2b48c' if d != 'n' else (hood if kind == 'peasant' else '#6d5a46'), rng=rng))
    if kind == 'soldier':
        o.append(sheet([(hx - 4, 7.4), (hx, 2.4), (hx + 4, 7.4)], SLATE, rng=rng) + rect(hx - 5, 6.6, 10, 1.6, '#66727c', shadow=None, rng=rng))
    elif d != 'n':
        o.append(sheet([(hx - 3.8, 8), (hx - 3, 4.6), (hx, 3.6), (hx + 3, 4.6), (hx + 3.8, 8), (hx, 6)], hood, rng=rng))
    if d in ('s',):
        o.append(f'<circle cx="{f(hx - 1.3)}" cy="8.6" r="0.5" fill="{CHAR}"/><circle cx="{f(hx + 1.3)}" cy="8.6" r="0.5" fill="{CHAR}"/>')
    elif d in ('e', 'w'):
        o.append(f'<circle cx="{f(hx + (1.6 if d == "e" else -1.6))}" cy="8.4" r="0.5" fill="{CHAR}"/>')
    return ''.join(o)


# ---------- icons ----------
def icon(i, size):
    rng = random.Random(i)
    body = {
        'wood': disc(10, 22, 6, '#e2c08e', rng=rng) + disc(22, 22, 6, '#e2c08e', rng=rng) + disc(16, 12, 6, '#e2c08e', rng=rng)
                + ''.join(f'<circle cx="{x}" cy="{y}" r="2.4" fill="{KRAFT_D}"/>' for x, y in ((10, 22), (22, 22), (16, 12))),
        'stone': sheet([(4, 26), (7, 13), (16, 7), (26, 11), (29, 26)], STONE_D, rng=rng) + sheet([(7, 13), (16, 7), (19, 15), (10, 19)], STONE, shadow=None, rng=rng),
        'apple': disc(16, 18, 10, TERRA, rng=rng) + disc(12, 14, 3, '#de8a68', shadow=None, rng=rng) + sheet([(16, 9), (19, 3), (24, 3), (20, 8)], MOSS, rng=rng),
        'meat': sheet([(9, 22), (8, 12), (14, 5), (24, 5), (28, 12), (26, 20), (16, 24)], '#b3503a', rng=rng) + sheet([(10, 22), (5, 27), (7, 29), (12, 24)], CREAM, rng=rng),
        'bread': sheet([(3, 24), (5, 15), (12, 10), (20, 10), (27, 15), (29, 24)], '#c98a4c', rng=rng) + ''.join(sheet([(x, 16), (x + 3, 14), (x + 4, 19)], '#f0cf98', shadow=None, rng=rng) for x in (9, 15, 21)),
        'gold': disc(16, 16, 12, MUSTARD, rng=rng) + disc(16, 16, 7.5, '#f0c766', shadow=None, rng=rng),
        'people': disc(11, 10, 4, '#e2b48c', rng=rng) + sheet([(5, 27), (7, 16), (15, 16), (17, 27)], TERRA, rng=rng) + disc(21, 12, 3.4, '#d9a67c', rng=rng) + sheet([(16, 27), (17.4, 18), (24.6, 18), (26, 27)], KRAFT_D, rng=rng),
        'smile': disc(16, 16, 12, MOSS, rng=rng) + f'<circle cx="12" cy="13" r="1.7" fill="{CHAR}"/><circle cx="20" cy="13" r="1.7" fill="{CHAR}"/><path d="M10 19q6 6 12 0" stroke="{CHAR}" stroke-width="2" fill="none" stroke-linecap="round"/>',
    }[i]
    return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{body}</svg>'


# ---------- scene ----------
def terr(x, y):
    if x <= 4 - (y > 8) and y <= 11 or (x <= 6 and y <= 3):
        return 'forest'
    if x >= 23 and y <= 4 or (x >= 26 and y <= 6):
        return 'rock'
    if x >= 26 and y >= 9:
        return 'water'
    if 7 <= x <= 18 and 10 <= y <= 15:
        return 'fertile'
    return 'grass'


def region(name, fill, shadow):
    rng = random.Random(name)
    parts = []
    for x in range(-1, 31):
        for y in range(-1, 18):
            if terr(x, y) == name:
                e = [rng.uniform(2, 10) for _ in range(4)]
                parts.append(sheet([(x * 64 - e[0], y * 64 - e[1]), (x * 64 + 64 + e[2], y * 64 - e[1]), (x * 64 + 64 + e[2], y * 64 + 64 + e[3]), (x * 64 - e[0], y * 64 + 64 + e[3])], fill, None, amp=5, rng=rng))
    flt = f' filter="url(#p-{shadow})"' if shadow else ''
    return f'<g{flt}>{"".join(parts)}</g>'


def scene(sizes):
    rng = random.Random(5)
    o = [f'<rect width="1920" height="1080" fill="{TEAL}"/>']
    o.append(''.join(f'<path d="M{f(x)} {f(y)}q8-4 16 0" stroke="{TEAL_L}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.8"/>' for x, y in ((1720, 640), (1800, 720), (1690, 820), (1840, 900), (1760, 980), (1880, 610))))
    # land sheet (everything but water) casts its shadow onto the water
    land = []
    for x in range(-1, 31):
        for y in range(-1, 18):
            if terr(x, y) != 'water':
                e = [rng.uniform(2, 12) for _ in range(4)]
                land.append(sheet([(x * 64 - e[0], y * 64 - e[1]), (x * 64 + 64 + e[2], y * 64 - e[1]), (x * 64 + 64 + e[2], y * 64 + 64 + e[3]), (x * 64 - e[0], y * 64 + 64 + e[3])], SAGE, None, amp=5, rng=rng))
    o.append(f'<g filter="url(#p-g)">{"".join(land)}</g>')
    o.append(''.join(disc(rng.uniform(0, 1660), rng.uniform(60, 1000), rng.uniform(18, 40), '#b5c385', None, ry=rng.uniform(8, 14), rng=rng) for _ in range(40)))
    o.append(region('forest', '#5b7843', 's'))
    o.append(region('fertile', KRAFT, 'g'))
    # furrows and a ripe wheat strip on the fertile sheet
    o.append(''.join(sheet([(7 * 64 + 6, y), (19 * 64 - 6, y), (19 * 64 - 6, y + 5), (7 * 64 + 6, y + 5)], KRAFT_D, None, amp=1.2, rng=rng) for y in range(10 * 64 + 14, 16 * 64, 18)))
    o.append(sheet([(8 * 64 + 10, 10 * 64 + 20), (11 * 64, 10 * 64 + 18), (11 * 64, 13 * 64), (8 * 64 + 10, 13 * 64)], MUSTARD, 's', amp=1.5, rng=rng))
    o.append(''.join(f'<path d="M{8 * 64 + 16} {y}H{11 * 64 - 6}" stroke="#c9922f" stroke-width="1.6"/>' for y in range(10 * 64 + 30, 13 * 64, 12)))
    o.append(region('rock', '#bdb6a6', 'g'))
    # paths
    for d in ('M470 400 C 620 440 760 520 928 520 C 1040 520 1150 500 1184 452', 'M928 520 C 980 600 1060 610 1150 640', 'M1184 452 C 1260 420 1360 340 1472 300'):
        o.append(f'<path d="{d}" stroke="#e6d3a8" stroke-width="20" fill="none" stroke-linecap="round" filter="url(#p-s)"/>')
    objs = []
    placed = [('keep', 832, 256, 3), ('stockpile', 1088, 192, 3), ('barracks', 600, 448, 2), ('woodcutter', 448, 256, 1), ('hunter_lodge', 320, 704, 1),
              ('hovel', 640, 128, 1), ('hovel', 704, 128, 1), ('hovel', 1280, 384, 1), ('mill', 1216, 576, 2)]
    for n, x, y, t in placed:
        w, h = sizes[n]
        objs.append((y + h, f'<use href="#f-{n}" x="{x}" y="{y}" width="{w}" height="{h}"/>'))
    blocked = [(x - 10, y + 40, x + sizes[n][0] + 10, y + sizes[n][1] + 10) for n, x, y, t in placed] + [(440, 620, 1220, 1000), (420, 380, 1480, 560)]
    for _ in range(900):
        x, y = rng.uniform(0, 1920), rng.uniform(30, 1080)
        tx, ty = int(x // 64), int(y // 64)
        t = terr(tx, ty)
        if any(a < x < c and b < y < d for a, b, c, d in blocked):
            continue
        if t == 'forest':
            objs.append((y, (pine if rng.random() < 0.35 else tree)(x, y, rng, rng.uniform(0.85, 1.2))))
        elif t == 'grass' and rng.random() < 0.05:
            objs.append((y, tree(x, y, rng, rng.uniform(0.8, 1))))
        elif t == 'grass' and rng.random() < 0.18:
            objs.append((y, tuft(x, y, rng)))
        elif t == 'rock' and rng.random() < 0.4:
            objs.append((y, boulder(x, y, rng, rng.uniform(0.7, 1.4))))
        elif t == 'water' and terr(tx - 1, ty) != 'water' and rng.random() < 0.7:
            objs.append((y, reeds(x - (x % 64) - 6, y, rng)))
    for (x, y, d, k) in ((610, 410, 'e', 'peasant'), (740, 480, 'w', 'peasant'), (996, 600, 's', 'peasant'), (1140, 772, 'n', 'peasant'), (1330, 296, 'w', 'peasant'),
                         (876, 514, 's', 'soldier'), (956, 514, 's', 'soldier'), (296, 640, 'w', 'peasant')):
        objs.append((y + 32, f'<g transform="translate({x} {y})">{figure(d, k)}</g>'))
    objs.sort(key=lambda a: a[0])
    o.append(''.join(s for _, s in objs))
    return ''.join(o)


def main():
    sizes, defs = {}, ''
    for n, fn in BUILD.items():
        w, h, body = fn()
        sizes[n] = (w, h)
        defs += f'<symbol id="f-{n}" viewBox="0 0 {w} {h}">{body}</symbol>'
    filters = (f'<filter id="p-s" x="-20%" y="-20%" width="150%" height="160%"><feDropShadow dx="1.6" dy="2.6" stdDeviation="1.2" flood-color="{SHADOW_C}" flood-opacity="0.45"/></filter>'
               f'<filter id="p-g" x="-5%" y="-5%" width="115%" height="120%"><feDropShadow dx="3" dy="4.2" stdDeviation="2.6" flood-color="{SHADOW_C}" flood-opacity="0.4"/></filter>'
               '<filter id="p-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/>'
               '<feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0 0.1  0 0 0 -1.6 1.1"/></filter>')
    sc = scene(sizes)
    defs += f'<symbol id="f-scene" viewBox="0 0 1920 1080">{sc}<rect width="1920" height="1080" filter="url(#p-grain)" opacity="0.35" style="mix-blend-mode: multiply"/></symbol>'

    def thumb(bid):
        w, h = sizes[bid]
        return f'<svg width="{f(80 * w / h)}" height="80" viewBox="0 0 {w} {h}" aria-hidden="true"><use href="#f-{bid}"/></svg>'

    theme = dict(bar=CREAM, bar_edge=f'box-shadow: 0 3px 6px rgba(42,31,23,0.28)', bar_edge_b='box-shadow: 0 -3px 6px rgba(42,31,23,0.22)', chip='#e6d8b9', chip2='#e6d8b9',
                 chip_border='', r=4, text=CHAR, muted='#6a5d4f', title=TERRA, good='#4e7a2e', accent=TERRA, on_accent='#fff8ea',
                 btn_border='none', card='#fffaf0', card_text=CHAR, card_border='none; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)', card_sel=f'2px solid {TERRA}; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=thumb, panel='#fffaf0', panel_text=CHAR, panel_muted='#6a5d4f', panel_border='box-shadow: 3px 5px 0 rgba(42,31,23,0.18), 1px 2px 6px rgba(42,31,23,0.3)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži',
                 panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.', thumb_bg=SAGE,
                 panel_thumb=thumb('barracks'), track='#ece0c6', danger=TERRA,
                 panel_rows=[('people', 'Vojáci', 60, INDIGO, '3 / 5'), ('bread', 'Chléb', 40, '#c98a4c', '4 / 10'), ('smile', 'Výcvik', 70, MOSS, '70 %')])

    def bset(names):
        out = ''
        for n in names:
            w, h = sizes[n]
            out += (f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" aria-hidden="true">'
                    f'<rect y="{h - w}" width="{w}" height="{w}" fill="#e8dfcb" stroke="#cbbf9f" stroke-dasharray="4 3"/><use href="#f-{n}" width="{w}" height="{h}"/></svg>'
                    f'<span style="font-size: 15px; font-weight: 700">{n} · {w // 64}×{w // 64} · {w}×{h}</span></div>')
        return out

    rng = random.Random(9)
    tiles = ''
    for t, c in (('grass', SAGE), ('forest', '#5b7843'), ('rock', '#bdb6a6'), ('fertile', KRAFT), ('water', TEAL)):
        tiles += f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="{c}"/></svg><span style="font-size: 14px; font-weight: 700">{t}</span></div>'
    edge_demo = ('<svg width="384" height="192" viewBox="0 0 384 192" aria-hidden="true">'
                 f'<rect width="384" height="192" fill="{TEAL}"/>'
                 + f'<g filter="url(#p-g)">{sheet([(0, 0), (250, 0), (262, 40), (246, 96), (258, 150), (240, 192), (0, 192)], SAGE, None, amp=3, rng=rng)}</g>'
                 + f'<g filter="url(#p-g)">{sheet([(0, 0), (120, 0), (132, 64), (116, 128), (124, 192), (0, 192)], "#bdb6a6", None, amp=3, rng=rng)}</g>'
                 + boulder(60, 80, rng, 1.2) + boulder(90, 150, rng, 0.9) + tree(190, 70, rng) + tuft(170, 150, rng) + tuft(210, 120, rng) + reeds(262, 120, rng)
                 + ''.join(f'<path d="M{x} 0V192M0 {x}H384" stroke="#ffffff" stroke-opacity="0.5" stroke-dasharray="3 5"/>' for x in (64, 128, 192, 256, 320))
                 + '</svg>')

    pal = [('Krémový papír', CREAM), ('Kraft', KRAFT), ('Tmavý kraft', KRAFT_D), ('Šalvěj (tráva)', SAGE), ('Mech', MOSS), ('Borovice', PINE), ('Terakota', TERRA),
           ('Hořčice', MUSTARD), ('Indigo (pán)', INDIGO), ('Břidlice', SLATE), ('Kámen', STONE), ('Uhel (otvory)', CHAR), ('Voda', TEAL)]
    units_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="24" height="32" viewBox="0 0 24 32" aria-hidden="true">{figure(d, k)}</svg>'
                        f'<svg width="72" height="96" viewBox="0 0 24 32" aria-hidden="true">{figure(d, k)}</svg><span style="font-size: 15px; font-weight: 700">{k} {d}</span></div>'
                        for k in ('peasant', 'soldier') for d in ('s', 'e', 'n', 'w'))
    icons_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{icon(i, 32)}{icon(i, 64)}<span style="font-size: 15px; font-weight: 700">{i}</span></div>' for i in ('wood', 'stone', 'apple', 'meat', 'bread', 'gold'))

    H = 3700
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>{filters}{defs}</defs></svg>
<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: {SAGE}">
  <svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Mapa z papírových vrstev: pevnost, sklad, kasárna, pole, les, skála a voda"><use href="#f-scene" width="1920" height="1080"/></svg>
  {hud(theme, icon)}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 56px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: {TERRA}">Explorace F · slug papir</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 60px; line-height: 1">Papírový řez</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Diorama z vrstev barevného papíru v našem pohledu 3/4 shora a mřížce 64 px. Každý tvar je jeden list s lehce nepravidelným řezem, listy vrhají krátký měkký stín doprava dolů (světlo zleva nahoře). Žádné obrysy, žádné přechody: hloubku dělá jen pořadí vrstev a stín. Zrno papíru je jedna vrstva přes celou scénu.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6a5d4f">Pojistky z knihovny (směr Papírový řez): stín vždy z jedné strany, žádný plastický lesk, papír s tloušťkou hrany, maximálně 4 až 5 vrstev na objekt.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta: 13 papírů</h3>
      <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px">{swatches(pal, 'box-shadow: 1px 2px 2px rgba(42,31,23,0.3)')}</div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Písmo</h3>
      <p style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 40px; line-height: 1.1; color: {TERRA}">Kasárna a mlýn</p>
      <p style="margin: 0; font-size: 15px; color: #6a5d4f">Fraunces 700, beze změny. Měkký serif sedí k papíru.</p>
      <p style="margin: 0; font-weight: 700; font-size: 28px; font-variant-numeric: tabular-nums">1 250 zlata · 14 / 20 · +3</p>
      <p style="margin: 0; font-size: 15px; color: #6a5d4f">Source Sans 3. HUD je taky papír: krémové listy se stínem, terakota pro aktivní volbu.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 16px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Budovy 1:1 ve stávajících rozměrech enginu (přesah nahoru 64 px)</h3>
    <div style="display: flex; flex-wrap: wrap; gap: 36px; align-items: flex-end">{bset(['keep', 'stockpile', 'barracks', 'mill', 'woodcutter', 'hovel', 'hunter_lodge'])}</div>
  </div>

  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén 64×64 a jak zmizí mřížka</h3>
      <div style="display: flex; gap: 18px">{tiles}</div>
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Dlaždice jsou plné listy jedné barvy, takže uvnitř oblasti mřížka není. Hranice oblastí jsou řezané hrany: vyšší vrstva (pevnina nad vodou, skála nad trávou) vrhá stín na nižší. V enginu to dělá okrajový pruh podle sousedů (autotile se 4 směry) nebo jedna maska pro celou oblast. Stromy, balvany, trsy a rákosí jsou volné decaly se svým stínem, jako teď.</p>
      {edge_demo}
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Ikony a postavy</h3>
      <div style="display: flex; gap: 24px; align-items: flex-end">{icons_row}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-end">{units_row}</div>
      <p style="margin: 0; font-size: 16px; color: #6a5d4f">Postava 24×32 jako teď, směry s, e, n, w. Chůze: papírové nohy se střídají, tělo se lehce houpe (jako loutka na špejli).</p>
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5×</h3>
      <svg width="960" height="540" viewBox="0 0 1920 1080" role="img" aria-label="Mapa v polovičním měřítku" style="border-radius: 4px"><use href="#f-scene" width="1920" height="1080"/></svg>
    </div>
    <div style="display: flex; flex-direction: column; gap: 16px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> vysoký a hlavně vlastní. Na první pohled jiná hra než ostatní hradní budovatelky, hravá, ale s rukopisem.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> velmi dobrá. Plné barvy bez kreseb uvnitř, siluety čisté, stíny oddělí vrstvy i v 0,5×.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nízká. Tvar = pár polygonů s nepravidelným řezem, žádné textury kromě jednoho zrna. Generátor zvládne celé sady.</p>
      <p style="margin: 0"><strong>Implementace:</strong> snadná. Stejný pohled, mřížka i rozměry spritů jako teď. Stín a zrno jde zapéct do SVG (pak je to jen další sada pro use-sprites) nebo dělat v Phaseru (drop shadow pipeline, jedna noise textura). Nové je jen okrajové autotile pro hrany oblastí.</p>
      <p style="margin: 0"><strong>Riziko nekonzistence:</strong> nízké, pravidla jsou krátká: 13 papírů, jeden stín, max 5 vrstev, řez s amplitudou 0,7 px. Hlídat: stín z jedné strany, žádné přechody.</p>
      <p style="margin: 0"><strong>Doporučení:</strong> F. Dá největší skok v dojmu za nejmenší cenu a riziko, a jde rovnou do enginu. Axonometrie je impozantnější, ale chce nový renderer na několik dní.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {H}px; position: relative; overflow: hidden; background: #efe6d2; color: {CHAR}'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace F: Papírový řez', root, body, H))
    print('papir ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
