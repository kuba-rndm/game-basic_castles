"""Exploration G4: Pixel art snový. G3's generative kit with hue-shifted 5 to 7 shade ramps (shadows blue and purple,
highlights warm yellow), light as map features (diagonal light shafts, cloud shadows, glow pools, mist) and a time-of-day
grade (morning, noon, night with lanterns, moonlit meadow and fireflies). 32 px per tile shown x2, 3/4 view, no outlines.

Renders PNGs with PIL. Usage: python3 design/explorace/tools/gen_pixel_dream.py <outdir>
"""
import math
import os
import random
import sys
from PIL import Image
from gen_pixel_atmo import dith, vnoise

OUTDIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/g4'
os.makedirs(OUTDIR, exist_ok=True)


def h2(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


RAMP = {
    'grass': ['#1d4f5c', '#246f5e', '#2f9156', '#4fb04b', '#83cd45', '#bfe352', '#f1f28a'],
    'crown': ['#163a4f', '#1d5a57', '#277a50', '#3f9a46', '#6bbb43', '#a3d855'],
    'soil': ['#4f3a5c', '#7f5560', '#b07a5c', '#d6a46a', '#f0ca8a'],
    'wheat': ['#8f5f3c', '#c08f3a', '#e6bd48', '#f5df78', '#fff4b4'],
    'wall': ['#6a6690', '#9893b6', '#c4bfd2', '#e8e1dc', '#fff7e8'],
    'wood': ['#46344f', '#77484c', '#a7674b', '#d08f50', '#edb96c'],
    'red': ['#552a50', '#8b2f46', '#c6403f', '#ec6a45', '#ffa262'],
    'slate': ['#2c335e', '#41508a', '#5c77b0', '#88a6d6', '#c6daf2'],
    'thatch': ['#8f5f3c', '#c08f3a', '#e6bd48', '#f5df78', '#fff4b4'],
    'moss': ['#163a4f', '#277a50', '#4fb04b', '#83cd45', '#c8e86a'],
    'water': ['#1a4f8a', '#1c86b4', '#2bbcd6', '#7ee4ec', '#ffffff'],
    'stone': ['#4f4f78', '#7d7b9c', '#aaa6bc', '#d4cfd8', '#f6f1ea'],
    'path': ['#7f6a78', '#b39a8a', '#d9c0a0', '#f0dcb8'],
}
FLOWERS = ['#ff8fc4', '#6fb6ff', '#ffe25a', '#ffffff', '#ff9a6a', '#c79cff']
SKIN, DOOR, LORD, GOLD, WIN = h2('#ffd2aa'), h2('#3a2a4a'), h2('#3f6fe0'), h2('#ffd25a'), h2('#ffe08a')
RAMP = {k: [h2(c) for c in v] for k, v in RAMP.items()}
FLOWERS = [h2(c) for c in FLOWERS]


def shade(r, v, x, y):
    """Pick from a ramp by value 0..1 with ordered dithering between neighbouring shades."""
    ramp = RAMP[r]
    v = max(0.0, min(0.999, v))
    p = v * (len(ramp) - 1)
    i = int(p)
    return ramp[min(i + 1, len(ramp) - 1)] if dith(x, y, p - i) else ramp[i]


class Px:
    def __init__(self, w, h):
        self.w, self.h, self.p = w, h, {}
        self.emit = []      # (x, y, radius, strength) warm light sources
        self.windows = set()

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.p[(x, y)] = c


# ---------- kit ----------
def wall(g, x, y, w, h, r):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            v = 0.85 - 0.6 * (xx - x) / max(1, w - 1) - (0.15 if yy >= y + h - 2 else 0)
            g.set(xx, yy, shade(r, v, xx, yy))


def roof(g, x, yb, w, h, r, hip=0):
    for i in range(h):
        y = yb - 1 - i
        inset = round(i * (w / 2) / h) if not hip else min(i, hip)
        x0, x1 = x - 1 + inset, x + w + 1 - inset
        for xx in range(x0, x1):
            t = (xx - x0) / max(1, x1 - x0 - 1)
            v = 0.85 - 0.65 * t + 0.1 * (i / h)
            g.set(xx, y, shade(r, v, xx, y))
        g.set(x0, y, RAMP[r][-1])             # warm rim light on the lit edge
    for xx in range(x - 1, x + w + 1):
        g.set(xx, yb - 1, shade(r, 0.15, xx, yb - 1))


def window(g, x, y):
    for yy in range(y, y + 3):
        for xx in range(x, x + 3):
            g.set(xx, yy, WIN if yy == y + 2 or xx == x + 1 else RAMP['slate'][1])
            g.windows.add((xx, yy))
    g.emit.append((x + 1, y + 1, 14, 0.6))


def door(g, cx, yb, w=4, h=6):
    for yy in range(yb - h, yb):
        for xx in range(cx - w // 2, cx - w // 2 + w):
            g.set(xx, yy, DOOR)
    g.set(cx + w // 2 + 1, yb - h + 1, GOLD)
    g.emit.append((cx + w // 2 + 1, yb - h + 1, 22, 0.8))


def smoke(g, x, y, rng):
    for i in range(rng.randint(4, 7)):
        cx, cy = x + int(math.sin(i * 0.9) * 2) + i // 2, y - i * 3
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                if dith(cx + dx, cy + dy, 0.65 - i * 0.08):
                    g.set(cx + dx, cy + dy, RAMP['stone'][3 if i < 3 else 4])


def shadow_marks(g, x, yb, w):
    for yy in range(yb, yb + 3):
        for xx in range(x + 2, x + w + 3 + (yb + 3 - yy)):
            if dith(xx, yy, 0.55 - (yy - yb) * 0.15) and (xx, yy) not in g.p:
                g.set(xx, yy, 'SH')


def hovel(seed):
    rng = random.Random(f'h{seed}')
    g = Px(32, 64)
    w, h, yb = rng.randint(18, 22), rng.randint(10, 13), 60
    x = (32 - w) // 2
    shadow_marks(g, x, yb, w)
    wall(g, x, yb - h, w, h, rng.choice(['wall', 'wall', 'wood']))
    roof(g, x, yb - h, w, rng.randint(10, 13), rng.choice(['thatch', 'red', 'thatch', 'moss', 'red']))
    door(g, 16, yb)
    window(g, x + 2, yb - h + 3)
    if rng.random() < 0.6:
        for i in range(4):
            g.set(x + 2 + i, yb - h + 6, rng.choice(FLOWERS))
    if rng.random() < 0.65:
        cx = x + w - 5
        for yy in range(yb - h - 12, yb - h - 4):
            g.set(cx, yy, RAMP['stone'][3])
            g.set(cx + 1, yy, RAMP['stone'][1])
        smoke(g, cx, yb - h - 14, rng)
    return g


def tree(seed, small=False):
    rng = random.Random(f't{seed}')
    g = Px(40, 48)
    r = rng.randint(6, 8) if small else rng.randint(9, 13)
    cx, base = 20, 46
    cy = base - 6 - r
    for yy in range(base, base + 3):
        for xx in range(cx - r + 3, cx + r + 5):
            if dith(xx, yy, 0.5):
                g.set(xx, yy, 'SH')
    for yy in range(cy + r - 2, base):
        g.set(cx, yy, RAMP['wood'][1])
        g.set(cx - 1, yy, RAMP['wood'][3])
    wob = [rng.uniform(-1.4, 1.4) for _ in range(16)]
    for y in range(-r - 2, r + 2):
        for x in range(-r - 2, r + 2):
            a = math.atan2(y, x)
            rr = r + wob[int((a + math.pi) / (2 * math.pi) * 16) % 16]
            d = math.hypot(x, y)
            if d > rr:
                continue
            v = 0.55 + (-x - y) / (2.2 * r) * 0.6 - (d / rr) * 0.25
            g.set(cx + x, cy + y, shade('crown', v, cx + x, cy + y))
    for _ in range(r):
        a = rng.uniform(math.pi, 1.5 * math.pi)
        rad = rng.uniform(0.3, 0.85) * r
        g.set(cx + int(math.cos(a) * rad), cy + int(math.sin(a) * rad), h2('#f4f6a0'))
    return g


def keep(seed):
    rng = random.Random(f'k{seed}')
    g = Px(96, 128)
    yb = 124
    rk = rng.choice(['slate', 'slate', 'red'])
    shadow_marks(g, 14, yb, 70)
    wall(g, 16, yb - 30, 64, 30, 'stone')
    for xx in range(16, 80, 4):
        for yy in range(yb - 33, yb - 30):
            g.set(xx, yy, RAMP['stone'][4])
            g.set(xx + 1, yy, RAMP['stone'][2])
    th, tw = rng.randint(52, 64), rng.choice([24, 26, 28])
    tx = 48 - tw // 2
    wall(g, tx, yb - th, tw, th - 30, 'stone')
    if rng.random() < 0.65:
        roof(g, tx, yb - th, tw, rng.randint(14, 18), rk, hip=rng.choice([0, 8]))
    window(g, 46, yb - th + 10)
    for x0 in (6, 74):
        h2_ = rng.randint(42, 52)
        wall(g, x0, yb - h2_, 16, h2_, 'stone')
        for i in range(14):
            hw = round(9 * (1 - i / 14))
            for xx in range(x0 + 8 - hw, x0 + 8 + hw + 1):
                t = (xx - (x0 + 8 - hw)) / max(1, 2 * hw)
                g.set(xx, yb - h2_ - 1 - i, shade(rk, 0.85 - 0.65 * t, xx, i))
        window(g, x0 + 6, yb - h2_ + 10)
    door(g, 48, yb, 10, 14)
    fx, fy = 48, yb - th - 20
    for yy in range(fy, fy + 12):
        g.set(fx, yy, DOOR)
    for yy in range(fy, fy + 4):
        for xx in range(fx + 1, fx + 7):
            g.set(xx, yy, LORD if yy != fy + 2 else GOLD)
    return g


def simple(seed, w, h, wr, rr, n=1, extra=None):
    rng = random.Random(seed)
    W = n * 32
    g = Px(W, n * 32 + 32)
    x, yb = (W - w) // 2, n * 32 + 28
    shadow_marks(g, x, yb, w)
    wall(g, x, yb - h, w, h, wr)
    roof(g, x, yb - h, w, rng.randint(10, 14), rr, hip=4 if w > 30 else 0)
    door(g, W // 2, yb, 4, 7)
    window(g, x + 3, yb - h + 4)
    if extra:
        extra(g, x, yb, w, h)
    return g


def mill():
    def sails(g, x, yb, w, h):
        cx, cy = 32, yb - h - 14
        for dx, dy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
            for i in range(2, 22):
                g.set(cx + dx * i, cy + dy * i, RAMP['wood'][1])
                if i > 7:
                    g.set(cx + dx * i + dx, cy + dy * i, RAMP['wall'][4])
                    g.set(cx + dx * i + 2 * dx, cy + dy * i, RAMP['wall'][3])
    return simple('mill', 18, 34, 'wall', 'red', 2, sails)


def barracks():
    def tower(g, x, yb, w, h):
        wall(g, 44, yb - 52, 16, 52, 'stone')
        for yy in range(yb - 66, yb - 54):
            g.set(52, yy, DOOR)
        for yy in range(yb - 66, yb - 62):
            for xx in range(53, 59):
                g.set(xx, yy, LORD)
        window(g, 50, yb - 40)
    return simple('bar', 36, 20, 'stone', 'slate', 2, tower)


def stockpile():
    g = Px(96, 128)
    for y in range(44, 122):
        for x in range(6, 90):
            g.set(x, y, shade('soil', 0.65 - 0.15 * ((x + y) % 7 == 0), x, y))
    wall(g, 12, 46, 40, 14, 'wood')
    roof(g, 12, 46, 40, 10, 'red', hip=6)
    for i in range(6):
        for x in range(18, 44 - i * 3):
            g.set(x, 84 - i * 3, RAMP['wood'][3 if x % 3 else 2])
            g.set(x, 85 - i * 3, RAMP['wood'][1])
    for (x, y) in ((60, 80), (68, 80), (64, 75), (72, 86)):
        for yy in range(y, y + 6):
            for xx in range(x, x + 6):
                g.set(xx, yy, shade('stone', 0.9 - (xx - x + yy - y) / 12, xx, yy))
    return g


def field():
    g = Px(96, 128)
    for y in range(40, 124):
        for x in range(4, 92):
            g.set(x, y, shade('soil', 0.55 if (y // 3) % 2 else 0.4, x, y))
    for y in range(44, 76):
        for x in range(8, 52):
            g.set(x, y, shade('wheat', 0.8 - (y - 44) / 60, x, y))
    h = simple('fh', 20, 11, 'wall', 'thatch', 1)
    for (x, y), c in h.p.items():
        g.set(x + 60, y + 40, c)
    g.emit += [(x + 60, y + 40, r, s) for x, y, r, s in h.emit]
    g.windows |= {(x + 60, y + 40) for x, y in h.windows}
    return g


def boulder(seed):
    rng = random.Random(f'b{seed}')
    g = Px(24, 16)
    w, h = rng.randint(12, 18), rng.randint(7, 10)
    x0 = (24 - w) // 2
    for y in range(h):
        for x in range(w):
            if (x - w / 2) ** 2 / (w / 2) ** 2 + (y - h / 2) ** 2 / (h / 2) ** 2 <= 1:
                g.set(x0 + x, 14 - h + y, shade('stone', 0.95 - (x / w + y / h) / 2 * 0.9, x, y))
    for x in range(x0 + 2, x0 + w + 3):
        if dith(x, 15, 0.5):
            g.set(x, 15, 'SH')
    return g


def unit(kind, d, fr):
    g = Px(16, 16)
    body = {'peasant': 'thatch', 'soldier': 'slate'}[kind]
    b = -1 if fr == 1 else 0
    for x, y in ((6, 15), (6, 14), (9, 15 if fr == 0 else 14), (9, 14 if fr == 0 else 13)):
        g.set(x, y, DOOR)
    for y in range(7 + b, 14 + b):
        for x in range(5, 11):
            g.set(x, y, shade(body if kind == 'peasant' else 'slate', 0.85 - (x - 5) / 8, x, y) if kind == 'peasant' else (LORD if x < 9 else RAMP['slate'][1]))
    hx = {'s': 6, 'n': 6, 'e': 7, 'w': 5}[d]
    for y in range(2 + b, 7 + b):
        for x in range(hx, hx + 4):
            g.set(x, y, SKIN if d != 'n' else RAMP['wood'][1])
    for x in range(hx, hx + 4):
        g.set(x, 1 + b, RAMP['wall'][4] if kind == 'peasant' else RAMP['stone'][3])
    if d == 's':
        g.set(hx + 1, 4 + b, DOOR)
        g.set(hx + 2, 4 + b, DOOR)
    elif d in ('e', 'w'):
        g.set(hx + (3 if d == 'e' else 0), 4 + b, DOOR)
    if kind == 'soldier':
        sx = {'s': 3, 'n': 12, 'e': 12, 'w': 3}[d]
        for y in range(0, 15):
            g.set(sx, y + b, RAMP['wood'][1])
        g.set(sx, b, RAMP['stone'][4])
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


def ground(w, h, seed=1, ox=0, oy=0, calm=None):
    g = Px(w, h)
    n1, n2, n3 = vnoise(seed, 46), vnoise(seed + 7, 10), vnoise(seed + 13, 22)
    rng = random.Random(seed)
    for y in range(h):
        for x in range(w):
            jx, jy = x + (n2(x, y) - 0.5) * 20, y + (n2(x + 99, y) - 0.5) * 20
            t = terr(int(jx // 32) + ox, int(jy // 32) + oy)
            v = n1(x, y) * 0.65 + n2(x, y) * 0.35
            near = bool(calm) and dith(x, y, calm(x, y))
            if t == 'grass':
                c = shade('grass', 0.25 + v * 0.65 if not near else 0.55 + v * 0.15, x, y)
                cl = n3(x, y)
                if not near and rng.random() < (0.008 + 0.09 * max(0, cl - 0.62)):
                    c = FLOWERS[int(cl * 97) % len(FLOWERS)] if rng.random() < 0.7 else rng.choice(FLOWERS)
            elif t == 'forest':
                c = shade('crown', 0.2 + v * 0.35, x, y)
            elif t == 'rock':
                c = shade('stone', 0.4 + v * 0.45, x, y)
            else:
                band = 0.5 + 0.5 * math.sin((x * 0.6 + y * 1.8) / 9 + n1(x, y) * 4)
                c = shade('water', 0.35 + band * 0.4, x, y)
                if rng.random() < 0.006 + 0.03 * (band > 0.92):
                    c = RAMP['water'][-1]
            g.set(x, y, c)
    return g


def darker(c, k=0.72, tint=(40, 50, 110)):
    return tuple(int(c[i] * k + tint[i] * (1 - k) * 0.5) for i in range(3))


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def compose(seed=1):
    W, H = 960, 544
    placed = [(keep(1), 13, 4, 3), (stockpile(), 17, 3, 3), (barracks(), 9, 7, 2), (simple('wc', 18, 11, 'wood', 'red', 1), 7, 4, 1),
              (simple('hl', 18, 11, 'wood', 'moss', 1), 5, 11, 1), (hovel(2), 10, 2, 1), (hovel(5), 11, 2, 1), (hovel(7), 20, 6, 1),
              (mill(), 19, 9, 2), (field(), 9, 10, 3), (field(), 12, 10, 3)]
    ells = [((tx + n / 2) * 32, (ty + n / 2) * 32, n * 18 + 14, n * 18 + 10) for _, tx, ty, n in placed]

    def calm(x, y):
        best = 0.0
        for cx, cy, rx, ry in ells:
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            best = max(best, min(1.0, max(0.0, (1.4 - d) / 0.7)))
        return best
    base = ground(W, H, seed, calm=calm)
    rng = random.Random(4)
    objs = []
    occ = set()
    for g, tx, ty, n in placed:
        objs.append(((ty + n) * 32, g, tx * 32, (ty + n) * 32 - g.h))
        for a in range(tx, tx + n):
            for b in range(ty - 1, ty + n):
                occ.add((a, b))
    for i in range(760):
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
    for tt in range(0, 1400):
        x = 236 + tt * 0.26
        y = 200 + 20 * math.sin(x / 60)
        for k in range(-3, 4):
            if (int(x) // 32, int(y + k) // 32) not in occ:
                base.set(int(x), int(y + k), shade('path', 0.6 - abs(k) * 0.1, int(x), int(y + k)))
    for kind, d, fr, x, y in (('peasant', 'e', 0, 280, 208), ('peasant', 'w', 1, 360, 224), ('peasant', 's', 0, 500, 266), ('peasant', 'n', 1, 568, 380),
                              ('peasant', 'e', 1, 660, 140), ('soldier', 's', 0, 436, 250), ('soldier', 's', 1, 476, 250), ('peasant', 'w', 0, 148, 372)):
        objs.append((y + 16, unit(kind, d, fr), x, y))
    objs.sort(key=lambda o: o[0])
    emit, wins = [], set()
    for _, g, x, y in objs:
        for (px, py), c in g.p.items():
            X, Y = px + x, py + y
            if c == 'SH':
                u = base.p.get((X, Y))
                if u:
                    base.set(X, Y, darker(u, 0.75))
            else:
                base.set(X, Y, c)
        emit += [(ex + x, ey + y, r, s) for ex, ey, r, s in g.emit]
        wins |= {(wx + x, wy + y) for wx, wy in g.windows}
    return base, emit, wins, W, H


def grade(base, emit, wins, W, H, mode):
    im = Image.new('RGB', (W, H))
    px = im.load()
    cloud = vnoise(77, 130)
    mist = vnoise(91, 60)
    rng = random.Random(12)
    moon = (520, 300, 330, 210)
    for y in range(H):
        for x in range(W):
            c = base.p.get((x, y), (0, 0, 0))
            shaft = math.sin((x + y * 0.55) / 70.0)
            in_shaft = shaft > 0.82
            cl = cloud(x - y * 0.3, y)
            if mode == 'noon':
                if shaft > 0.75 and dith(x, y, min(0.7, (shaft - 0.75) * 4)):
                    c = mix(c, (255, 248, 210), 0.25)
                if cl > 0.6 and dith(x, y, min(0.6, (cl - 0.6) * 3)):
                    c = mix(c, (40, 70, 140), 0.28)
            elif mode == 'morning':
                c = mix(c, (255, 186, 120), 0.1)
                lum = sum(c) / 765
                if lum < 0.45:
                    c = mix(c, (70, 80, 160), 0.18)
                if shaft > 0.72 and dith(x, y, min(0.8, (shaft - 0.72) * 4)):
                    c = mix(c, (255, 226, 160), 0.32)
                m = mist(x, y * 1.6)
                if m > 0.72 and dith(x, y, min(0.5, (m - 0.72) * 3)):
                    c = mix(c, (250, 236, 240), 0.3)
                if cl > 0.65 and dith(x, y, min(0.5, (cl - 0.65) * 3)):
                    c = mix(c, (90, 70, 150), 0.25)
            else:
                c = mix(c, (13, 21, 48), 0.72)
                mx, my, rx, ry = moon
                dm = ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2
                if dm < 1:
                    k = (1 - dm) ** 1.2
                    if dith(x, y, min(0.95, k * 1.3)):
                        src = base.p.get((x, y), (0, 0, 0))
                        g = sum(src) / 765
                        c = mix(c, (190, 245, 120) if src[1] > src[0] and src[1] > src[2] else (200, 210, 255), 0.25 + 0.3 * g * k)
            px[x, y] = c
    if mode == 'night':
        for ex, ey, r, s in emit:
            for yy in range(ey - r, ey + r + 1):
                for xx in range(ex - r, ex + r + 1):
                    d = math.hypot(xx - ex, (yy - ey) * 1.4)
                    if 0 <= xx < W and 0 <= yy < H and d < r:
                        k = (1 - d / r) * s
                        if dith(xx, yy, min(0.95, k * 1.6)):
                            px[xx, yy] = mix(px[xx, yy], (255, 190, 100), min(0.75, k))
        for (wx, wy) in wins:
            if 0 <= wx < W and 0 <= wy < H:
                px[wx, wy] = (255, 226, 138)
        for _ in range(70):
            x, y = rng.randint(0, W - 1), rng.randint(20, H - 1)
            if base.p.get((x, y)) and base.p[(x, y)][1] > 120 or rng.random() < 0.3:
                px[x, y] = (232, 255, 138)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if 0 <= x + dx < W and 0 <= y + dy < H:
                        px[x + dx, y + dy] = mix(px[x + dx, y + dy], (200, 255, 120), 0.4)
    elif mode == 'morning':
        for ex, ey, r, s in emit[::3]:
            pass
    return im


def strip(fn, n, cw, ch, scale, ox, oy):
    out = Image.new('RGB', (cw * n + 6 * (n - 1), ch), (246, 242, 232))
    for i in range(n):
        g = fn(i + 1)
        bg = ground(cw, ch, seed=60 + i, ox=ox, oy=oy, calm=lambda x, y: 1.0)
        im = Image.new('RGB', (cw, ch))
        p = im.load()
        for (x, y), c in bg.p.items():
            p[x, y] = c
        for (x, y), c in g.p.items():
            if 0 <= x < cw and 0 <= y < ch:
                p[x, y] = darker(p[x, y], 0.75) if c == 'SH' else c
        out.paste(im, (i * (cw + 6), 0))
    return out.resize((out.width * scale, out.height * scale), Image.NEAREST)


def main():
    base, emit, wins, W, H = compose()
    for mode in ('morning', 'noon', 'night'):
        im = grade(base, emit, wins, W, H, mode)
        im.resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(OUTDIR, f'g4_{mode}.png'))
        im.save(os.path.join(OUTDIR, f'g4_{mode}_half.png'))
        im.resize((W * 2, H * 2), Image.NEAREST).crop((0, 0, 1440, 920)).resize((720, 460), Image.NEAREST).save(os.path.join(OUTDIR, f'g4_{mode}_thumb.png'))
    strip(hovel, 8, 32, 64, 3, 12, 13).save(os.path.join(OUTDIR, 'g4_seeds_hovel.png'))
    strip(tree, 8, 40, 48, 3, 12, 13).save(os.path.join(OUTDIR, 'g4_seeds_tree.png'))
    strip(keep, 8, 96, 128, 2, 12, 13).save(os.path.join(OUTDIR, 'g4_seeds_keep.png'))
    # light rules demo: one crop of the noon base with each effect alone
    crop = (380, 120, 620, 300)
    demo = Image.new('RGB', ((crop[2] - crop[0]) * 4 + 30, crop[3] - crop[1]), (246, 242, 232))
    for i, mode in enumerate(('noon', 'morning', 'night')):
        demo.paste(grade(base, emit, wins, W, H, mode).crop(crop), (i * (crop[2] - crop[0] + 10), 0))
    raw = Image.new('RGB', (W, H))
    p = raw.load()
    for (x, y), c in base.p.items():
        p[x, y] = c
    demo.paste(raw.crop(crop), (3 * (crop[2] - crop[0] + 10), 0))
    demo.resize((demo.width * 2, demo.height * 2), Image.NEAREST).save(os.path.join(OUTDIR, 'g4_light.png'))
    us = Image.new('RGB', (16 * 16 + 15 * 2, 16), (131, 205, 69))
    i = 0
    for kind in ('peasant', 'soldier'):
        for d in ('s', 'e', 'n', 'w'):
            for fr in (0, 1):
                g = unit(kind, d, fr)
                for (x, y), c in g.p.items():
                    us.putpixel((i * 18 + x, y), c)
                i += 1
    us.resize((us.width * 6, us.height * 6), Image.NEAREST).save(os.path.join(OUTDIR, 'g4_units.png'))
    print('g4 ok')


if __name__ == '__main__':
    main()
