"""Exploration G5: Procedurální pixel art, živá mapa. Everything is code: algorithmically grown trees that change with
the season, long cast shadows projected from the real silhouettes of trees and buildings, desire paths that wear in where
peasants walk and grow back when unused, snow footprints that refill, weather particles, and OKLCH ramps (even lightness
steps, hue-shifted: cool shadows, warm light). 32 px per tile shown x2, near top-down 3/4 view, no outlines.

Renders PNGs with PIL. Usage: python3 design/explorace/tools/gen_pixel_live.py <outdir>
"""
import math
import os
import random
import sys
from PIL import Image
from gen_pixel_atmo import dith, vnoise
import gen_pixel_dream as D

OUTDIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/g5'
os.makedirs(OUTDIR, exist_ok=True)


# ---------- OKLCH ramps ----------
def oklch_to_rgb(L, C, h):
    a, b = C * math.cos(math.radians(h)), C * math.sin(math.radians(h))
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s

    def enc(v):
        v = max(0.0, min(1.0, v))
        return round(255 * (12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055))
    return (enc(r), enc(g), enc(bb))


def ramp(L0, L1, C, h0, h1, n=7):
    out = []
    for i in range(n):
        t = i / (n - 1)
        out.append(oklch_to_rgb(L0 + (L1 - L0) * t, C * (1 - 0.35 * abs(2 * t - 1)), h0 + (h1 - h0) * t))
    return out


R = {
    'grass_spring': ramp(0.46, 0.92, 0.13, 168, 108), 'grass_summer': ramp(0.38, 0.88, 0.17, 178, 112),
    'grass_autumn': ramp(0.40, 0.86, 0.11, 125, 78), 'snow': ramp(0.66, 0.94, 0.045, 290, 240, 5) + [oklch_to_rgb(0.965, 0.03, 55), oklch_to_rgb(0.99, 0.018, 80)],
    'leaf_spring': ramp(0.50, 0.93, 0.15, 160, 112, 5), 'blossom': ramp(0.66, 0.96, 0.09, 345, 385, 5),
    'leaf_summer': ramp(0.30, 0.82, 0.16, 182, 122, 6), 'leaf_autumn': ramp(0.42, 0.86, 0.17, 28, 82, 6),
    'conifer': ramp(0.24, 0.62, 0.08, 205, 150, 5), 'bark': ramp(0.24, 0.56, 0.05, 300, 410, 5),
    'water': ramp(0.46, 0.95, 0.11, 232, 195, 6), 'ice': ramp(0.74, 0.97, 0.045, 232, 205, 5),
    'path': ramp(0.55, 0.86, 0.06, 40, 75, 6), 'path_snow': ramp(0.58, 0.86, 0.035, 285, 250, 5),
    'stone': ramp(0.46, 0.93, 0.03, 285, 435, 6),
}
SEASON_GRASS = {'spring': 'grass_spring', 'summer': 'grass_summer', 'autumn': 'grass_autumn', 'winter': 'snow'}
FLOWERS = {'spring': [(255, 182, 214), (255, 255, 255), (255, 232, 120), (190, 170, 255)], 'summer': [(255, 140, 190), (110, 180, 255), (255, 226, 90), (255, 255, 255)]}
SHADOW_TINT = oklch_to_rgb(0.32, 0.06, 275)


def pick(r, v, x, y):
    rr = R[r]
    v = max(0.0, min(0.999, v))
    p = v * (len(rr) - 1)
    i = int(p)
    return rr[min(i + 1, len(rr) - 1)] if dith(x, y, p - i) else rr[i]


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# ---------- objects: pixel dict + base point ----------
class Obj:
    def __init__(self, w, h, bx, by):
        self.w, self.h, self.bx, self.by = w, h, bx, by
        self.p = {}
        self.emit, self.windows = [], set()

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[(x, y)] = c


def line(o, x0, y0, x1, y1, c, w=1):
    n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 1.4))
    for i in range(n + 1):
        t = i / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        for dx in range(w):
            o.set(int(round(x)) + dx, int(round(y)), c(int(round(x)) + dx, int(round(y))) if callable(c) else c)


def grow_tree(seed, season, scale=1.0, conifer=None):
    """Recursive branching: trunk, 2 to 3 children per node, angle and length jitter; season decides the tips."""
    rng = random.Random(f'tree{seed}')
    W, H = 48, 56
    o = Obj(W, H, 24, 53)
    if conifer is None:
        conifer = rng.random() < 0.28
    if conifer:
        h = int(rng.randint(26, 36) * scale)
        line(o, 24, 53, 24, 53 - 6, lambda x, y: R['bark'][1], 2)
        for i in range(h):
            y = 47 - i
            hw = max(1, round((h - i) * 0.42))
            for x in range(24 - hw, 24 + hw + 1):
                t = (x - (24 - hw)) / max(1, 2 * hw)
                c = pick('conifer', 0.85 - 0.7 * t - 0.15 * ((i % 6) / 6), x, y)
                if season == 'winter' and (i % 6 in (0, 1)) and dith(x, y, 0.75 - t * 0.4):
                    c = pick('snow', 0.9 - t * 0.5, x, y)
                o.set(x, y, c)
        return o
    tips = []
    trunk_len = rng.uniform(10, 14) * scale

    def branch(x, y, ang, ln, depth):
        x1, y1 = x + math.cos(ang) * ln, y + math.sin(ang) * ln
        w = 2 if depth == 0 else 1
        line(o, x, y, x1, y1, lambda px, py: pick('bark', 0.25 + 0.4 * (depth / 5), px, py), w)
        if season == 'winter' and depth >= 1:
            line(o, x, y - 1, x1, y1 - 1, lambda px, py: pick('snow', 0.95, px, py) if dith(px, py, 0.55) else None, 1)
        if depth >= 4 or ln < 2.5:
            tips.append((x1, y1))
            return
        for k in range(rng.choice([2, 2, 3])):
            spread = rng.uniform(0.35, 0.65) * (1 if k % 2 else -1) + rng.uniform(-0.12, 0.12)
            branch(x1, y1, ang + spread, ln * rng.uniform(0.66, 0.78), depth + 1)
    branch(24, 53, -math.pi / 2 + rng.uniform(-0.08, 0.08), trunk_len, 0)
    o.p = {k: v for k, v in o.p.items() if v is not None}
    if season == 'winter':
        return o
    cx = sum(t[0] for t in tips) / len(tips)
    cy = sum(t[1] for t in tips) / len(tips)
    rad = {'spring': 3.2, 'summer': 4.6, 'autumn': 3.8}[season] * scale
    leaf = {'spring': 'leaf_spring', 'summer': 'leaf_summer', 'autumn': 'leaf_autumn'}[season]
    keep_tip = {'spring': 0.85, 'summer': 1.0, 'autumn': 0.7}[season]
    blossom_tree = season == 'spring' and rng.random() < 0.45
    for tx, ty in tips:
        if rng.random() > keep_tip:
            continue
        r = rad * rng.uniform(0.8, 1.2)
        for yy in range(int(ty - r - 1), int(ty + r + 2)):
            for xx in range(int(tx - r - 1), int(tx + r + 2)):
                d = math.hypot(xx - tx, yy - ty)
                if d <= r:
                    lit = 0.62 + ((cx - xx) + (cy - yy)) / (6 * rad) - d / (3 * r)
                    c = pick('blossom' if blossom_tree and rng.random() < 0.7 else leaf, lit, xx, yy)
                    o.set(xx, yy, c)
    if season == 'summer' or blossom_tree:
        for _ in range(int(6 * scale)):
            tx, ty = rng.choice(tips)
            o.set(int(tx) + rng.randint(-2, 2), int(ty) + rng.randint(-3, 0), (255, 248, 200) if season == 'summer' else (255, 255, 255))
    return o


def snow_cap(o, depth=2):
    cols = {}
    for (x, y) in o.p:
        cols[x] = min(cols.get(x, 999), y)
    for x, y0 in cols.items():
        for y in range(y0, y0 + depth + (1 if x % 3 == 0 else 0)):
            if (x, y) in o.p and o.p[(x, y)] != 'SH':
                o.p[(x, y)] = pick('snow', 0.95 - 0.25 * ((x - min(cols)) / max(1, len(cols))), x, y)


SOILS = set(D.RAMP['soil']) | set(D.RAMP['wheat'])


def building(g, season, ox, oy):
    """Wrap a G4 building as an object with a base line; recolour fields and cap roofs by season."""
    o = Obj(g.w, g.h, g.w // 2, g.h - 4)
    for (x, y), c in g.p.items():
        if c == 'SH':
            continue
        if c in SOILS:
            lum = sum(c) / 765
            if season == 'winter':
                c = pick('snow', 0.4 + lum * 0.6, x, y)
            elif season == 'autumn' and c in D.RAMP['wheat']:
                c = pick('path', 0.5 + lum * 0.4, x, y)
            elif season == 'spring' and c in D.RAMP['wheat']:
                c = pick('leaf_spring', 0.35 + lum * 0.4, x, y)
        o.p[(x, y)] = c
    o.emit, o.windows = g.emit, g.windows
    if season == 'winter':
        snow_cap(o, 2)
    return o


# ---------- map ----------
def terr(tx, ty):
    if tx <= 4 - (ty > 8) and ty <= 11 or (tx <= 6 and ty <= 3):
        return 'forest'
    if tx >= 23 and ty <= 4 or (tx >= 26 and ty <= 6):
        return 'rock'
    if tx >= 26 and ty >= 9:
        return 'water'
    return 'grass'


W, H = 960, 544
PLACED = [('keep', 13, 4, 3), ('stockpile', 17, 3, 3), ('barracks', 9, 7, 2), ('wc', 7, 4, 1), ('hl', 5, 11, 1), ('hovel2', 10, 2, 1),
          ('hovel5', 11, 2, 1), ('hovel7', 20, 6, 1), ('mill', 19, 9, 2), ('field', 9, 10, 3), ('field2', 12, 10, 3)]
MAKERS = {'keep': lambda: D.keep(1), 'stockpile': D.stockpile, 'barracks': D.barracks, 'wc': lambda: D.simple('wc', 18, 11, 'wood', 'red', 1),
          'hl': lambda: D.simple('hl', 18, 11, 'wood', 'moss', 1), 'hovel2': lambda: D.hovel(2), 'hovel5': lambda: D.hovel(5), 'hovel7': lambda: D.hovel(7),
          'mill': D.mill, 'field': D.field, 'field2': D.field}


def doors():
    out = {}
    for name, tx, ty, n in PLACED:
        out[name] = (int((tx + n / 2) * 32), (ty + n) * 32)
    return out


ROUTES = [('hovel2', 'keep'), ('hovel5', 'keep'), ('wc', 'stockpile'), ('keep', 'stockpile'), ('field', 'mill'), ('mill', 'keep'), ('hl', 'keep'),
          ('hovel7', 'stockpile'), ('barracks', 'keep'), ('field2', 'keep')]


def wear_map(steps, decay_after=None, decay_steps=0, seed=3, routes=ROUTES):
    """Walkers add wear along jittered routes; unused wear decays back towards zero."""
    rng = random.Random(seed)
    wm = {}
    dp = doors()
    for s in range(steps):
        for a, b in routes:
            (x0, y0), (x1, y1) = dp[a], dp[b]
            mx, my = (x0 + x1) / 2 + rng.uniform(-30, 30), (y0 + y1) / 2 + rng.uniform(-20, 20)
            off = rng.gauss(0, 3.2)
            n = int(math.hypot(x1 - x0, y1 - y0) / 2)
            for i in range(n + 1):
                t = i / max(1, n)
                x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1 + off
                y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1 + off * 0.5
                for dx in (-2, -1, 0, 1, 2):
                    for dy in (-1, 0, 1):
                        k = (int(x) + dx, int(y) + dy)
                        wm[k] = min(1.0, wm.get(k, 0) + (0.05 if abs(dx) < 2 and dy == 0 else 0.025))
    for _ in range(decay_steps):
        for k in list(wm):
            wm[k] *= 0.8
    return wm


def ground(season, wm, seed=1, ox=0, oy=0, w=W, h=H):
    img = Image.new('RGB', (w, h))
    px = img.load()
    n1, n2, n3 = vnoise(seed, 46), vnoise(seed + 7, 10), vnoise(seed + 13, 22)
    rng = random.Random(seed)
    g = SEASON_GRASS[season]
    for y in range(h):
        for x in range(w):
            jx, jy = x + (n2(x, y) - 0.5) * 20, y + (n2(x + 99, y) - 0.5) * 20
            t = terr(int(jx // 32) + ox, int(jy // 32) + oy)
            v = n1(x, y) * 0.65 + n2(x, y) * 0.35
            wv = wm.get((x, y), 0)
            if t in ('grass', 'forest'):
                base = 0.22 + v * 0.6 - (0.18 if t == 'forest' else 0)
                c = pick(g, base, x, y)
                if season in FLOWERS and t == 'grass' and wv < 0.1 and rng.random() < 0.006 + 0.07 * max(0, n3(x, y) - 0.64):
                    c = rng.choice(FLOWERS[season])
                if season == 'autumn' and rng.random() < 0.02 + 0.05 * (t == 'forest'):
                    c = pick('leaf_autumn', rng.random(), x, y)
            elif t == 'rock':
                c = pick('stone' if season != 'winter' else 'snow', 0.35 + v * 0.5, x, y)
            else:
                if season == 'winter':
                    c = pick('ice', 0.45 + v * 0.4, x, y)
                    if rng.random() < 0.003:
                        c = R['ice'][0]
                else:
                    band = 0.5 + 0.5 * math.sin((x * 0.6 + y * 1.8) / 9 + n1(x, y) * 4)
                    c = pick('water', 0.3 + band * 0.45, x, y)
                    if rng.random() < 0.004 + 0.03 * (band > 0.93):
                        c = R['water'][-1]
            if wv > 0.05 and t != 'water':
                pr = 'path_snow' if season == 'winter' else 'path'
                if wv > 0.5 or dith(x, y, wv / 0.5):
                    c = pick(pr, 0.3 + v * 0.4 + (0.12 if wv < 0.5 else 0), x, y)
            px[x, y] = c
    return img


def particles(img, season, rng, n=260, rain=False):
    px = img.load()
    for _ in range(n):
        x, y = rng.randint(0, W - 3), rng.randint(0, H - 4)
        if rain:
            for k in range(4):
                px[x + k // 2, y + k] = mix(px[x + k // 2, y + k], (200, 220, 255), 0.55)
        elif season == 'winter':
            px[x, y] = (250, 248, 255)
            if rng.random() < 0.5:
                px[x + 1, y] = mix(px[x + 1, y], (250, 248, 255), 0.5)
        elif season == 'autumn':
            c = pick('leaf_autumn', rng.random(), x, y)
            px[x, y] = c
            px[x + 1, y + 1] = c
        elif season == 'spring':
            px[x, y] = mix(px[x, y], (255, 245, 170), 0.7)
        else:
            if rng.random() < 0.4:
                px[x, y] = mix(px[x, y], (255, 250, 210), 0.65)


def compose(season, sun=(1.0, 0.4), night=False, wm=None, rain=False, footprints=False):
    wm = wm if wm is not None else wear_map(40)
    rng = random.Random(4)
    img = ground(season, wm)
    px = img.load()
    objs = []
    occ = set()
    for name, tx, ty, n in PLACED:
        o = building(MAKERS[name](), season, tx, ty)
        objs.append(((ty + n) * 32, o, tx * 32, (ty + n) * 32 - o.h))
        for a in range(tx, tx + n):
            for b in range(ty - 1, ty + n):
                occ.add((a, b))
    for i in range(700):
        x, y = rng.randint(0, W - 1), rng.randint(10, H - 1)
        t = terr(x // 32, y // 32)
        if (x // 32, y // 32) in occ or wm.get((x, y), 0) > 0.2:
            continue
        if t == 'forest' or (t == 'grass' and rng.random() < 0.035):
            o = grow_tree(i, season, scale=rng.uniform(0.8, 1.15) if t == 'forest' else 1.15)
            objs.append((y, o, x - o.bx, y - o.by))
        elif t == 'rock' and rng.random() < 0.4:
            b = D.boulder(i)
            o = Obj(b.w, b.h, b.w // 2, b.h - 2)
            o.p = {k: (pick('snow', 0.9, *k) if season == 'winter' and k[1] < 9 and v != 'SH' else v) for k, v in b.p.items() if v != 'SH'}
            objs.append((y, o, x - o.bx, y - o.by))
    units = [('peasant', 'e', 0, 280, 208), ('peasant', 'w', 1, 360, 224), ('peasant', 's', 0, 500, 266), ('peasant', 'n', 1, 568, 380),
             ('peasant', 'e', 1, 660, 140), ('soldier', 's', 0, 436, 250), ('soldier', 's', 1, 476, 250), ('peasant', 'w', 0, 148, 372)]
    for kind, d, fr, x, y in units:
        u = D.unit(kind, d, fr)
        o = Obj(16, 16, 8, 15)
        o.p = dict(u.p)
        objs.append((y + 15, o, x, y))
    objs.sort(key=lambda e: e[0])
    # cast shadows from real silhouettes: each pixel above the base projects along the sun vector by its height
    if not night:
        shadow = set()
        sx, sy = sun
        for _, o, ox, oy in objs:
            for (x, y) in o.p:
                hgt = o.by - y
                if hgt <= 0:
                    continue
                gx = ox + x + hgt * sx
                gy = oy + o.by + hgt * sy * 0.5 + (y - o.by) * 0.0
                for dx in (0, 1):
                    shadow.add((int(gx) + dx, int(gy)))
        for (x, y) in shadow:
            if 0 <= x < W and 0 <= y < H:
                px[x, y] = mix(px[x, y], SHADOW_TINT, 0.38)
    if footprints:
        dp = doors()
        (x0, y0), (x1, y1) = dp['hovel7'], dp['keep']
        n = 60
        for i in range(n):
            t = i / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + math.sin(t * 6) * 6
            age = 1 - t
            for side in (-1, 1):
                fx, fy = int(x + side * 1.5), int(y + (2 if side > 0 else 0))
                if 0 <= fx < W and 0 <= fy < H:
                    px[fx, fy] = mix(px[fx, fy], R['path_snow'][0], 0.6 * age + 0.1)
    emits = []
    for _, o, ox, oy in objs:
        for (x, y), c in o.p.items():
            X, Y = ox + x, oy + y
            if 0 <= X < W and 0 <= Y < H:
                px[X, Y] = c
        emits += [(ex + ox, ey + oy, r, s) for ex, ey, r, s in o.emit]
    if night:
        for y in range(H):
            for x in range(W):
                px[x, y] = mix(px[x, y], (14, 20, 46), 0.7)
        for ex, ey, r, s in emits:
            r = int(r * 1.3)
            for yy in range(ey - r, ey + r + 1):
                for xx in range(ex - r, ex + r + 1):
                    d = math.hypot(xx - ex, (yy - ey) * 1.4)
                    if 0 <= xx < W and 0 <= yy < H and d < r:
                        k = (1 - d / r) * s
                        if dith(xx, yy, min(0.95, k * 1.7)):
                            px[xx, yy] = mix(px[xx, yy], (255, 196, 112), min(0.78, k * 1.1))
        for _, o, ox, oy in objs:
            for (wx, wy) in o.windows:
                X, Y = wx + ox, wy + oy
                if 0 <= X < W and 0 <= Y < H:
                    px[X, Y] = (255, 228, 140)
    particles(img, season, random.Random(9), 320 if season == 'winter' else 200, rain=rain)
    return img


def save(img, name):
    img.resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(OUTDIR, f'{name}.png'))
    return img


def main():
    wm = wear_map(40)
    shots = {
        'spring': dict(season='spring', sun=(0.9, 0.5)),
        'summer': dict(season='summer', sun=(0.45, 0.35)),
        'autumn': dict(season='autumn', sun=(1.3, 0.5)),
        'winter': dict(season='winter', sun=(1.8, 0.55), footprints=True),
        'night': dict(season='winter', night=True, footprints=True),
    }
    for name, kw in shots.items():
        img = compose(wm=wm, **kw)
        save(img, f'g5_{name}')
        if name == 'summer':
            img.save(os.path.join(OUTDIR, 'g5_summer_half.png'))
            img.resize((W * 2, H * 2), Image.NEAREST).crop((0, 0, 1440, 920)).resize((720, 460), Image.NEAREST).save(os.path.join(OUTDIR, 'g5_thumb.png'))
    # seed rows: trees in four seasons, hovel, keep
    for season in ('spring', 'summer', 'autumn', 'winter'):
        strip = Image.new('RGB', (48 * 8 + 6 * 7, 60), (246, 242, 232))
        for i in range(8):
            gimg = ground(season, {}, seed=70 + i, ox=12, oy=13, w=48, h=60)
            t = grow_tree(i + 1, season, conifer=(i == 7))
            p = gimg.load()
            for (x, y), c in t.p.items():
                if 0 <= x < 48 and 0 <= y < 60:
                    p[x, y] = c
            strip.paste(gimg, (i * 54, 0))
        strip.resize((strip.width * 3, strip.height * 3), Image.NEAREST).save(os.path.join(OUTDIR, f'g5_trees_{season}.png'))
    for name, fn, cw, ch, sc in (('hovel', D.hovel, 32, 64, 3), ('keep', D.keep, 96, 128, 2)):
        strip = Image.new('RGB', (cw * 8 + 6 * 7, ch), (246, 242, 232))
        for i in range(8):
            season = ['spring', 'summer', 'autumn', 'winter'][i % 4]
            gimg = ground(season, {}, seed=80 + i, ox=12, oy=13, w=cw, h=ch)
            o = building(fn(i + 1), season, 0, 0)
            p = gimg.load()
            for (x, y), c in o.p.items():
                if 0 <= x < cw and 0 <= y < ch:
                    p[x, y] = c
            strip.paste(gimg, (i * (cw + 6), 0))
        strip.resize((strip.width * sc, strip.height * sc), Image.NEAREST).save(os.path.join(OUTDIR, f'g5_{name}.png'))
    # desire path: forming and decaying
    route = [('a', 'b')]
    frames = []
    for steps, dec in ((0, 0), (8, 0), (24, 0), (60, 0), (60, 6), (60, 14)):
        rng = random.Random(5)
        wmf = {}
        for s in range(steps):
            off = rng.gauss(0, 2.0)
            for i in range(80):
                t = i / 80
                x = 10 + 140 * t + off
                y = 70 - 50 * t + 12 * math.sin(t * 3.1) + off * 0.5
                for dx in (-1, 0, 1):
                    for dy in (0, 1):
                        k = (int(x) + dx, int(y) + dy)
                        wmf[k] = min(1.0, wmf.get(k, 0) + 0.035)
        for _ in range(dec):
            for k in list(wmf):
                wmf[k] *= 0.8
        frames.append(ground('summer', wmf, seed=21, ox=12, oy=13, w=160, h=90))
    strip = Image.new('RGB', (160 * 6 + 8 * 5, 90), (246, 242, 232))
    for i, f in enumerate(frames):
        strip.paste(f, (i * 168, 0))
    strip.resize((strip.width * 2, strip.height * 2), Image.NEAREST).save(os.path.join(OUTDIR, 'g5_path.png'))
    # tree growth and shadow projection diagram
    diag = Image.new('RGB', (48 * 5 + 24 * 4 + 200, 60), (246, 242, 232))
    for depth_i in range(5):
        g = ground('summer', {}, seed=40, ox=12, oy=13, w=48, h=60)
        t = grow_tree(11, 'summer' if depth_i == 4 else 'winter', conifer=False)
        if depth_i < 4:
            keep_y = 53 - (depth_i + 1) * 9
            t.p = {k: v for k, v in t.p.items() if k[1] >= keep_y}
        p = g.load()
        for (x, y), c in t.p.items():
            if 0 <= x < 48 and 0 <= y < 60:
                p[x, y] = c
        diag.paste(g, (depth_i * 72, 0))
    sh = ground('winter', {}, seed=41, ox=12, oy=13, w=200, h=60)
    p = sh.load()
    t = grow_tree(5, 'winter', conifer=False)
    for (x, y) in t.p:
        hgt = t.by - y
        if hgt > 0:
            gx, gy = 10 + x + hgt * 1.8, 2 + t.by + hgt * 0.27
            for dx in (0, 1):
                if 0 <= int(gx) + dx < 200 and 0 <= int(gy) < 60:
                    p[int(gx) + dx, int(gy)] = mix(p[int(gx) + dx, int(gy)], SHADOW_TINT, 0.4)
    for (x, y), c in t.p.items():
        if 0 <= x + 10 < 200 and 0 <= y + 2 < 60:
            p[x + 10, y + 2] = c
    diag.paste(sh, (5 * 72 - 16, 0))
    diag.resize((diag.width * 3, diag.height * 3), Image.NEAREST).save(os.path.join(OUTDIR, 'g5_systems.png'))
    us = Image.new('RGB', (16 * 16 + 15 * 2, 16), R['grass_summer'][3])
    i = 0
    for kind in ('peasant', 'soldier'):
        for d in ('s', 'e', 'n', 'w'):
            for fr in (0, 1):
                for (x, y), c in D.unit(kind, d, fr).p.items():
                    us.putpixel((i * 18 + x, y), c)
                i += 1
    us.resize((us.width * 6, us.height * 6), Image.NEAREST).save(os.path.join(OUTDIR, 'g5_units.png'))
    with open(os.path.join(OUTDIR, 'ramps.txt'), 'w') as f:
        for k, v in R.items():
            f.write(k + ' ' + ' '.join('#%02x%02x%02x' % c for c in v) + '\n')
    print('g5 ok')


if __name__ == '__main__':
    main()
