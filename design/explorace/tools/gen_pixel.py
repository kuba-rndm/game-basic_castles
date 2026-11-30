"""Exploration G: Generativní pixel art. Every sprite is composed from a small pixel kit and seeded rules at 16 px per tile,
shown upscaled x4 (nearest neighbour) on our 64 px grid. Same 3/4 view as now. Light from the top left.

This Python generator mirrors what the game would do at runtime in JS (same rules, same seeds): it writes the artboard
design/canvas/project/pixel.dc.html with the pixels as run-length SVG paths. Usage: python3 design/explorace/tools/gen_pixel.py
"""
import os
import random
from common import hud, page, swatches

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'pixel.dc.html')

# ---------- palette: 20 colours ----------
C = {
    'ink': '#2b2530', 'grass_d': '#5f7c3c', 'grass': '#78964a', 'grass_l': '#93ad5a',
    'leaf_d': '#3f5b34', 'leaf': '#5a7f40', 'soil_d': '#7f5a37', 'soil': '#a57a4a', 'gold': '#e0b552',
    'stone_d': '#8b816e', 'stone': '#bcb19a', 'stone_l': '#e7dec8', 'wood_d': '#6a4a2e', 'wood': '#986a40',
    'red_d': '#8c3d2b', 'red': '#c35e3e', 'slate': '#6b7a8c', 'water': '#4d879c', 'blue': '#3d5ea6', 'skin': '#e1b38a',
}
ROLES = [('Obrys a otvory', 'ink'), ('Tráva stín', 'grass_d'), ('Tráva', 'grass'), ('Tráva světlo', 'grass_l'), ('Listí stín', 'leaf_d'), ('Listí', 'leaf'),
         ('Hlína stín', 'soil_d'), ('Hlína', 'soil'), ('Obilí, zlato', 'gold'), ('Kámen stín', 'stone_d'), ('Kámen', 'stone'), ('Kámen světlo', 'stone_l'),
         ('Dřevo stín', 'wood_d'), ('Dřevo', 'wood'), ('Střecha stín', 'red_d'), ('Střecha', 'red'), ('Břidlice', 'slate'), ('Voda', 'water'),
         ('Barva pána', 'blue'), ('Kůže', 'skin')]


class Grid:
    def __init__(self, w, h):
        self.w, self.h, self.px = w, h, {}

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c:
            self.px[(x, y)] = c

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def blit(self, other, ox, oy):
        for (x, y), c in other.px.items():
            self.set(x + ox, y + oy, c)

    def svg(self):
        """Run-length encode per colour into one path each."""
        by = {}
        for y in range(self.h):
            x = 0
            while x < self.w:
                c = self.px.get((x, y))
                if not c:
                    x += 1
                    continue
                x0 = x
                while x < self.w and self.px.get((x, y)) == c:
                    x += 1
                by.setdefault(c, []).append(f'M{x0} {y}h{x - x0}v1h-{x - x0}z')
        return ''.join(f'<path d="{"".join(v)}" fill="{C[k]}"/>' for k, v in by.items())


# ---------- kit: parts ----------
WALLS = {'stone': ('stone_l', 'stone', 'stone_d'), 'wood': ('wood', 'wood', 'wood_d'), 'plaster': ('stone_l', 'stone_l', 'stone')}
ROOFS = {'red': ('red', 'red_d'), 'slate': ('slate', 'ink'), 'thatch': ('gold', 'soil'), 'moss': ('leaf', 'leaf_d')}


def wall(g, x, y, w, h, mat):
    lit, base, dark = WALLS[mat]
    g.rect(x, y, w, h, base)
    g.rect(x, y, 1, h, lit)
    g.rect(x + w - 2, y, 2, h, dark)
    g.rect(x, y + h - 1, w, 1, dark)
    if mat == 'wood':
        for yy in range(y + 2, y + h - 1, 3):
            g.rect(x + 1, yy, w - 3, 1, 'wood_d')


def roof_gable(g, x, yb, w, rng, kind):
    c, d = ROOFS[kind]
    h = (w + 1) // 2 + rng.randint(-1, 1)
    for i in range(h):
        inset = round(i * (w / 2) / h)
        y = yb - 1 - i
        g.rect(x + inset - 1, y, w + 2 - 2 * inset, 1, c)
        g.rect(x + w // 2, y, max(1, (w + 2 - 2 * inset) // 2 - 0), 1, d)
    g.rect(x - 1, yb - 1, w + 2, 1, d)
    if kind == 'thatch':
        for _ in range(w // 3):
            px = rng.randint(x, x + w - 1)
            g.set(px, yb - 2 - rng.randint(0, max(0, h - 3)), 'soil')
    if kind == 'moss' or rng.random() < 0.3:
        for _ in range(2):
            g.set(rng.randint(x + 1, x + w - 2), yb - 2 - rng.randint(0, max(0, h // 2)), 'leaf' if kind != 'moss' else 'grass_l')
    return h


def roof_hip(g, x, yb, w, h, kind):
    c, d = ROOFS[kind]
    for i in range(h):
        y = yb - 1 - i
        inset = min(i, w // 3)
        g.rect(x - 1 + inset, y, w + 2 - 2 * inset, 1, c)
        g.rect(x + w // 2, y, (w + 2 - 2 * inset) // 2, 1, d)
    g.rect(x - 1, yb - 1, w + 2, 1, d)


def cone(g, cx, yb, r, h, kind):
    c, d = ROOFS[kind]
    for i in range(h):
        hw = max(0, round(r * (1 - i / h)))
        g.rect(cx - hw, yb - 1 - i, hw, 1, c)
        g.rect(cx, yb - 1 - i, hw + 1 if hw else 1, 1, d)


def crenels(g, x, y, w, mat):
    lit, base, dark = WALLS[mat]
    for xx in range(x, x + w, 2):
        g.rect(xx, y - 1, 1, 1, base if xx < x + w - 2 else dark)
    g.rect(x, y, w, 1, lit)


def door(g, cx, yb, w=3, h=4):
    g.rect(cx - w // 2, yb - h, w, h, 'ink')
    g.set(cx - w // 2 + w - 1, yb - h // 2, 'gold')


def window(g, x, y, lit=True):
    g.rect(x, y, 2, 2, 'ink')
    if lit:
        g.set(x, y + 1, 'gold')


def chimney(g, x, y, rng):
    g.rect(x, y, 2, 4, 'stone_d')
    g.set(x, y, 'stone')
    for i in range(rng.randint(1, 3)):
        g.set(x + i % 2, y - 2 - i * 2, 'stone_l')


def barrel(g, x, yb):
    g.rect(x, yb - 3, 2, 3, 'wood')
    g.set(x + 1, yb - 3, 'wood_d')
    g.set(x, yb - 2, 'wood_d')


def woodpile(g, x, yb, n):
    for i in range(n):
        g.set(x + i, yb - 1, 'soil')
        g.set(x + i, yb - 2, 'wood' if i % 2 else 'soil')


def banner(g, x, y):
    g.rect(x, y, 1, 6, 'ink')
    g.rect(x + 1, y, 3, 2, 'blue')
    g.set(x + 2, y + 1, 'gold')


def shadow(g, x, yb, w):
    for xx in range(x + 1, x + w + 2):
        if (xx, yb - 1) not in g.px:
            g.set(xx, yb, 'grass_d')


# ---------- generators (n = tiles; grid is n*16 wide, n*16 + 16 tall) ----------
def hovel(seed):
    rng = random.Random(f'hovel{seed}')
    g = Grid(16, 32)
    w = rng.randint(9, 11)
    x = (16 - w) // 2
    h = rng.randint(5, 7)
    yb = 30
    mat = rng.choice(['plaster', 'wood', 'stone'])
    wall(g, x, yb - h, w, h, mat)
    roof_gable(g, x, yb - h, w, rng, rng.choice(['thatch', 'thatch', 'red', 'moss']))
    door(g, 8, yb, 2, 3)
    if rng.random() < 0.7:
        window(g, x + 1, yb - h + 1)
    if rng.random() < 0.6:
        chimney(g, x + w - 3, yb - h - 5, rng)
    if rng.random() < 0.5:
        barrel(g, x + w + 1, yb)
    elif rng.random() < 0.5:
        woodpile(g, x - 3, yb, 3)
    shadow(g, x, yb, w)
    return g


def tree(seed, small=False):
    rng = random.Random(f'tree{seed}')
    g = Grid(16, 24)
    r = rng.randint(3, 4) if small else rng.randint(4, 6)
    cx, cy = 8 + rng.randint(-1, 1), 22 - 3 - r
    g.rect(cx, cy + r - 1, 1, 22 - cy - r + 1, 'wood_d')
    g.set(cx - 1, 21, 'wood')
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            d = (x * x + y * y) ** 0.5
            if d <= r + rng.uniform(-0.6, 0.3):
                c = 'leaf'
                if x + y > r * 0.6:
                    c = 'leaf_d'
                elif x + y < -r * 0.7:
                    c = 'grass_l'
                g.set(cx + x, cy + y, c)
    for _ in range(r):
        g.set(cx + rng.randint(-r + 1, r - 1), cy + rng.randint(-r + 1, r - 1), rng.choice(['leaf_d', 'grass_l']))
    for x in range(cx - r + 1, cx + r + 2):
        g.set(x, 22, 'grass_d')
    return g


def pine(seed):
    rng = random.Random(f'pine{seed}')
    g = Grid(16, 24)
    cx = 8
    h = rng.randint(12, 15)
    g.rect(cx, 19, 1, 3, 'wood_d')
    for i in range(h):
        hw = max(1, round((h - i) * 0.42))
        y = 20 - i
        g.rect(cx - hw, y, hw, 1, 'leaf')
        g.rect(cx, y, hw + 1, 1, 'leaf_d')
        if i % 4 == 1:
            g.set(cx - hw, y, 'grass_l')
    for x in range(cx - 3, cx + 5):
        g.set(x, 22, 'grass_d')
    return g


def keep(seed):
    rng = random.Random(f'keep{seed}')
    g = Grid(48, 64)
    yb = 62
    roofk = rng.choice(['slate', 'slate', 'red'])
    # curtain wall
    wall(g, 8, yb - 16, 32, 16, 'stone')
    crenels(g, 8, yb - 16, 32, 'stone')
    # keep tower
    th = rng.randint(28, 34)
    tw = rng.choice([12, 14])
    tx = 24 - tw // 2
    wall(g, tx, yb - 16 - th + 10, tw, th - 10, 'stone')
    if rng.random() < 0.5:
        roof_hip(g, tx, yb - 16 - th + 10, tw, 8, roofk)
    else:
        crenels(g, tx, yb - 16 - th + 10, tw, 'stone')
    window(g, 23, yb - th, rng.random() < 0.6)
    banner(g, 24, yb - 16 - th + 1 - (8 if g.px.get((24, yb - 16 - th + 9)) in ('slate', 'red', 'ink', 'red_d') else 0))
    # side towers
    for x0 in (3, 37):
        h2 = rng.randint(22, 26)
        wall(g, x0, yb - h2, 8, h2, 'stone')
        if rng.random() < 0.65:
            cone(g, x0 + 4, yb - h2, 5, 8, roofk)
        else:
            crenels(g, x0, yb - h2, 8, 'stone')
        window(g, x0 + 3, yb - h2 + 5, False)
    door(g, 24, yb, 6, 7)
    g.rect(22, yb - 7, 4, 1, 'stone_d')
    if rng.random() < 0.6:
        banner(g, 15, yb - 14)
        banner(g, 31, yb - 14)
    shadow(g, 3, yb, 42)
    return g


def woodcutter(seed=1):
    rng = random.Random(f'wc{seed}')
    g = Grid(16, 32)
    wall(g, 3, 24, 9, 6, 'wood')
    roof_gable(g, 3, 24, 9, rng, 'red')
    door(g, 8, 30, 2, 3)
    woodpile(g, 12, 30, 4)
    g.rect(12, 26, 4, 2, 'soil')
    shadow(g, 3, 30, 9)
    return g


def hunter_lodge(seed=1):
    rng = random.Random(f'hl{seed}')
    g = Grid(16, 32)
    wall(g, 3, 24, 10, 6, 'wood')
    roof_gable(g, 3, 24, 10, rng, 'moss')
    door(g, 8, 30, 2, 3)
    g.set(7, 16, 'stone_l')
    g.set(9, 16, 'stone_l')
    g.set(6, 15, 'stone_l')
    g.set(10, 15, 'stone_l')
    g.rect(13, 25, 1, 5, 'wood_d')
    g.rect(14, 26, 2, 3, 'soil')
    shadow(g, 3, 30, 10)
    return g


def mill(seed=1):
    rng = random.Random(f'mill{seed}')
    g = Grid(32, 48)
    yb = 46
    wall(g, 11, yb - 20, 10, 20, 'plaster')
    cone(g, 16, yb - 20, 6, 7, 'red')
    door(g, 16, yb, 3, 4)
    window(g, 15, yb - 13)
    cx, cy = 16, yb - 24
    for i in range(1, 15):
        g.set(cx - i, cy - i // 2 * 0 - i, 'wood_d') if False else None
    for dx, dy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
        for i in range(1, 15):
            g.set(cx + dx * i, cy + dy * i, 'wood_d')
            if 5 < i < 14:
                g.set(cx + dx * i + (dy if dx == dy else 0), cy + dy * i + (0 if dx == dy else dx), 'stone_l')
                g.set(cx + dx * i + (1 if dx > 0 else -1) * (1 if dx != dy else 0), cy + dy * i + (1 if dx == dy else 0), 'stone_l')
    g.rect(cx - 1, cy - 1, 2, 2, 'ink')
    g.rect(23, yb - 3, 2, 3, 'stone_l')
    shadow(g, 11, yb, 10)
    return g


def barracks(seed=1):
    rng = random.Random(f'bar{seed}')
    g = Grid(32, 48)
    yb = 46
    wall(g, 22, yb - 30, 8, 30, 'stone')
    crenels(g, 22, yb - 30, 8, 'stone')
    banner(g, 26, yb - 37)
    window(g, 25, yb - 24, False)
    wall(g, 3, yb - 12, 20, 12, 'stone')
    roof_hip(g, 3, yb - 12, 20, 7, 'slate')
    door(g, 16, yb, 3, 5)
    g.rect(6, yb - 8, 2, 2, 'blue')
    g.set(7, yb - 8, 'gold')
    for x in (1, 3):
        g.rect(x, yb - 9, 1, 9, 'wood_d')
        g.set(x, yb - 10, 'stone_l')
    shadow(g, 3, yb, 27)
    return g


def stockpile(seed=1):
    rng = random.Random(f'sp{seed}')
    g = Grid(48, 64)
    yb = 62
    g.rect(3, 20, 42, 42, 'soil')
    for _ in range(40):
        g.set(rng.randint(4, 43), rng.randint(21, 60), 'soil_d')
    wall(g, 5, 22, 20, 8, 'wood')
    roof_hip(g, 5, 22, 20, 6, 'red')
    for i in range(4):
        woodpile(g, 8, 40 - i * 2, 10 - i * 2)
    for x, y in ((30, 40), (34, 40), (32, 37), (36, 43)):
        g.rect(x, y, 3, 3, 'stone')
        g.set(x + 2, y + 2, 'stone_d')
        g.set(x, y, 'stone_l')
    for x in (12, 15):
        g.rect(x, 52, 3, 4, 'stone_l')
        g.set(x + 2, 55, 'stone')
    barrel(g, 34, 56)
    barrel(g, 37, 57)
    for x in range(3, 45):
        if not 20 <= x <= 27:
            g.set(x, 61, 'wood')
            if x % 4 == 3:
                g.set(x, 60, 'wood_d')
    banner(g, 42, 14)
    return g


def field(seed=1):
    rng = random.Random(f'f{seed}')
    g = Grid(48, 64)
    g.rect(2, 18, 44, 44, 'soil')
    for y in range(19, 61, 3):
        g.rect(3, y, 42, 1, 'soil_d')
    g.rect(5, 22, 20, 16, 'gold')
    for y in range(23, 38, 2):
        for x in range(5, 25):
            if rng.random() < 0.25:
                g.set(x, y, 'soil')
    wall(g, 32, 24, 10, 6, 'plaster')
    roof_gable(g, 32, 24, 10, rng, 'thatch')
    door(g, 37, 30, 2, 3)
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


TBASE = {'grass': ('grass', ['grass_l', 'grass_d'], 0.09), 'forest': ('grass_d', ['leaf_d', 'grass'], 0.12), 'rock': ('stone', ['stone_d', 'stone_l'], 0.12),
         'water': ('water', ['stone_l'], 0.015), 'fertile': ('soil', ['soil_d'], 0.1)}


def ground(w_tiles, h_tiles):
    g = Grid(w_tiles * 16, h_tiles * 16)
    for ty in range(h_tiles):
        for tx in range(w_tiles):
            t = terr(tx, ty)
            base, var, dens = TBASE[t]
            rng = random.Random(f'{tx},{ty}')
            g.rect(tx * 16, ty * 16, 16, 16, base)
            for _ in range(int(256 * dens)):
                x, y = rng.randint(0, 15), rng.randint(0, 15)
                g.set(tx * 16 + x, ty * 16 + y, rng.choice(var))
                if t == 'water':
                    g.set(tx * 16 + x + 1, ty * 16 + y, 'stone_l')
    # soften borders: dither one pixel band where terrains meet
    rng = random.Random(3)
    for ty in range(h_tiles):
        for tx in range(w_tiles):
            t = terr(tx, ty)
            for dx, dy in ((1, 0), (0, 1)):
                n = terr(tx + dx, ty + dy)
                if n == t:
                    continue
                for k in range(16):
                    for depth in range(rng.randint(1, 3)):
                        if dx:
                            x, y = tx * 16 + 15 + (depth if rng.random() < 0.5 else -depth), ty * 16 + k
                        else:
                            x, y = tx * 16 + k, ty * 16 + 15 + (depth if rng.random() < 0.5 else -depth)
                        src = t if rng.random() < 0.5 else n
                        g.set(x, y, TBASE[src][0])
    return g


def boulder(seed):
    rng = random.Random(f'b{seed}')
    g = Grid(12, 10)
    w = rng.randint(6, 9)
    h = rng.randint(4, 6)
    x0 = (12 - w) // 2
    for y in range(h):
        inset = 1 if y in (0, h - 1) else 0
        g.rect(x0 + inset, 8 - h + y, w - 2 * inset, 1, 'stone')
    g.rect(x0 + 1, 8 - h, w // 2, 1, 'stone_l')
    g.rect(x0 + w - 2, 8 - h + 1, 1, h - 1, 'stone_d')
    g.rect(x0 + 1, 8, w, 1, 'stone_d')
    if rng.random() < 0.6:
        g.set(x0 + 2, 8 - h + 1, 'grass')
    return g


# ---------- units: 6x8 logical (24x32 shown) ----------
def unit(kind, d, fr):
    g = Grid(6, 8)
    body = {'peasant': ('soil', 'soil_d'), 'soldier': ('blue', 'ink'), 'hunter': ('leaf', 'leaf_d')}[kind]
    hood = {'peasant': 'stone_l', 'soldier': 'stone', 'hunter': 'leaf_d'}[kind]
    l1, l2 = (7, 7) if fr == 0 else (6, 7)
    g.set(2, l1, 'ink')
    g.set(3, l2 if fr == 0 else 7, 'ink')
    if fr == 1:
        g.set(3, 6, 'ink')
        g.set(2, 6, 'ink')
        g.px.pop((2, 7), None)
    g.rect(1, 3, 4, 3, body[0])
    g.rect(4 if d != 'w' else 1, 3, 1, 3, body[1])
    hx = {'s': 2, 'n': 2, 'e': 3, 'w': 1}[d]
    g.rect(hx, 1, 2, 2, 'skin' if d != 'n' else hood)
    g.rect(hx, 0, 2, 1, hood)
    if d == 'e':
        g.set(hx + 1, 1, 'skin')
    if kind == 'soldier':
        sx = {'s': 0, 'n': 5, 'e': 5, 'w': 0}[d]
        for y in range(0, 8):
            g.set(sx, y, 'wood_d')
        g.set(sx, 0, 'stone_l')
    return g


def icon(name):
    g = Grid(8, 8)
    if name == 'wood':
        g.rect(1, 4, 6, 2, 'wood')
        g.rect(2, 2, 5, 2, 'wood_d')
        g.set(6, 4, 'soil')
        g.set(6, 2, 'soil')
    elif name == 'stone':
        g.rect(1, 3, 6, 4, 'stone')
        g.rect(2, 2, 3, 1, 'stone_l')
        g.rect(5, 4, 2, 3, 'stone_d')
    elif name == 'apple':
        g.rect(2, 2, 5, 5, 'red')
        g.rect(5, 3, 2, 4, 'red_d')
        g.set(3, 3, 'stone_l')
        g.set(4, 1, 'leaf')
    elif name == 'meat':
        g.rect(3, 1, 4, 4, 'red')
        g.rect(5, 3, 2, 2, 'red_d')
        g.set(2, 5, 'stone_l')
        g.set(1, 6, 'stone_l')
    elif name == 'bread':
        g.rect(1, 3, 6, 3, 'soil')
        g.rect(2, 2, 4, 1, 'gold')
        g.rect(5, 4, 2, 2, 'soil_d')
    elif name == 'gold':
        g.rect(2, 1, 4, 6, 'gold')
        g.rect(1, 2, 6, 4, 'gold')
        g.rect(5, 3, 1, 3, 'soil')
        g.set(3, 2, 'stone_l')
    elif name in ('people', 'smile'):
        g.rect(2, 1, 3, 3, 'skin')
        g.rect(1, 4, 5, 3, 'soil' if name == 'people' else 'leaf')
    return g


# ---------- assemble ----------
def symbol(sid, g):
    return f'<symbol id="{sid}" viewBox="0 0 {g.w} {g.h}">{g.svg()}</symbol>'


def pix_svg(g, scale, label=''):
    return f'<svg width="{g.w * scale}" height="{g.h * scale}" viewBox="0 0 {g.w} {g.h}" shape-rendering="crispEdges" aria-hidden="true">{g.svg()}</svg>'


def main():
    W, H = 30, 17
    scene = ground(W, H)
    # fertile field area (tiles 7..18 x 10..15) is a building-like overlay
    objs = []
    rng = random.Random(5)
    placed = [(keep(1), 13, 4, 3), (stockpile(), 17, 3, 3), (barracks(), 9, 7, 2), (woodcutter(), 7, 4, 1), (hunter_lodge(), 5, 11, 1),
              (hovel(2), 10, 2, 1), (hovel(5), 11, 2, 1), (hovel(7), 20, 6, 1), (mill(), 19, 9, 2), (field(), 9, 10, 3), (field(3), 12, 10, 3)]
    occ = set()
    for g, tx, ty, n in placed:
        objs.append(((ty + n) * 16, g, tx * 16, (ty + n) * 16 - g.h))
        for a in range(tx, tx + n):
            for b in range(ty - 1, ty + n):
                occ.add((a, b))
    for i in range(520):
        x, y = rng.randint(0, W * 16 - 1), rng.randint(4, H * 16 - 1)
        t = terr(x // 16, y // 16)
        if (x // 16, y // 16) in occ:
            continue
        if t == 'forest':
            g = pine(i) if rng.random() < 0.35 else tree(i, small=rng.random() < 0.4)
            objs.append((y, g, x - 8, y - 22))
        elif t == 'grass' and rng.random() < 0.05:
            g = tree(i)
            objs.append((y, g, x - 8, y - 22))
        elif t == 'rock' and rng.random() < 0.45:
            g = boulder(i)
            objs.append((y, g, x - 6, y - 9))
    # path
    for x in range(118, 300):
        y = 100 + int(10 * __import__('math').sin(x / 30))
        for k in range(4):
            if (x // 16, (y + k) // 16) not in occ:
                scene.set(x, y + k, 'soil' if k in (1, 2) else 'soil_d')
    units = [('peasant', 'e', 0, 140, 104), ('peasant', 'w', 1, 180, 112), ('peasant', 's', 0, 250, 132), ('peasant', 'n', 1, 284, 190), ('peasant', 'e', 1, 330, 70),
             ('soldier', 's', 0, 218, 124), ('soldier', 's', 1, 238, 124), ('hunter', 'w', 0, 74, 186)]
    for kind, d, fr, x, y in units:
        objs.append((y + 8, unit(kind, d, fr), x, y))
    objs.sort(key=lambda o: o[0])
    for _, g, x, y in objs:
        scene.blit(g, x, y)
    scene_svg = scene.svg()

    def icon_svg(i, size):
        return f'<svg width="{size}" height="{size}" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">{icon(i).svg()}</svg>'

    thumbs = {'woodcutter': woodcutter(), 'hunter_lodge': hunter_lodge(), 'mill': mill(), 'hovel': hovel(2), 'stockpile': stockpile(), 'barracks': barracks()}

    def thumb(bid, hgt=72):
        g = thumbs[bid]
        return f'<svg width="{round(hgt * g.w / g.h)}" height="{hgt}" viewBox="0 0 {g.w} {g.h}" shape-rendering="crispEdges" aria-hidden="true">{g.svg()}</svg>'

    theme = dict(bar='#26232b', bar_edge='border-bottom: 2px solid #3d3944', bar_edge_b='border-top: 2px solid #3d3944', chip='#35313c', chip2='#ece4d0',
                 chip_border='', r=4, text='#f1ead8', muted='#b3aa9a', title='#e0b552', good='#a6d06a', accent='#e0b552', on_accent='#26232b',
                 btn_border='none', card='#ece4d0', card_text='#26232b', card_border='2px solid transparent', card_sel='2px solid #e0b552',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=lambda b: thumb(b, 64), panel='#ece4d0', panel_text='#26232b', panel_muted='#5e574c', panel_border='box-shadow: 4px 4px 0 rgba(0,0,0,0.35)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                 thumb_bg=C['grass'], panel_thumb=thumb('barracks', 84), track='#d6ccb4', danger=C['red'],
                 panel_rows=[('people', 'Vojáci', 60, C['blue'], '3 / 5'), ('bread', 'Chléb', 40, C['gold'], '4 / 10'), ('smile', 'Výcvik', 70, C['leaf'], '70 %')])

    seeds_row = ''
    for name, fn in (('hovel', hovel), ('tree', tree), ('keep', keep)):
        cells = ''.join(f'<div style="display: flex; flex-direction: column; gap: 4px; align-items: center">{pix_svg(fn(s), 4 if name != "keep" else 2)}<span style="font-size: 13px; color: #6b6457">seed {s}</span></div>' for s in range(1, 9))
        seeds_row += f'<div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: 17px; font-weight: 700">{name}</span><div style="display: flex; gap: 18px; align-items: flex-end; background: {C["grass"]}; padding: 12px; border-radius: 4px">{cells}</div></div>'

    def part(g, label, scale=4):
        return f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><div style="background: #d9d0bb; padding: 6px">{pix_svg(g, scale)}</div><span style="font-size: 14px; font-weight: 700">{label}</span></div>'
    parts = ''
    for mat in ('stone', 'wood', 'plaster'):
        g = Grid(12, 8)
        wall(g, 1, 1, 10, 6, mat)
        parts += part(g, f'zeď: {mat}')
    for kind, label in (('red', 'sedlo: taška'), ('thatch', 'sedlo: sláma'), ('moss', 'sedlo: mech')):
        g = Grid(14, 9)
        roof_gable(g, 2, 8, 10, random.Random(1), kind)
        parts += part(g, label)
    g = Grid(14, 8)
    roof_hip(g, 2, 7, 10, 5, 'slate')
    parts += part(g, 'valba: břidlice')
    g = Grid(12, 10)
    cone(g, 6, 9, 5, 8, 'slate')
    parts += part(g, 'kužel')
    g = Grid(12, 6)
    crenels(g, 1, 3, 10, 'stone')
    wall(g, 1, 4, 10, 2, 'stone')
    parts += part(g, 'cimbuří')
    g = Grid(24, 8)
    door(g, 2, 7)
    window(g, 6, 3)
    chimney(g, 10, 3, random.Random(2))
    barrel(g, 14, 7)
    woodpile(g, 17, 7, 3)
    banner(g, 21, 1)
    parts += part(g, 'razítka: dveře, okno, komín, sud, dříví, korouhev')

    units_row = ''
    for kind in ('peasant', 'soldier'):
        for d in ('s', 'e', 'n', 'w'):
            for fr in (0, 1):
                units_row += f'<div style="display: flex; flex-direction: column; gap: 4px; align-items: center">{pix_svg(unit(kind, d, fr), 8)}<span style="font-size: 12px; font-weight: 700">{kind[0]} {d}{fr}</span></div>'
    icons_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{icon_svg(i, 32)}{icon_svg(i, 64)}<span style="font-size: 14px; font-weight: 700">{i}</span></div>' for i in ('wood', 'stone', 'apple', 'meat', 'bread', 'gold'))
    pal = [(n, C[k]) for n, k in ROLES]
    terrain_demo = ''
    tg = ground(6, 3)
    terrain_demo = pix_svg(tg, 4)

    Ht = 4100
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs><symbol id="g-scene" viewBox="0 0 {W * 16} {H * 16}">{scene_svg}</symbol></defs></svg>
<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: {C['grass']}">
  <svg width="1920" height="1088" viewBox="0 0 480 272" shape-rendering="crispEdges" role="img" aria-label="Pixelová mapa: pevnost, sklad, kasárna, pole, les, skála a voda"><use href="#g-scene" width="480" height="272"/></svg>
  {hud(theme, lambda i, s: icon_svg(i, s))}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 52px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #8c6a1f">Explorace G · slug pixel</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">Generativní pixel art</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Hra kreslí sprity sama v kódu. 16 pixelů na dlaždici, zvětšení ×4 bez vyhlazení na naši mřížku 64 px. Budova = zeď + typ střechy + razítka dveří a oken + pár drobností podle seedu. Každá chatrč a každý strom je trochu jiný, zadarmo.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6b6457">Pohled 3/4 jako teď. Světlo zleva nahoře: světlý sloupec vlevo, tmavé 2 px vpravo, tmavý spodní řádek. Obrys jen na otvorech, ne kolem všeho.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta: 20 barev</h3>
      <div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px">{swatches(pal, '')}</div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Písmo</h3>
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Fraunces + Source Sans 3 zůstávají. Ostrý vektorový text nad pixelovou mapou se nebije, naopak odděluje rozhraní od světa. Pixelové písmo by mělo potíže s háčky a čárkami a v malých velikostech by bylo hůř čitelné.</p>
      <p style="margin: 0; font-weight: 700; font-size: 28px; font-variant-numeric: tabular-nums">1 250 zlata · 14 / 20 · +3</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stavebnice a pravidla (×4)</h3>
    <div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-end">{parts}</div>
    <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6b6457">Pravidla generátoru: šířka a výška zdi ±1 až 2 px podle seedu, materiál a typ střechy z povoleného seznamu pro daný typ budovy, dveře vždy dole uprostřed, okna jen na světlé straně, 0 až 2 drobnosti (komín s kouřem, sud, dříví, mech na střeše). Strom: kruh s nepravidelným okrajem, světlé pixely vlevo nahoře, tmavé vpravo dole.</p>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stejná budova, 8 seedů</h3>
    {seeds_row}
  </div>

  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén bez mřížky</h3>
      {terrain_demo}
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Každá dlaždice má šum pixelů ze seedu podle souřadnic, takže se nikdy neopakuje a hrany splynou. Na hranici terénů se 1 až 3 px pruh náhodně prolne. Stromy, borovice a balvany jsou volné decaly, každý jiný.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Postavy (2 snímky) a ikony</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end">{units_row}</div>
      <p style="margin: 0; font-size: 15px; color: #6b6457">Poddaný a voják ve 4 směrech (s, e, n, w), snímek 0 a 1. 6×8 pixelů, ve hře 24×32.</p>
      <div style="display: flex; gap: 20px; align-items: flex-end">{icons_row}</div>
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5× (zvětšení ×2)</h3>
      <svg width="960" height="544" viewBox="0 0 480 272" shape-rendering="crispEdges" role="img" aria-label="Mapa v polovičním měřítku"><use href="#g-scene" width="480" height="272"/></svg>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> střední až vysoké podle kvality generátoru. Živost z variant: vesnice nikdy nevypadá jako kopírovaná.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> dobrá při ×4. V 0,5× (×2) drží siluety, drobné detaily mizí, což nevadí.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nejnižší: žádné soubory, jen pravidla. Nová budova = jedna funkce z dílů.</p>
      <p style="margin: 0"><strong>Implementace:</strong> malá. Generátor ve view vrstvě kreslí do textur Phaseru při startu (nebo do cache podle seedu), škálování nearest neighbour. Simulace beze změny.</p>
      <p style="margin: 0"><strong>Riziko:</strong> vzhled stojí na generátoru. Špatná pravidla dají šum nebo retro klišé; dobrá dají klidný, vlastní svět. Pozor na příliš mnoho barev v jedné budově.</p>
      <p style="margin: 0; color: #6b6457">Tady generátor běží v Pythonu se stejnými pravidly a seedy, jaké by měl JS ve hře.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {Ht}px; position: relative; overflow: hidden; background: #f1ebde; color: #26232b'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace G: Generativní pixel art', root, body, Ht))
    print('pixel ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
