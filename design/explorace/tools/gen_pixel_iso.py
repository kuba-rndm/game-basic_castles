"""Exploration G2: Pixel art axonometrický. The E2 primitive kit rasterised as low-res isometric pixel art:
diamond tile 32x16 px shown x4 (128x64), 3 tones per material, light from the top left, seeded variety.

Python mirror of the runtime JS generator (same rules and seeds). Writes design/canvas/project/pixel_iso.dc.html.
Usage: python3 design/explorace/tools/gen_pixel_iso.py
"""
import math
import os
import random
from common import hud, page, swatches
from gen_pixel import C, Grid, icon

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'pixel_iso.dc.html')

# materials: (top, left/SW face, right/SE face)
MAT = {
    'stone': ('stone_l', 'stone', 'stone_d'), 'wood': ('wood', 'wood', 'wood_d'), 'plaster': ('stone_l', 'stone_l', 'stone'),
    'red': ('red', 'red', 'red_d'), 'slate': ('slate', 'slate', 'ink'), 'thatch': ('gold', 'gold', 'soil'), 'moss': ('grass_l', 'leaf', 'leaf_d'),
    'leaf': ('grass_l', 'leaf', 'leaf_d'), 'soil': ('soil', 'soil', 'soil_d'),
}
TW, TH = 32, 16


def fill_poly(g, P, c):
    """Rasterise a polygon: a pixel is filled when its centre lies inside (even-odd)."""
    ys = [p[1] for p in P]
    for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
        cy = y + 0.5
        xs = []
        for i in range(len(P)):
            (x1, y1), (x2, y2) = P[i], P[(i + 1) % len(P)]
            if (y1 <= cy < y2) or (y2 <= cy < y1):
                xs.append(x1 + (cy - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for a, b in zip(xs[::2], xs[1::2]):
            for x in range(int(math.ceil(a - 0.5)), int(math.floor(b - 0.5)) + 1):
                g.set(x, y, c)


class Iso:
    """Isometric pixel sprite for an n x n footprint: grid n*32 x (n*16 + 32), bottom vertex at (W/2, H)."""

    def __init__(self, n, extra=32):
        self.n = n
        self.g = Grid(n * TW, n * TH + extra)
        self.W, self.H = self.g.w, self.g.h

    def P(self, gx, gy, z=0):
        return (self.W / 2 + (gx - gy) * TW / 2, self.H - self.n * TH + (gx + gy) * TH / 2 - z)

    def box(self, gx0, gy0, gx1, gy1, h, m, z0=0):
        t, l, r = MAT[m]
        P, g = self.P, self.g
        fill_poly(g, [P(gx0, gy1, z0), P(gx1, gy1, z0), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)], l)
        fill_poly(g, [P(gx1, gy1, z0), P(gx1, gy0, z0), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h)], r)
        fill_poly(g, [P(gx0, gy0, z0 + h), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)], t)

    def gable(self, gx0, gy0, gx1, gy1, h, rh, m, ridge='x'):
        t, l, r = MAT[m]
        P, g = self.P, self.g
        if ridge == 'x':
            c = (gy0 + gy1) / 2
            fill_poly(g, [P(gx0, gy0, h), P(gx1, gy0, h), P(gx1, c, h + rh), P(gx0, c, h + rh)], t)
            fill_poly(g, [P(gx1, gy0, h), P(gx1, gy1, h), P(gx1, c, h + rh)], r)
            fill_poly(g, [P(gx0, gy1, h), P(gx1, gy1, h), P(gx1, c, h + rh), P(gx0, c, h + rh)], l)
        else:
            c = (gx0 + gx1) / 2
            fill_poly(g, [P(gx0, gy0, h), P(gx0, gy1, h), P(c, gy1, h + rh), P(c, gy0, h + rh)], t)
            fill_poly(g, [P(gx0, gy1, h), P(gx1, gy1, h), P(c, gy1, h + rh)], l)
            fill_poly(g, [P(gx1, gy1, h), P(gx1, gy0, h), P(c, gy0, h + rh), P(c, gy1, h + rh)], r)

    def pyramid(self, gx0, gy0, gx1, gy1, h, rh, m):
        t, l, r = MAT[m]
        ap = self.P((gx0 + gx1) / 2, (gy0 + gy1) / 2, h + rh)
        fill_poly(self.g, [self.P(gx0, gy1, h), self.P(gx1, gy1, h), ap], l)
        fill_poly(self.g, [self.P(gx1, gy1, h), self.P(gx1, gy0, h), ap], r)

    def _ell(self, cx, cy, rad, z, half=None):
        x, y = self.P(cx, cy, z)
        rx, ry = rad * TW / 2 * 1.414, rad * TH / 2 * 1.414
        pts = []
        for i in range(25):
            a = math.pi * i / 24 if half == 'bottom' else 2 * math.pi * i / 24
            pts.append((x + math.cos(a) * rx, y + math.sin(a) * ry))
        return x, y, rx, ry, pts

    def cylinder(self, cx, cy, rad, h, m, z0=0):
        t, l, r = MAT[m]
        x, y, rx, ry, _ = self._ell(cx, cy, rad, z0)
        left = [(x - rx, y - h), (x, y - h), (x, y + ry)] + [(x - math.sin(math.pi * i / 12) * rx, y + math.cos(math.pi * i / 12) * ry) for i in range(1, 13)]
        right = [(x, y - h), (x + rx, y - h)] + [(x + math.sin(math.pi * (12 - i) / 12) * rx, y + math.cos(math.pi * (12 - i) / 12) * ry) for i in range(0, 13)]
        fill_poly(self.g, left, l)
        fill_poly(self.g, right, r)
        _, _, _, _, top = self._ell(cx, cy, rad, z0 + h)
        fill_poly(self.g, top, t)

    def cone(self, cx, cy, rad, h, m, z0=0):
        t, l, r = MAT[m]
        x, y, rx, ry, _ = self._ell(cx, cy, rad, z0)
        bottom = [(x + math.cos(math.pi * i / 12) * rx, y + math.sin(math.pi * i / 12) * ry) for i in range(13)]
        fill_poly(self.g, [(x, y - h)] + [p for p in bottom if p[0] <= x + 0.01] + [(x, y + ry)], l)
        fill_poly(self.g, [(x, y - h)] + [(x, y + ry)] + [p for p in reversed(bottom) if p[0] >= x - 0.01][::-1][::-1], r)

    def door(self, gy1, w=0.18, h=6, gx_c=None, z0=0):
        c = self.n / 2 if gx_c is None else gx_c
        a, b = self.P(c - w / 2, gy1, z0), self.P(c + w / 2, gy1, z0)
        fill_poly(self.g, [a, b, (b[0], b[1] - h), (a[0], a[1] - h)], 'ink')

    def window(self, gy1, gx_c, z, w=0.1, h=2):
        a, b = self.P(gx_c - w / 2, gy1, z), self.P(gx_c + w / 2, gy1, z)
        fill_poly(self.g, [a, b, (b[0], b[1] - h), (a[0], a[1] - h)], 'ink')
        self.g.set(int(a[0]), int(a[1] - 1), 'gold')

    def flag(self, gx, gy, z):
        x, y = self.P(gx, gy, z)
        x, y = int(x), int(y)
        self.g.rect(x, y - 8, 1, 8, 'ink')
        self.g.rect(x + 1, y - 8, 3, 2, 'blue')
        self.g.set(x + 2, y - 7, 'gold')

    def shadow(self, gx0, gy0, gx1, gy1, h):
        k = h / 16 * 0.5
        pts = [self.P(gx1, gy0), self.P(gx1 + k, gy0 + k * 0.3), self.P(gx1 + k, gy1 + k * 0.3), self.P(gx0 + k * 0.3, gy1 + k * 0.3), self.P(gx0, gy1)]
        n = self.n
        pts = [(min(max(x, 0), self.W - 1), min(y, self.H - 1)) for x, y in pts]
        sh = Grid(self.W, self.H)
        fill_poly(sh, pts, 'grass_d')
        dia = Grid(self.W, self.H)
        fill_poly(dia, [self.P(0, 0), self.P(n, 0), self.P(n, n), self.P(0, n)], 'x')
        for p in sh.px:
            if p in dia.px:
                self.g.set(p[0], p[1], 'grass_d')


# ---------- buildings with seeded variety ----------
def hovel(seed):
    rng = random.Random(f'h{seed}')
    s = Iso(1)
    a = rng.choice([0.2, 0.25])
    b = 1 - rng.choice([0.2, 0.25])
    h = rng.randint(6, 8)
    s.shadow(a, a, b, b, h + 6)
    s.box(a, a, b, b, h, rng.choice(['plaster', 'wood', 'stone']))
    ridge = rng.choice(['x', 'y'])
    s.gable(a, a, b, b, h, rng.randint(5, 7), rng.choice(['thatch', 'thatch', 'red', 'moss']), ridge)
    if rng.random() < 0.6:
        s.box(a + 0.1, a + 0.1, a + 0.2, a + 0.2, 6, 'stone', z0=h + 3)
        x, y = s.P(a + 0.15, a + 0.15, h + 11)
        for i in range(rng.randint(1, 3)):
            s.g.set(int(x) + i % 2, int(y) - 2 - 2 * i, 'stone_l')
    s.door(b, 0.16, 5, gx_c=0.5)
    if rng.random() < 0.5:
        x, y = s.P(b + 0.08, 0.3)
        s.g.rect(int(x), int(y) - 3, 2, 3, 'wood')
        s.g.set(int(x) + 1, int(y) - 3, 'wood_d')
    return s.g


def tree(seed, small=False):
    rng = random.Random(f't{seed}')
    g = Grid(20, 28)
    if rng.random() < 0.35 and not small:
        cx, base = 10, 26
        h = rng.randint(14, 18)
        g.rect(cx, base - 3, 1, 3, 'wood_d')
        for i in range(h):
            hw = max(1, round((h - i) * 0.45))
            g.rect(cx - hw, base - 2 - i, hw, 1, 'leaf')
            g.rect(cx, base - 2 - i, hw + 1, 1, 'leaf_d')
            if i % 5 == 2:
                g.set(cx - hw, base - 2 - i, 'grass_l')
    else:
        r = rng.randint(3, 4) if small else rng.randint(4, 6)
        cx, base = 10, 26
        cy = base - 4 - r
        g.rect(cx, cy + r - 1, 1, base - cy - r + 1, 'wood_d')
        for y in range(-r, r + 1):
            for x in range(-r, r + 1):
                if (x * x + y * y) ** 0.5 <= r + rng.uniform(-0.5, 0.3):
                    c = 'leaf_d' if x + y > r * 0.6 else ('grass_l' if x + y < -r * 0.7 else 'leaf')
                    g.set(cx + x, cy + y, c)
    for x in range(cx - 2, cx + 5):
        if (x, base) not in g.px:
            g.set(x, base, 'grass_d')
    return g


def keep(seed):
    rng = random.Random(f'k{seed}')
    s = Iso(3, 48)
    roof = rng.choice(['slate', 'slate', 'red'])
    s.shadow(0.4, 0.4, 2.6, 2.6, 40)
    s.box(0.4, 0.4, 2.6, 2.6, rng.randint(12, 15), 'stone')
    th = rng.randint(28, 36)
    s.box(0.9, 0.9, 2.1, 2.1, th, 'stone')
    if rng.random() < 0.6:
        s.pyramid(0.9, 0.9, 2.1, 2.1, th, rng.randint(9, 12), roof)
    else:
        for i in range(4):
            s.box(0.9 + i * 0.32, 2.0, 0.9 + i * 0.32 + 0.14, 2.1, 3, 'stone', z0=th)
    s.flag(1.5, 1.5, th + 10)
    for (cx, cy) in rng.sample([(2.6, 2.6), (0.4, 2.6), (2.6, 0.4)], rng.randint(1, 3)):
        hh = rng.randint(20, 26)
        s.cylinder(cx, cy, 0.3, hh, 'stone')
        s.cone(cx, cy, 0.36, rng.randint(9, 12), roof, z0=hh)
    s.door(2.6, 0.3, 9, gx_c=1.5)
    return s.g


def woodcutter():
    s = Iso(1)
    s.shadow(0.2, 0.2, 0.8, 0.8, 14)
    s.box(0.2, 0.2, 0.8, 0.8, 7, 'wood')
    s.gable(0.2, 0.2, 0.8, 0.8, 7, 6, 'red', 'y')
    s.door(0.8, 0.16, 5)
    s.box(0.82, 0.15, 0.95, 0.6, 3, 'wood')
    return s.g


def hunter_lodge():
    s = Iso(1)
    s.shadow(0.2, 0.2, 0.8, 0.8, 14)
    s.box(0.2, 0.2, 0.8, 0.8, 7, 'wood')
    s.gable(0.2, 0.2, 0.8, 0.8, 7, 6, 'moss', 'x')
    s.door(0.8, 0.16, 5)
    return s.g


def mill():
    s = Iso(2, 48)
    s.shadow(0.5, 0.5, 1.5, 1.5, 30)
    s.cylinder(1, 1, 0.45, 22, 'plaster')
    s.cone(1, 1, 0.52, 12, 'red', z0=22)
    hx, hy = s.P(1, 1.5, 22)
    hx, hy = int(hx) - 4, int(hy)
    for dx, dy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
        for i in range(1, 15):
            s.g.set(hx + dx * i, hy + dy * i, 'wood_d')
            if 5 < i:
                s.g.set(hx + dx * i + dx, hy + dy * i, 'stone_l')
    s.g.rect(hx - 1, hy - 1, 2, 2, 'ink')
    x, y = s.P(1, 1, 0)
    s.g.rect(int(x) - 7, int(y) + 1, 3, 5, 'ink')
    return s.g


def barracks():
    s = Iso(2, 48)
    s.shadow(0.2, 0.2, 1.8, 1.8, 30)
    s.box(0.2, 0.55, 1.55, 1.8, 10, 'stone')
    s.gable(0.2, 0.55, 1.55, 1.8, 10, 7, 'slate', 'x')
    s.box(1.15, 0.15, 1.8, 0.75, 28, 'stone')
    for i in range(3):
        s.box(1.15 + i * 0.25, 0.65, 1.15 + i * 0.25 + 0.12, 0.75, 3, 'stone', z0=28)
    s.flag(1.5, 0.45, 31)
    s.door(1.8, 0.2, 6, gx_c=0.9)
    return s.g


def stockpile():
    s = Iso(3, 32)
    s.box(0.15, 0.15, 2.85, 2.85, 1, 'soil')
    rng = random.Random(4)
    for _ in range(50):
        x, y = s.P(rng.uniform(0.3, 2.7), rng.uniform(0.3, 2.7))
        s.g.set(int(x), int(y), 'soil_d')
    s.box(0.3, 0.3, 1.6, 1.1, 9, 'wood')
    s.gable(0.3, 0.3, 1.6, 1.1, 9, 6, 'red', 'x')
    s.box(1.8, 0.5, 2.5, 1.0, 4, 'wood')
    s.box(0.6, 1.7, 1.2, 2.3, 5, 'stone')
    s.box(1.5, 1.9, 1.9, 2.3, 3, 'stone')
    s.flag(2.7, 0.3, 1)
    return s.g


def field():
    s = Iso(3, 32)
    s.box(0.1, 0.1, 2.9, 2.9, 1, 'soil')
    for k in range(5):
        a = 0.3 + k * 0.38
        s.box(a, 0.2, a + 0.2, 2.1, 2, 'thatch')
    s.box(1.15, 2.25, 1.85, 2.85, 7, 'plaster')
    s.gable(1.15, 2.25, 1.85, 2.85, 7, 5, 'thatch', 'x')
    s.door(2.85, 0.16, 5, gx_c=1.5)
    return s.g


def boulder(seed):
    rng = random.Random(f'b{seed}')
    g = Grid(14, 10)
    w = rng.randint(7, 11)
    x0 = (14 - w) // 2
    h = rng.randint(3, 5)
    for y in range(h):
        inset = 1 if y == 0 else 0
        g.rect(x0 + inset, 8 - h + y, w - 2 * inset, 1, 'stone')
    g.rect(x0 + 1, 8 - h, w // 2, 1, 'stone_l')
    g.rect(x0 + w // 2, 8 - h + 1, w - w // 2, h - 1, 'stone_d')
    g.rect(x0 + 2, 8, w, 1, 'grass_d')
    if rng.random() < 0.5:
        g.set(x0 + 2, 8 - h + 1, 'grass')
    return g


# ---------- units: frame 8x12 logical (32x48 shown), SE and NE ----------
def unit(kind, facing, fr):
    g = Grid(8, 12)
    body = {'peasant': ('gold', 'soil'), 'soldier': ('blue', 'ink'), 'hunter': ('leaf', 'leaf_d')}[kind]
    b = -1 if fr == 1 else 0
    g.set(3, 11, 'ink')
    g.set(5, 11 if fr == 0 else 10, 'ink')
    g.set(3, 10, 'ink')
    g.set(5, 10 if fr == 0 else 9, 'ink')
    g.rect(2, 5 + b, 4, 5, body[0])
    g.rect(4, 5 + b, 2, 5, body[1])
    g.rect(3, 2 + b, 3, 3, 'skin' if facing == 'SE' else ('stone' if kind == 'soldier' else body[1]))
    g.rect(3, 1 + b, 3, 1, 'stone' if kind == 'soldier' else ('stone_l' if kind == 'peasant' else 'leaf_d'))
    if facing == 'SE':
        g.set(5, 3 + b, 'skin')
        g.set(4, 3 + b, 'ink')
    if kind == 'soldier':
        for y in range(0, 11):
            g.set(7, y + b, 'wood_d')
        g.set(7, b, 'stone_l')
    return g


def terr(gx, gy):
    d, s = gx - gy, gx + gy
    if d < -5 and s < 25:
        return 'forest'
    if d > 7 and s < 21:
        return 'rock'
    if d > 6 and s > 30:
        return 'water'
    if abs(d) < 4 and 27 < s < 35:
        return 'fertile'
    return 'grass'


TB = {'grass': ('grass', ['grass_l', 'grass_d'], 0.1), 'forest': ('grass_d', ['leaf_d', 'grass'], 0.14), 'rock': ('stone', ['stone_d', 'stone_l'], 0.14),
      'water': ('water', ['stone_l'], 0.02), 'fertile': ('soil', ['soil_d'], 0.12)}


def main():
    W, H = 480, 272
    OX, OY = 240, -37.5

    def SP(gx, gy):
        return (OX + (gx - gy) * 16, OY + (gx + gy) * 8)

    rng = random.Random(1)
    scene = Grid(W, H)
    for y in range(H):
        for x in range(W):
            u, v = (x + 0.5 - OX) / 16, (y + 0.5 - OY) / 8
            gx, gy = (u + v) / 2, (v - u) / 2
            jx, jy = gx + rng.uniform(-0.12, 0.12), gy + rng.uniform(-0.12, 0.12)
            t = terr(math.floor(jx), math.floor(jy))
            base, var, dens = TB[t]
            c = base if rng.random() > dens else rng.choice(var)
            scene.set(x, y, c)
            if t == 'fertile' and int((jx % 1) * 6) % 2 == 0:
                scene.set(x, y, 'soil_d' if rng.random() < 0.7 else c)
    objs = []
    placed = [(keep(1), 9, 9, 3), (stockpile(), 14, 7, 3), (barracks(), 7, 12, 2), (woodcutter(), 6, 11, 1), (hunter_lodge(), 8, 16, 1),
              (hovel(2), 13, 12, 1), (hovel(5), 13, 13, 1), (hovel(7), 12, 14, 1), (mill(), 16, 14, 2), (field(), 11, 16, 3)]
    occ = set()
    for g, gx, gy, n in placed:
        bx, by = SP(gx + n, gy + n)
        objs.append((by, g, int(round(bx - g.w / 2)), int(round(by - g.h))))
        for a in range(gx, gx + n):
            for b in range(gy, gy + n):
                occ.add((a, b))
    for i in range(700):
        gx, gy = rng.uniform(-4, 30), rng.uniform(-4, 30)
        x, y = SP(gx, gy)
        if not (-10 < x < W + 10 and 0 < y < H + 10) or (int(gx), int(gy)) in occ:
            continue
        t = terr(int(gx), int(gy))
        if t == 'forest':
            g = tree(i, small=rng.random() < 0.4)
            objs.append((y, g, int(x) - 10, int(y) - 26))
        elif t == 'grass' and rng.random() < 0.05:
            g = tree(i)
            objs.append((y, g, int(x) - 10, int(y) - 26))
        elif t == 'rock' and rng.random() < 0.4:
            g = boulder(i)
            objs.append((y, g, int(x) - 7, int(y) - 8))
    # path
    for t in range(0, 400):
        a = t / 400
        gx, gy = 10.6 + (12.5 - 10.6) * a, 12.4 + (15.6 - 12.4) * a
        x, y = SP(gx, gy)
        scene.rect(int(x) - 3, int(y) - 1, 6, 3, 'soil')
    for kind, facing, mir, fr, gx, gy in (('soldier', 'SE', True, 0, 10.2, 12.9), ('soldier', 'SE', False, 1, 11.0, 12.7), ('peasant', 'SE', False, 1, 12.0, 15.1),
                                          ('peasant', 'NE', False, 0, 13.9, 12.5), ('peasant', 'SE', True, 1, 8.7, 14.2), ('hunter', 'NE', True, 0, 7.4, 15.4)):
        x, y = SP(gx, gy)
        g = unit(kind, facing, fr)
        if mir:
            m = Grid(8, 12)
            for (px, py), c in g.px.items():
                m.set(7 - px, py, c)
            g = m
        objs.append((y, g, int(x) - 4, int(y) - 11))
    objs.sort(key=lambda o: o[0])
    for _, g, x, y in objs:
        scene.blit(g, x, y)

    def pix(g, s):
        return f'<svg width="{g.w * s}" height="{g.h * s}" viewBox="0 0 {g.w} {g.h}" shape-rendering="crispEdges" aria-hidden="true">{g.svg()}</svg>'

    def icon_svg(i, size):
        return f'<svg width="{size}" height="{size}" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">{icon(i).svg()}</svg>'

    thumbs = {'woodcutter': woodcutter(), 'hunter_lodge': hunter_lodge(), 'mill': mill(), 'hovel': hovel(2), 'stockpile': stockpile(), 'barracks': barracks()}

    def thumb(b, hgt=64):
        g = thumbs[b]
        return f'<svg width="{round(hgt * g.w / g.h)}" height="{hgt}" viewBox="0 0 {g.w} {g.h}" shape-rendering="crispEdges" aria-hidden="true">{g.svg()}</svg>'

    theme = dict(bar='#26232b', bar_edge='border-bottom: 2px solid #3d3944', bar_edge_b='border-top: 2px solid #3d3944', chip='#35313c', chip2='#ece4d0',
                 chip_border='', r=4, text='#f1ead8', muted='#b3aa9a', title='#e0b552', good='#a6d06a', accent='#e0b552', on_accent='#26232b',
                 btn_border='none', card='#ece4d0', card_text='#26232b', card_border='2px solid transparent', card_sel='2px solid #e0b552',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=lambda b: thumb(b, 60), panel='#ece4d0', panel_text='#26232b', panel_muted='#5e574c', panel_border='box-shadow: 4px 4px 0 rgba(0,0,0,0.35)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                 thumb_bg=C['grass'], panel_thumb=thumb('barracks', 84), track='#d6ccb4', danger=C['red'],
                 panel_rows=[('people', 'Vojáci', 60, C['blue'], '3 / 5'), ('bread', 'Chléb', 40, C['gold'], '4 / 10'), ('smile', 'Výcvik', 70, C['leaf'], '70 %')])

    seeds = ''
    for name, fn, sc in (('hovel', hovel, 4), ('tree', tree, 4), ('keep', keep, 2)):
        cells = ''.join(f'<div style="display: flex; flex-direction: column; gap: 4px; align-items: center">{pix(fn(s), sc)}<span style="font-size: 13px; color: #6b6457">seed {s}</span></div>' for s in range(1, 9))
        seeds += f'<div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: 17px; font-weight: 700">{name}</span><div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; background: {C["grass"]}; padding: 12px; border-radius: 4px">{cells}</div></div>'

    def kitcell(draw, label):
        s = Iso(1)
        draw(s)
        fill_back = Grid(s.W, s.H)
        fill_poly(fill_back, [s.P(0, 0), s.P(1, 0), s.P(1, 1), s.P(0, 1)], 'stone_l')
        fill_back.blit(s.g, 0, 0)
        return f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{pix(fill_back, 4)}<span style="font-size: 14px; font-weight: 700">{label}</span></div>'
    kit = ''.join([
        kitcell(lambda s: s.box(0.2, 0.2, 0.8, 0.8, 10, 'stone'), 'krabice'),
        kitcell(lambda s: (s.box(0.2, 0.2, 0.8, 0.8, 6, 'wood'), s.gable(0.2, 0.2, 0.8, 0.8, 6, 7, 'red', 'x')), 'sedlová střecha'),
        kitcell(lambda s: (s.box(0.25, 0.25, 0.75, 0.75, 8, 'stone'), s.pyramid(0.25, 0.25, 0.75, 0.75, 8, 8, 'slate')), 'jehlan'),
        kitcell(lambda s: (s.cylinder(0.5, 0.5, 0.25, 10, 'stone'), s.cone(0.5, 0.5, 0.3, 8, 'slate', z0=10)), 'válec a kužel'),
        kitcell(lambda s: s.box(0.1, 0.1, 0.9, 0.9, 1, 'thatch'), 'deska'),
    ])
    stair = Grid(48, 24)
    fill_poly(stair, [(24, 0), (48, 12), (24, 24), (0, 12)], 'grass')
    stair_note = pix(stair, 6)
    units = ''
    for kind in ('peasant', 'hunter', 'soldier'):
        for facing in ('SE', 'NE'):
            for fr in (0, 1):
                units += f'<div style="display: flex; flex-direction: column; gap: 4px; align-items: center">{pix(unit(kind, facing, fr), 6)}<span style="font-size: 12px; font-weight: 700">{kind[:3]} {facing} {fr}</span></div>'
    icons_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{icon_svg(i, 32)}{icon_svg(i, 64)}<span style="font-size: 14px; font-weight: 700">{i}</span></div>' for i in ('wood', 'stone', 'apple', 'meat', 'bread', 'gold'))
    tdemo = Grid(160, 64)
    for y in range(64):
        for x in range(160):
            u, v = (x + 0.5 - 80) / 16, (y + 0.5 + 16) / 8
            gx, gy = (u + v) / 2, (v - u) / 2
            jx, jy = gx + rng.uniform(-0.12, 0.12), gy + rng.uniform(-0.12, 0.12)
            t = 'forest' if jx < 2.2 else ('rock' if jy < 1.6 else 'grass')
            base, var, dens = TB[t]
            tdemo.set(x, y, base if rng.random() > dens else rng.choice(var))
    tdemo.blit(tree(3), 30, 20)
    tdemo.blit(tree(8, True), 46, 30)
    tdemo.blit(boulder(2), 110, 14)
    pal = [(n, C[k]) for n, k in (('Obrys', 'ink'), ('Tráva stín', 'grass_d'), ('Tráva', 'grass'), ('Tráva světlo', 'grass_l'), ('Listí stín', 'leaf_d'), ('Listí', 'leaf'),
                                   ('Hlína stín', 'soil_d'), ('Hlína', 'soil'), ('Sláma, zlato', 'gold'), ('Kámen stín', 'stone_d'), ('Kámen', 'stone'), ('Kámen světlo', 'stone_l'),
                                   ('Dřevo stín', 'wood_d'), ('Dřevo', 'wood'), ('Střecha stín', 'red_d'), ('Střecha', 'red'), ('Břidlice', 'slate'), ('Voda', 'water'), ('Barva pána', 'blue'), ('Kůže', 'skin'))]

    Ht = 4300
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs><symbol id="g2-scene" viewBox="0 0 {W} {H}">{scene.svg()}</symbol></defs></svg>
<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: {C['grass']}">
  <svg width="1920" height="1088" viewBox="0 0 480 272" shape-rendering="crispEdges" role="img" aria-label="Izometrická pixelová mapa: pevnost, sklad, kasárna, pole, les, skála a voda"><use href="#g2-scene" width="480" height="272"/></svg>
  {hud(theme, icon_svg)}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 52px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #8c6a1f">Explorace G2 · slug pixel_iso</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">Pixel art axonometrický</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Generativní pixel art z G v izometrii z E2. Dlaždice je kosočtverec 32×16 pixelů, zvětšený ×4 na 128×64. Budovy jsou tvary stavebnice E2 převedené na pixely: krabice, sedlová střecha, jehlan, válec, kužel, deska. Tři tóny na materiál, světlo zleva nahoře.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6b6457">Hrany 2:1 se lámou po dvou pixelech, protože vrcholy leží na celých pixelech. Dveře na jihozápadní straně, postavy kreslené SE a NE, zbytek zrcadlo.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta: 20 barev (stejná jako G)</h3>
      <div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px">{swatches(pal, '')}</div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Schod 2:1</h3>
      {stair_note}
      <p style="margin: 0; font-size: 15px; color: #6b6457">Čistá izometrická linka: 2 px do strany, 1 px dolů. Písmo Fraunces + Source Sans 3, ostrý text nad pixely.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stavebnice v pixelech (×4)</h3>
    <div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-end">{kit}</div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stejná budova, 8 seedů</h3>
    {seeds}
  </div>

  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén bez mřížky</h3>
      {pix(tdemo, 4)}
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Každý pixel terénu má šum ze seedu a hranice terénů se náhodně posouvá o desetinu dlaždice, takže kosočtverce nejsou vidět. Stromy a balvany jsou volné decaly.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Postavy a ikony</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end">{units}</div>
      <p style="margin: 0; font-size: 15px; color: #6b6457">8×12 pixelů, ve hře 32×48. Kreslené SE a NE, 2 snímky chůze.</p>
      <div style="display: flex; gap: 20px; align-items: flex-end">{icons_row}</div>
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5× (zvětšení ×2)</h3>
      <svg width="960" height="544" viewBox="0 0 480 272" shape-rendering="crispEdges" role="img" aria-label="Mapa v polovičním měřítku"><use href="#g2-scene" width="480" height="272"/></svg>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> vysoké. Hloubka izometrie a živost generovaných variant, s klidným řemeslným pixelem.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> dobrá při ×4, v ×2 drží siluety.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nejnižší, jen pravidla v kódu. Varianty zdarma.</p>
      <p style="margin: 0"><strong>Implementace:</strong> střední až velká: izometrické vykreslování jako E2 plus generátor pixelů.</p>
      <p style="margin: 0"><strong>Riziko:</strong> izometrické pixelové hrany (zuby u válců a kuželů) a kvalita generátoru.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {Ht}px; position: relative; overflow: hidden; background: #f1ebde; color: #26232b'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace G2: Pixel art axonometrický', root, body, Ht))
    print('pixel_iso ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
