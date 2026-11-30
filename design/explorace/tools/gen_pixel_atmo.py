"""Exploration G3: Pixel art atmosférický. Generative pixel art at 32 px per tile shown x2 (nearest neighbour) on the
64 px grid, 3/4 top-down. No outlines; shading by ordered (Bayer) dithering, meadow flower noise, drifting cloud shadows
as a dithered overlay, light airy palette. Seeded kit: variety for free.

Renders PNG images with PIL (they are uploaded as artboard assets). Usage: python3 design/explorace/tools/gen_pixel_atmo.py <outdir>
"""
import math
import os
import random
import sys
from PIL import Image

OUTDIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/g3'
os.makedirs(OUTDIR, exist_ok=True)

PAL = {
    'g0': '#7fa660', 'g1': '#93bb6c', 'g2': '#a9cf7b', 'g3': '#c3e08e',          # meadow greens, dark to light
    'f0': '#4f8456', 'f1': '#619a5f', 'f2': '#7cb469', 'f3': '#a3d27f',          # tree canopy
    'fl_y': '#f6e27a', 'fl_p': '#f3a9bd', 'fl_v': '#b6a8ef', 'fl_w': '#fbf8ef', 'fl_o': '#f4b56c', 'fl_b': '#9fd2f0',
    's0': '#c49764', 's1': '#d9b07a', 'w0': '#e3be63', 'w1': '#f0d47e',          # soil, wheat
    'st0': '#b4a998', 'st1': '#cfc6b7', 'st2': '#ebe4d8',                         # stone
    'wd0': '#a8744a', 'wd1': '#c9925a',                                            # wood
    'r0': '#c9695a', 'r1': '#e8876c', 'r2': '#f3a786',                             # coral roofs
    'b0': '#7189b0', 'b1': '#8fa9cb',                                              # blue slate
    'pl': '#fbf3e4', 'pl0': '#e9dcc6',                                             # plaster
    'wa0': '#5aa8c4', 'wa1': '#7cc4d8', 'wa2': '#b4e2ec',                          # water
    'lord': '#5a7fd0', 'gold': '#f2c45a', 'skin': '#f2c6a0', 'hair': '#8a6a50', 'dark': '#5c4a4a',
}
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def rgb(k):
    h = PAL[k].lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def dith(x, y, t):
    """True when the ordered-dither threshold at (x, y) is below t (0..1)."""
    return BAYER[y % 4][x % 4] / 16 < t


def vnoise(seed, scale):
    """Smooth value noise in 0..1."""
    rng = random.Random(seed)
    cache = {}

    def lat(i, j):
        if (i, j) not in cache:
            cache[(i, j)] = random.Random(f'{seed}:{i}:{j}').random()
        return cache[(i, j)]

    def n(x, y):
        x, y = x / scale, y / scale
        i, j = math.floor(x), math.floor(y)
        fx, fy = x - i, y - j
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = lat(i, j) + (lat(i + 1, j) - lat(i, j)) * fx
        b = lat(i, j + 1) + (lat(i + 1, j + 1) - lat(i, j + 1)) * fx
        return a + (b - a) * fy
    return n


class Px:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.p = {}

    def set(self, x, y, k):
        if 0 <= x < self.w and 0 <= y < self.h and k:
            self.p[(x, y)] = k

    def get(self, x, y):
        return self.p.get((x, y))

    def blit(self, o, ox, oy):
        for (x, y), k in o.p.items():
            self.set(x + ox, y + oy, k)

    def image(self, scale=1, bg=None):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0) if bg is None else bg)
        px = im.load()
        for (x, y), k in self.p.items():
            px[x, y] = rgb(k) + (255,) if isinstance(k, str) else k
        if scale != 1:
            im = im.resize((self.w * scale, self.h * scale), Image.NEAREST)
        return im


# ---------- kit ----------
def wall(g, x, y, w, h, mat):
    """Wall lit from the left: three tones blended by dithering across the width, darker foot."""
    tones = {'plaster': ('pl', 'pl0', 'st1'), 'stone': ('st2', 'st1', 'st0'), 'wood': ('wd1', 'wd1', 'wd0')}[mat]
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            t = (xx - x) / max(1, w - 1)
            k = tones[0] if not dith(xx, yy, t * 1.6) else (tones[1] if not dith(xx, yy, (t - 0.55) * 2.4) else tones[2])
            if yy >= y + h - 2 and dith(xx, yy, 0.5):
                k = tones[2]
            g.set(xx, yy, k)


def roof(g, x, yb, w, h, kind, hip=0):
    tones = {'coral': ('r2', 'r1', 'r0'), 'slate': ('b1', 'b1', 'b0'), 'thatch': ('w1', 'w0', 's0'), 'moss': ('f3', 'f2', 'f1')}[kind]
    for i in range(h):
        y = yb - 1 - i
        inset = round(i * (w / 2) / h) if not hip else min(i, hip)
        x0, x1 = x - 1 + inset, x + w + 1 - inset
        for xx in range(x0, x1):
            t = (xx - x0) / max(1, x1 - x0 - 1)
            k = tones[0] if not dith(xx, y, t * 1.5) else (tones[1] if not dith(xx, y, (t - 0.5) * 2.5) else tones[2])
            g.set(xx, y, k)
    for xx in range(x - 1, x + w + 1):
        if dith(xx, yb - 1, 0.6):
            g.set(xx, yb - 1, tones[2])


def soft_shadow(g, x, yb, w, h=3):
    """Dithered contact shadow to the lower right: darkens whatever ground lies there later (marker colour)."""
    for yy in range(yb, yb + h):
        for xx in range(x + 2, x + w + 3 + (yb + h - yy)):
            if dith(xx, yy, 0.5 - (yy - yb) * 0.12) and (xx, yy) not in g.p:
                g.set(xx, yy, 'SH')


def door(g, cx, yb, w=4, h=6):
    for yy in range(yb - h, yb):
        for xx in range(cx - w // 2, cx - w // 2 + w):
            g.set(xx, yy, 'dark' if (xx, yy) != (cx - w // 2 + w - 1, yb - h // 2) else 'gold')


def window(g, x, y, lit=True):
    for yy in range(y, y + 3):
        for xx in range(x, x + 3):
            g.set(xx, yy, 'gold' if lit and yy == y + 2 else 'b0')


def smoke(g, x, y, rng):
    for i in range(rng.randint(3, 6)):
        cx, cy = x + int(math.sin(i) * 2) + i // 2, y - i * 3
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                if dith(cx + dx, cy + dy, 0.6 - i * 0.08):
                    g.set(cx + dx, cy + dy, 'fl_w')


def flowers_box(g, x, y, rng, n=4):
    for i in range(n):
        g.set(x + i, y, rng.choice(['fl_p', 'fl_y', 'fl_o', 'fl_v']))


# ---------- generators (32 px per tile) ----------
def hovel(seed):
    rng = random.Random(f'h{seed}')
    g = Px(32, 64)
    w = rng.randint(18, 22)
    x = (32 - w) // 2
    h = rng.randint(10, 13)
    yb = 60
    soft_shadow(g, x, yb, w)
    wall(g, x, yb - h, w, h, rng.choice(['plaster', 'plaster', 'wood', 'stone']))
    roof(g, x, yb - h, w, rng.randint(10, 13), rng.choice(['thatch', 'coral', 'thatch', 'moss']))
    door(g, 16, yb, 4, 6)
    if rng.random() < 0.8:
        window(g, x + 2, yb - h + 3)
        if rng.random() < 0.6:
            flowers_box(g, x + 2, yb - h + 6, rng)
    if rng.random() < 0.6:
        cx = x + w - 5
        for yy in range(yb - h - 12, yb - h - 4):
            g.set(cx, yy, 'st1')
            g.set(cx + 1, yy, 'st0')
        smoke(g, cx, yb - h - 14, rng)
    if rng.random() < 0.5:
        for i in range(4):
            g.set(x + w + 2 + i % 2, yb - 1 - i // 2, 'wd1' if i % 2 else 'wd0')
    return g


def tree(seed, small=False):
    rng = random.Random(f't{seed}')
    g = Px(40, 48)
    r = rng.randint(6, 8) if small else rng.randint(9, 13)
    cx, base = 20, 46
    cy = base - 6 - r
    for yy in range(base, base + 2):
        for xx in range(cx - r + 2, cx + r + 4):
            if dith(xx, yy, 0.45):
                g.set(xx, yy, 'SH')
    for yy in range(cy + r - 2, base):
        g.set(cx, yy, 'wd0')
        g.set(cx - 1, yy, 'wd1')
    wob = [rng.uniform(-1.2, 1.2) for _ in range(16)]
    for y in range(-r - 2, r + 2):
        for x in range(-r - 2, r + 2):
            a = math.atan2(y, x)
            rr = r + wob[int((a + math.pi) / (2 * math.pi) * 16) % 16]
            d = math.hypot(x, y)
            if d > rr:
                continue
            lit = (-x - y) / (2 * r) + 0.5 - d / (3 * r)
            k = 'f3' if dith(cx + x, cy + y, lit - 0.45) else ('f2' if dith(cx + x, cy + y, lit + 0.05) else ('f1' if dith(cx + x, cy + y, lit + 0.45) else 'f0'))
            g.set(cx + x, cy + y, k)
    if rng.random() < 0.3:
        for _ in range(4):
            g.set(cx + rng.randint(-r // 2, r // 2), cy + rng.randint(-r // 2, r // 2), rng.choice(['fl_p', 'fl_w']))
    return g


def keep(seed):
    rng = random.Random(f'k{seed}')
    g = Px(96, 128)
    yb = 124
    roofk = rng.choice(['slate', 'slate', 'coral'])
    soft_shadow(g, 14, yb, 70, 4)
    wall(g, 16, yb - 30, 64, 30, 'stone')
    for xx in range(16, 80, 4):
        for yy in range(yb - 33, yb - 30):
            g.set(xx, yy, 'st2')
            g.set(xx + 1, yy, 'st1')
    th = rng.randint(52, 64)
    tw = rng.choice([24, 26, 28])
    tx = 48 - tw // 2
    wall(g, tx, yb - th, tw, th - 30, 'stone')
    if rng.random() < 0.6:
        roof(g, tx, yb - th, tw, rng.randint(14, 18), roofk, hip=rng.choice([0, 8]))
    else:
        for xx in range(tx, tx + tw, 4):
            for yy in range(yb - th - 3, yb - th):
                g.set(xx, yy, 'st2')
                g.set(xx + 1, yy, 'st1')
    window(g, 46, yb - th + 10, rng.random() < 0.6)
    for x0 in (6, 74):
        h2 = rng.randint(42, 52)
        wall(g, x0, yb - h2, 16, h2, 'stone')
        if rng.random() < 0.7:
            for i in range(14):
                hw = round(9 * (1 - i / 14))
                for xx in range(x0 + 8 - hw, x0 + 8 + hw + 1):
                    t = (xx - (x0 + 8 - hw)) / max(1, 2 * hw)
                    g.set(xx, yb - h2 - 1 - i, ('b1' if roofk == 'slate' else 'r2') if not dith(xx, i, t * 1.6) else ('b0' if roofk == 'slate' else 'r0'))
        window(g, x0 + 6, yb - h2 + 10, False)
    door(g, 48, yb, 10, 14)
    fx, fy = 48, yb - th - 20
    for yy in range(fy, fy + 12):
        g.set(fx, yy, 'dark')
    for yy in range(fy, fy + 4):
        for xx in range(fx + 1, fx + 7):
            g.set(xx, yy, 'lord' if yy != fy + 2 else 'gold')
    return g


def simple_building(seed, w, h, mat, rk, n=1, extra=None):
    rng = random.Random(seed)
    W = n * 32
    g = Px(W, n * 32 + 32)
    x = (W - w) // 2
    yb = n * 32 + 28
    soft_shadow(g, x, yb, w)
    wall(g, x, yb - h, w, h, mat)
    roof(g, x, yb - h, w, rng.randint(10, 14), rk, hip=4 if w > 30 else 0)
    door(g, W // 2, yb, 4, 7)
    window(g, x + 3, yb - h + 4)
    if extra:
        extra(g, x, yb, w, h, rng)
    return g


def mill():
    def sails(g, x, yb, w, h, rng):
        cx, cy = 32, yb - h - 14
        for dx, dy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
            for i in range(2, 22):
                g.set(cx + dx * i, cy + dy * i, 'wd0')
                if i > 7:
                    g.set(cx + dx * i + dx, cy + dy * i, 'pl')
                    g.set(cx + dx * i + 2 * dx, cy + dy * i, 'pl0' if dith(i, 0, 0.5) else 'pl')
        g.set(cx, cy, 'dark')
    return simple_building('mill', 18, 34, 'plaster', 'coral', 2, sails)


def barracks():
    def tower(g, x, yb, w, h, rng):
        wall(g, 44, yb - 52, 16, 52, 'stone')
        for xx in range(44, 60, 4):
            g.set(xx, yb - 53, 'st2')
            g.set(xx + 1, yb - 53, 'st1')
        for yy in range(yb - 66, yb - 54):
            g.set(52, yy, 'dark')
        for yy in range(yb - 66, yb - 62):
            for xx in range(53, 59):
                g.set(xx, yy, 'lord')
    return simple_building('bar', 36, 20, 'stone', 'slate', 2, tower)


def woodcutter():
    def pile(g, x, yb, w, h, rng):
        for i in range(10):
            g.set(x + w + 1 + i % 5, yb - 1 - i // 5 * 2, 'wd1' if i % 2 else 's0')
    return simple_building('wc', 18, 11, 'wood', 'coral', 1, pile)


def hunter_lodge():
    def antler(g, x, yb, w, h, rng):
        for p in ((14, yb - h - 12), (13, yb - h - 13), (18, yb - h - 12), (19, yb - h - 13)):
            g.set(*p, 'pl')
    return simple_building('hl', 18, 11, 'wood', 'moss', 1, antler)


def stockpile():
    g = Px(96, 128)
    rng = random.Random(9)
    for y in range(44, 122):
        for x in range(6, 90):
            g.set(x, y, 's1' if not dith(x, y, 0.2) else 's0')
    wall(g, 12, 46, 40, 14, 'wood')
    roof(g, 12, 46, 40, 10, 'coral', hip=6)
    for i in range(6):
        for x in range(18, 44 - i * 3):
            g.set(x, 84 - i * 3, 'wd1' if x % 3 else 's0')
            g.set(x, 85 - i * 3, 'wd0')
    for (x, y) in ((60, 80), (68, 80), (64, 75), (72, 86)):
        for yy in range(y, y + 6):
            for xx in range(x, x + 6):
                g.set(xx, yy, 'st2' if xx - x + yy - y < 4 else ('st1' if xx - x + yy - y < 8 else 'st0'))
    for x in range(6, 90):
        if not 40 <= x <= 54:
            g.set(x, 121, 'wd0')
            if x % 6 == 0:
                for yy in range(117, 121):
                    g.set(x, yy, 'wd1')
    return g


def field():
    g = Px(96, 128)
    for y in range(40, 124):
        for x in range(4, 92):
            g.set(x, y, 's1' if (y // 3) % 2 else ('s0' if dith(x, y, 0.5) else 's1'))
    for y in range(44, 76):
        for x in range(8, 52):
            g.set(x, y, 'w1' if not dith(x, y, (y - 44) / 40) else 'w0')
    h2 = simple_building('fh', 20, 11, 'plaster', 'thatch', 1)
    g.blit(h2, 60, 40)
    return g


def boulder(seed):
    rng = random.Random(f'b{seed}')
    g = Px(24, 16)
    w, h = rng.randint(12, 18), rng.randint(7, 10)
    x0 = (24 - w) // 2
    for y in range(h):
        for x in range(w):
            if (x - w / 2) ** 2 / (w / 2) ** 2 + (y - h / 2) ** 2 / (h / 2) ** 2 <= 1:
                lit = 1 - (x / w + y / h) / 2
                k = 'st2' if dith(x, y, lit - 0.35) else ('st1' if dith(x, y, lit + 0.2) else 'st0')
                g.set(x0 + x, 14 - h + y, k)
    for x in range(x0 + 2, x0 + w + 3):
        if dith(x, 15, 0.5):
            g.set(x, 15, 'SH')
    if rng.random() < 0.6:
        g.set(x0 + 3, 14 - h + 2, 'g2')
        g.set(x0 + 4, 14 - h + 2, 'g1')
    return g


# ---------- terrain ----------
def terr(tx, ty):
    if tx <= 4 - (ty > 8) and ty <= 11 or (tx <= 6 and ty <= 3):
        return 'forest'
    if tx >= 23 and ty <= 4 or (tx >= 26 and ty <= 6):
        return 'rock'
    if tx >= 26 and ty >= 9:
        return 'water'
    return 'grass'


def ground(w, h, seed=1, tile=32, ox=0, oy=0):
    g = Px(w, h)
    n1, n2 = vnoise(seed, 40), vnoise(seed + 7, 9)
    rng = random.Random(seed)
    flowers = ['fl_y', 'fl_p', 'fl_v', 'fl_w', 'fl_o', 'fl_b']
    for y in range(h):
        for x in range(w):
            jx = x + (n2(x, y) - 0.5) * 18
            jy = y + (n2(x + 99, y) - 0.5) * 18
            t = terr(int(jx // tile) + ox, int(jy // tile) + oy)
            v = n1(x, y) * 0.7 + n2(x, y) * 0.3
            if t == 'grass':
                k = 'g3' if dith(x, y, v - 0.45) else ('g2' if dith(x, y, v + 0.1) else ('g1' if dith(x, y, v + 0.55) else 'g0'))
                if rng.random() < 0.012 + 0.03 * max(0, n1(x + 300, y) - 0.6):
                    k = rng.choice(flowers)
            elif t == 'forest':
                k = 'f1' if dith(x, y, v) else 'f0'
            elif t == 'rock':
                k = 'st1' if dith(x, y, v + 0.2) else ('st0' if dith(x, y, 0.5) else 'st1')
                if rng.random() < 0.01:
                    k = 'g2'
            else:
                k = 'wa1' if dith(x, y, v) else 'wa0'
                if rng.random() < 0.004:
                    k = 'wa2'
            g.set(x, y, k)
    return g


def resolve_shadow(g):
    """Replace shadow markers by a darker tone of whatever is under them (dithered translucency)."""
    darker = {'g3': 'g2', 'g2': 'g1', 'g1': 'g0', 'g0': 'f0', 's1': 's0', 's0': 'wd0', 'st2': 'st1', 'st1': 'st0', 'st0': 'dark', 'w1': 'w0', 'w0': 's0',
              'wa1': 'wa0', 'wa0': 'b0', 'f1': 'f0', 'f2': 'f1', 'f3': 'f2'}
    return darker


def main():
    TW, THt = 30, 17
    W, H = TW * 32, THt * 32
    base = ground(W, H)
    darker = resolve_shadow(base)
    rng = random.Random(4)
    objs = []
    placed = [(keep(1), 13, 4, 3), (stockpile(), 17, 3, 3), (barracks(), 9, 7, 2), (woodcutter(), 7, 4, 1), (hunter_lodge(), 5, 11, 1),
              (hovel(2), 10, 2, 1), (hovel(5), 11, 2, 1), (hovel(7), 20, 6, 1), (mill(), 19, 9, 2), (field(), 9, 10, 3), (field(), 12, 10, 3)]
    occ = set()
    for g, tx, ty, n in placed:
        objs.append(((ty + n) * 32, g, tx * 32, (ty + n) * 32 - g.h))
        for a in range(tx, tx + n):
            for b in range(ty - 1, ty + n):
                occ.add((a, b))
    for i in range(700):
        x, y = rng.randint(0, W - 1), rng.randint(8, H - 1)
        t = terr(x // 32, y // 32)
        if (x // 32, y // 32) in occ:
            continue
        if t == 'forest':
            objs.append((y, tree(i, small=rng.random() < 0.3), x - 20, y - 46))
        elif t == 'grass' and rng.random() < 0.04:
            objs.append((y, tree(i), x - 20, y - 46))
        elif t == 'rock' and rng.random() < 0.4:
            objs.append((y, boulder(i), x - 12, y - 15))
    for t in range(0, 1400):
        x = 236 + t * 0.26
        y = 200 + 20 * math.sin(x / 60)
        for k in range(-3, 4):
            if (int(x) // 32, int(y + k) // 32) not in occ:
                base.set(int(x), int(y + k), 's1' if abs(k) < 3 or dith(int(x), int(y + k), 0.5) else None)
    units = [('peasant', 'e', 0, 280, 208), ('peasant', 'w', 1, 360, 224), ('peasant', 's', 0, 500, 266), ('peasant', 'n', 1, 568, 380), ('peasant', 'e', 1, 660, 140),
             ('soldier', 's', 0, 436, 250), ('soldier', 's', 1, 476, 250), ('peasant', 'w', 0, 148, 372)]
    for kind, d, fr, x, y in units:
        objs.append((y + 16, unit(kind, d, fr), x, y))
    objs.sort(key=lambda o: o[0])
    for _, g, x, y in objs:
        for (px, py), k in g.p.items():
            X, Y = px + x, py + y
            if k == 'SH':
                under = base.get(X, Y)
                if under:
                    base.set(X, Y, darker.get(under, under))
            else:
                base.set(X, Y, k)
    # drifting cloud shadows: big soft blobs darken the map through a sparse dither
    cn = vnoise(77, 120)
    for y in range(H):
        for x in range(W):
            c = cn(x + y * 0.4, y)
            if c > 0.62 and dith(x, y, min(0.5, (c - 0.62) * 3)):
                k = base.get(x, y)
                if k:
                    base.set(x, y, darker.get(k, k))
    base.image(2).save(os.path.join(OUTDIR, 'g3_scene.png'))
    base.image(1).save(os.path.join(OUTDIR, 'g3_half.png'))
    base.image(2).crop((0, 0, 1440, 920)).resize((720, 460), Image.NEAREST).save(os.path.join(OUTDIR, 'g3_thumb.png'))

    # seeds rows
    for name, fn, sc, cw, ch in (('hovel', hovel, 3, 32, 64), ('tree', tree, 3, 40, 48), ('keep', keep, 2, 96, 128)):
        strip = Px(cw * 8 + 7 * 6, ch)
        for i in range(8):
            g = fn(i + 1)
            bg = ground(cw, ch, seed=50 + i, ox=12, oy=13)
            for (px, py), k in g.p.items():
                if k == 'SH':
                    u = bg.get(px, py)
                    bg.set(px, py, darker.get(u, u))
                else:
                    bg.set(px, py, k)
            strip.blit(bg, i * (cw + 6), 0)
        strip.image(sc, bg=(241, 235, 222, 255)).save(os.path.join(OUTDIR, f'g3_seeds_{name}.png'))
    # kit diagram
    kit = Px(300, 70)
    wall(kit, 4, 20, 30, 20, 'plaster')
    wall(kit, 44, 20, 30, 20, 'stone')
    wall(kit, 84, 20, 30, 20, 'wood')
    roof(kit, 128, 42, 30, 16, 'coral')
    roof(kit, 172, 42, 30, 16, 'slate', hip=8)
    roof(kit, 216, 42, 30, 16, 'thatch')
    roof(kit, 260, 42, 30, 16, 'moss')
    door(kit, 20, 66, 4, 6)
    window(kit, 40, 58)
    smoke(kit, 70, 66, random.Random(1))
    flowers_box(kit, 90, 62, random.Random(2), 6)
    kit.image(3, bg=(232, 225, 210, 255)).save(os.path.join(OUTDIR, 'g3_kit.png'))
    dith_demo = Px(64, 16)
    for x in range(64):
        for y in range(16):
            dith_demo.set(x, y, 'r2' if not dith(x, y, x / 63) else 'r0')
    dith_demo.image(6).save(os.path.join(OUTDIR, 'g3_dither.png'))
    # terrain demo
    td = ground(320, 128, seed=3, ox=2, oy=6)
    for i, (x, y) in enumerate(((60, 70), (90, 100), (40, 110))):
        g = tree(i + 30, small=i == 2)
        for (px, py), k in g.p.items():
            X, Y = px + x - 20, py + y - 46
            if k == 'SH':
                u = td.get(X, Y)
                td.set(X, Y, darker.get(u, u))
            else:
                td.set(X, Y, k)
    td.image(3).save(os.path.join(OUTDIR, 'g3_terrain.png'))
    # units and icons
    us = Px(16 * 16 + 15 * 2, 16)
    i = 0
    for kind in ('peasant', 'soldier'):
        for d in ('s', 'e', 'n', 'w'):
            for fr in (0, 1):
                us.blit(unit(kind, d, fr), i * 18, 0)
                i += 1
    us.image(6, bg=(169, 207, 123, 255)).save(os.path.join(OUTDIR, 'g3_units.png'))
    ic = Px(6 * 16 + 5 * 4, 16)
    for j, nm in enumerate(('wood', 'stone', 'apple', 'meat', 'bread', 'gold')):
        ic.blit(icon(nm), j * 20, 0)
    ic.image(4).save(os.path.join(OUTDIR, 'g3_icons.png'))
    print('g3 ok')


def unit(kind, d, fr):
    g = Px(16, 16)
    body = {'peasant': ('fl_o', 's0'), 'soldier': ('lord', 'b0')}[kind]
    b = -1 if fr == 1 else 0
    for x, y in ((6, 15), (6, 14), (9, 15 if fr == 0 else 14), (9, 14 if fr == 0 else 13)):
        g.set(x, y, 'dark')
    for y in range(7 + b, 14 + b):
        for x in range(5, 11):
            g.set(x, y, body[0] if not dith(x, y, (x - 5) / 6) else body[1])
    hx = {'s': 6, 'n': 6, 'e': 7, 'w': 5}[d]
    for y in range(2 + b, 7 + b):
        for x in range(hx, hx + 4):
            g.set(x, y, 'skin' if d != 'n' else ('hair' if kind == 'peasant' else 'st1'))
    for x in range(hx, hx + 4):
        g.set(x, 1 + b, 'pl' if kind == 'peasant' else 'st1')
        g.set(x, 2 + b, 'pl' if kind == 'peasant' else 'st0')
    if d == 's':
        g.set(hx + 1, 4 + b, 'dark')
        g.set(hx + 2, 4 + b, 'dark')
    elif d == 'e':
        g.set(hx + 3, 4 + b, 'dark')
    elif d == 'w':
        g.set(hx, 4 + b, 'dark')
    if kind == 'soldier':
        sx = {'s': 3, 'n': 12, 'e': 12, 'w': 3}[d]
        for y in range(0, 15):
            g.set(sx, y + b, 'wd0')
        g.set(sx, b, 'st2')
    return g


def icon(name):
    g = Px(16, 16)
    if name == 'wood':
        for y in range(8, 12):
            for x in range(2, 13):
                g.set(x, y, 'wd1' if not dith(x, y, (y - 8) / 4) else 'wd0')
        for y in range(4, 8):
            for x in range(4, 14):
                g.set(x, y, 'wd1' if not dith(x, y, 0.6) else 'wd0')
        g.set(13, 9, 's1')
        g.set(13, 5, 's1')
    elif name == 'stone':
        for y in range(5, 13):
            for x in range(3, 13):
                if (x - 8) ** 2 / 25 + (y - 9) ** 2 / 16 <= 1:
                    g.set(x, y, 'st2' if not dith(x, y, (x + y - 8) / 14) else ('st1' if not dith(x, y, (x + y - 12) / 10) else 'st0'))
    elif name == 'apple':
        for y in range(5, 14):
            for x in range(3, 13):
                if (x - 8) ** 2 + (y - 9) ** 2 <= 20:
                    g.set(x, y, 'r2' if not dith(x, y, (x + y - 8) / 12) else ('r1' if not dith(x, y, (x + y - 12) / 10) else 'r0'))
        g.set(8, 4, 'wd0')
        g.set(9, 3, 'f2')
        g.set(10, 3, 'f2')
    elif name == 'meat':
        for y in range(3, 11):
            for x in range(6, 14):
                if (x - 10) ** 2 + (y - 7) ** 2 <= 14:
                    g.set(x, y, 'r1' if not dith(x, y, (x + y - 10) / 12) else 'r0')
        for i in range(4):
            g.set(5 - i, 10 + i, 'pl')
    elif name == 'bread':
        for y in range(6, 12):
            for x in range(2, 14):
                if (x - 8) ** 2 / 36 + (y - 10) ** 2 / 16 <= 1:
                    g.set(x, y, 'w1' if not dith(x, y, (x + y - 10) / 14) else 's0')
        for x in (5, 8, 11):
            g.set(x, 8, 'pl')
    elif name == 'gold':
        for y in range(2, 14):
            for x in range(2, 14):
                if (x - 8) ** 2 + (y - 8) ** 2 <= 30:
                    g.set(x, y, 'gold' if not dith(x, y, (x + y - 10) / 12) else 'w0')
        g.set(6, 6, 'fl_w')
    return g


if __name__ == '__main__':
    main()
