"""E2 Axonometrie jednoduchá: calm isometric sprite set built from a tiny primitive kit.

Kit: box, gable (prism), pyramid, cone, cylinder, plate, ball (for trees). Exactly three flat tones per material:
top = lightest, left face (facing SW) = mid, right face (facing SE) = darkest. Light from the top left.
One flat translucent cast shadow per object, clipped to its footprint. No outlines, textures or filters.

Conventions (binding for the game):
- tile 128x64 (2:1); terrain tile canvas 128x64 with the diamond (64,0) (128,32) (64,64) (0,32)
- building n x n: canvas n*128 x (n*64 + 128); footprint diamond at the bottom, bottom vertex (W/2, H) = anchor (0.5, 1);
  doors on the SW edge (+gy side, bottom-left edge of the diamond), centred
- units: sheet 64x96, 2 frames x rows (SE, NE), frame 32x48, feet at y = 44
Usage: python3 design/iso/tools/gen_iso.py   (writes design/iso/sprites/*.svg and the artboard data module)
"""
import json
import math
import os

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, '..', 'sprites')

# ---------- palette: 12 base colours with roles; each material derives exactly 3 tones ----------
PALETTE = [
    ('Tráva', '#a3b06a'), ('Les (zem)', '#86955a'), ('Skála (zem)', '#b8b1a0'), ('Pole, sláma', '#d2ad66'), ('Voda', '#77a5aa'),
    ('Kámen', '#d6ccb4'), ('Dřevo', '#a87f52'), ('Střecha červená', '#bd6544'), ('Střecha břidlice', '#728090'),
    ('Barva pána', '#3f63a0'), ('Zlato', '#d9a945'), ('Zeleň stromů', '#71894a'),
]
M = {
    'stone': ('#ede5d3', '#d6ccb4', '#ab9f87'),
    'rock': ('#d4cdbd', '#b5ad9b', '#8f8776'),
    'wood': ('#c49b6a', '#a87f52', '#80603d'),
    'red': ('#d27c5a', '#bd6544', '#924a31'),
    'slate': ('#8f9ca8', '#728090', '#56616d'),
    'ochre': ('#e2c07f', '#d2ad66', '#a98843'),
    'lord': ('#5c80b9', '#3f63a0', '#2f4b7b'),
    'green': ('#8ea65d', '#71894a', '#566d38'),
    'grass': ('#b4c07a', '#a3b06a', '#8a9757'),
    'gold': ('#ecc261', '#d9a945', '#b0862e'),
    'dark': ('#5a4a3c', '#4a3c30', '#3a2f26'),
}
GROUND = {'grass': '#a3b06a', 'forest': '#86955a', 'rock': '#b8b1a0', 'fertile': '#c49d5a', 'water': '#77a5aa'}
SHADOW = '#2b2a22'
SH_OP = 0.18
DOOR = '#4a3c30'
SKIN = '#d9ad86'


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def poly(P, fill, op=None):
    o = f' opacity="{op}"' if op is not None else ''
    return f'<polygon points="{" ".join(f"{f(x)},{f(y)}" for x, y in P)}" fill="{fill}"{o}/>'


def svg(w, h, body):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n{body}\n</svg>\n'
    assert '<use' not in s and 'url(' not in s and 'filter' not in s and 'font' not in s
    return s


def hull(points):
    pts = sorted(set((round(x, 2), round(y, 2)) for x, y in points))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def clip(poly_pts, clip_pts):
    """Sutherland-Hodgman clip of a polygon by a convex clip polygon (both clockwise in screen space)."""
    def inside(p, a, b):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0

    def inter(p, q, a, b):
        x1, y1, x2, y2 = p[0], p[1], q[0], q[1]
        x3, y3, x4, y4 = a[0], a[1], b[0], b[1]
        den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
        if abs(den) < 1e-9:
            return q
        t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
    out = poly_pts
    for i in range(len(clip_pts)):
        a, b = clip_pts[i], clip_pts[(i + 1) % len(clip_pts)]
        inp, out = out, []
        if not inp:
            break
        s = inp[-1]
        for e in inp:
            if inside(e, a, b):
                if not inside(s, a, b):
                    out.append(inter(s, e, a, b))
                out.append(e)
            elif inside(s, a, b):
                out.append(inter(s, e, a, b))
            s = e
    return out


class Sprite:
    """A building canvas. gx, gy in tiles from the footprint's top corner; z in px up."""

    def __init__(self, n):
        self.n = n
        self.W, self.H = n * 128, n * 64 + 128
        self.o, self.shadow_pts = [], []

    def P(self, gx, gy, z=0):
        return (self.W / 2 + (gx - gy) * 64, self.H - self.n * 64 + (gx + gy) * 32 - z)

    def add(self, s):
        self.o.append(s)

    def cast(self, gx0, gy0, gx1, gy1, h):
        """Register a block for the single cast shadow (light from the top left, shadow towards +gx, a little +gy)."""
        k = h / 64
        for gx, gy in ((gx0, gy0), (gx1, gy0), (gx1, gy1), (gx0, gy1)):
            self.shadow_pts += [self.P(gx, gy), self.P(gx + 0.75 * k, gy + 0.25 * k)]

    def body(self):
        n = self.n
        sh = ''
        if self.shadow_pts:
            diamond = [self.P(0, 0), self.P(n, 0), self.P(n, n), self.P(0, n)]
            c = clip(hull(self.shadow_pts), diamond)
            if len(c) >= 3:
                sh = poly(c, SHADOW, SH_OP) + '\n'
        return sh + '\n'.join(self.o)

    # ----- primitives -----
    def box(self, gx0, gy0, gx1, gy1, h, m, z0=0, shadow=True):
        t, l, r = M[m]
        P = self.P
        self.add(poly([P(gx0, gy1, z0), P(gx1, gy1, z0), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)], l)
                 + poly([P(gx1, gy1, z0), P(gx1, gy0, z0), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h)], r)
                 + poly([P(gx0, gy0, z0 + h), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)], t))
        if shadow:
            self.cast(gx0, gy0, gx1, gy1, z0 + h)

    def plate(self, gx0, gy0, gx1, gy1, m, h=3):
        self.box(gx0, gy0, gx1, gy1, h, m, shadow=False)

    def gable(self, gx0, gy0, gx1, gy1, h, rh, m, ridge='x', oh=0.06):
        t, l, r = M[m]
        P = self.P
        if ridge == 'x':
            c = (gy0 + gy1) / 2
            self.add(poly([P(gx0 - oh, gy0 - oh, h), P(gx1 + oh, gy0 - oh, h), P(gx1 + oh, c, h + rh), P(gx0 - oh, c, h + rh)], t)
                     + poly([P(gx1, gy0, h), P(gx1, gy1, h), P(gx1, c, h + rh)], r)
                     + poly([P(gx0 - oh, gy1 + oh, h), P(gx1 + oh, gy1 + oh, h), P(gx1 + oh, c, h + rh), P(gx0 - oh, c, h + rh)], l))
        else:
            c = (gx0 + gx1) / 2
            self.add(poly([P(gx0 - oh, gy0 - oh, h), P(gx0 - oh, gy1 + oh, h), P(c, gy1 + oh, h + rh), P(c, gy0 - oh, h + rh)], t)
                     + poly([P(gx0, gy1, h), P(gx1, gy1, h), P(c, gy1, h + rh)], l)
                     + poly([P(gx1 + oh, gy1 + oh, h), P(gx1 + oh, gy0 - oh, h), P(c, gy0 - oh, h + rh), P(c, gy1 + oh, h + rh)], r))
        self.cast(gx0, gy0, gx1, gy1, h + rh * 0.6)

    def pyramid(self, gx0, gy0, gx1, gy1, h, rh, m, oh=0.06):
        t, l, r = M[m]
        P = self.P
        ap = P((gx0 + gx1) / 2, (gy0 + gy1) / 2, h + rh)
        self.add(poly([P(gx0 - oh, gy1 + oh, h), P(gx1 + oh, gy1 + oh, h), ap], l) + poly([P(gx1 + oh, gy1 + oh, h), P(gx1 + oh, gy0 - oh, h), ap], r))
        self.cast(gx0, gy0, gx1, gy1, h + rh * 0.5)

    def cylinder(self, cx, cy, rad, h, m, z0=0):
        t, l, r = M[m]
        x, y = self.P(cx, cy, z0)
        rx, ry = rad * 90.5, rad * 45.25
        self.add(f'<path d="M{f(x - rx)} {f(y)}V{f(y - h)}H{f(x)}V{f(y + ry)}A{f(rx)} {f(ry)} 0 0 1 {f(x - rx)} {f(y)}Z" fill="{l}"/>'
                 f'<path d="M{f(x)} {f(y + ry)}V{f(y - h)}H{f(x + rx)}V{f(y)}A{f(rx)} {f(ry)} 0 0 1 {f(x)} {f(y + ry)}Z" fill="{r}"/>'
                 f'<ellipse cx="{f(x)}" cy="{f(y - h)}" rx="{f(rx)}" ry="{f(ry)}" fill="{t}"/>')
        self.cast(cx - rad, cy - rad, cx + rad, cy + rad, z0 + h)

    def cone(self, cx, cy, rad, h, m, z0=0):
        t, l, r = M[m]
        x, y = self.P(cx, cy, z0)
        rx, ry = rad * 90.5, rad * 45.25
        self.add(f'<path d="M{f(x - rx)} {f(y)}L{f(x)} {f(y - h)}V{f(y + ry)}A{f(rx)} {f(ry)} 0 0 1 {f(x - rx)} {f(y)}Z" fill="{l}"/>'
                 f'<path d="M{f(x)} {f(y - h)}L{f(x + rx)} {f(y)}A{f(rx)} {f(ry)} 0 0 1 {f(x)} {f(y + ry)}Z" fill="{r}"/>')
        self.cast(cx - rad, cy - rad, cx + rad, cy + rad, z0 + h * 0.6)

    def ball_tree(self, cx, cy, s=1.0, m='green'):
        x, y = self.P(cx, cy)
        self.add(tree_ball_markup(x, y, s, m))
        self.cast(cx - 0.12 * s, cy - 0.12 * s, cx + 0.12 * s, cy + 0.12 * s, 40 * s)

    # ----- details on the SE (right) face of a box: local u along the face from its front corner, v up -----
    def door(self, gy1, w=12, h=18, gx_center=None, z0=0):
        """Door on the SW (left, +gy) face, centred on the footprint's SW edge unless gx_center is given."""
        c = self.n / 2 if gx_center is None else gx_center
        P = self.P
        a, b = P(c - w / 128, gy1, z0), P(c + w / 128, gy1, z0)
        self.add(poly([a, b, (b[0], b[1] - h), (a[0], a[1] - h)], DOOR))

    def window(self, gx, gy_c, z, w=8, h=9, face='R'):
        P = self.P
        if face == 'R':
            a, b = P(gx, gy_c + w / 128, z), P(gx, gy_c - w / 128, z)
        else:
            a, b = P(gy_c - w / 128, gx, z), P(gy_c + w / 128, gx, z)  # face L: gx arg is the plane gy, gy_c the centre along gx
        self.add(poly([a, b, (b[0], b[1] - h), (a[0], a[1] - h)], DOOR))

    def flag(self, gx, gy, z, h=26):
        x, y = self.P(gx, gy, z)
        t, l, r = M['lord']
        self.add(f'<rect x="{f(x - 1)}" y="{f(y - h - 10)}" width="2" height="{f(h + 10)}" fill="{M["dark"][1]}"/>'
                 + poly([(x + 1, y - h - 10), (x + 16, y - h - 6), (x + 1, y - h - 1)], l))


def tree_ball_markup(x, y, s=1.0, m='green'):
    t, l, r = M[m]
    tr = M['wood']
    R = 13 * s
    cy = y - 10 * s - R
    return (f'<rect x="{f(x - 2 * s)}" y="{f(y - 12 * s)}" width="{f(2 * s)}" height="{f(12 * s)}" fill="{tr[1]}"/><rect x="{f(x)}" y="{f(y - 12 * s)}" width="{f(2 * s)}" height="{f(12 * s)}" fill="{tr[2]}"/>'
            f'<circle cx="{f(x)}" cy="{f(cy)}" r="{f(R)}" fill="{l}"/>'
            f'<path d="M{f(x)} {f(cy - R)}A{f(R)} {f(R)} 0 0 1 {f(x)} {f(cy + R)}Z" fill="{r}"/>'
            f'<circle cx="{f(x - R * 0.32)}" cy="{f(cy - R * 0.34)}" r="{f(R * 0.42)}" fill="{t}"/>')


def tree_cone_markup(x, y, s=1.0):
    t, l, r = M['green']
    tr = M['wood']
    return (f'<rect x="{f(x - 2 * s)}" y="{f(y - 8 * s)}" width="{f(2 * s)}" height="{f(8 * s)}" fill="{tr[1]}"/><rect x="{f(x)}" y="{f(y - 8 * s)}" width="{f(2 * s)}" height="{f(8 * s)}" fill="{tr[2]}"/>'
            + poly([(x - 12 * s, y - 6 * s), (x, y - 44 * s), (x, y - 2 * s)], l) + poly([(x, y - 44 * s), (x + 12 * s, y - 6 * s), (x, y - 2 * s)], r)
            + poly([(x - 5 * s, y - 30 * s), (x, y - 44 * s), (x - 1 * s, y - 28 * s)], t))


# ---------- buildings ----------
def keep():
    s = Sprite(3)
    s.box(0.35, 0.35, 2.65, 2.65, 46, 'stone')
    s.box(0.95, 0.95, 2.05, 2.05, 120, 'stone')
    s.pyramid(0.95, 0.95, 2.05, 2.05, 120, 44, 'slate')
    s.cylinder(2.65, 2.65, 0.36, 82, 'stone')
    s.cone(2.65, 2.65, 0.42, 46, 'slate', z0=82)
    s.door(2.65, w=22, h=30)
    s.window(2.05, 1.5, 70)
    s.flag(1.5, 1.5, 164)
    return s


def stockpile():
    s = Sprite(3)
    s.plate(0.15, 0.15, 2.85, 2.85, 'ochre', h=3)
    s.box(0.3, 0.3, 1.6, 1.1, 34, 'wood')
    s.gable(0.3, 0.3, 1.6, 1.1, 34, 22, 'red', ridge='x')
    s.box(1.8, 0.5, 2.5, 1.0, 16, 'wood')
    s.box(0.6, 1.7, 1.2, 2.3, 18, 'rock')
    s.box(1.5, 1.9, 1.9, 2.3, 12, 'stone')
    s.flag(2.75, 0.25, 3, 22)
    return s


def granary():
    s = Sprite(2)
    s.plate(0.3, 0.3, 1.7, 1.7, 'stone', h=8)
    s.box(0.35, 0.35, 1.65, 1.65, 40, 'wood', z0=8)
    s.gable(0.35, 0.35, 1.65, 1.65, 48, 34, 'ochre', ridge='y')
    s.door(1.65, w=14, h=22, z0=8)
    s.box(1.72, 0.85, 1.92, 1.15, 8, 'wood')
    return s


def campfire():
    s = Sprite(1)
    s.cylinder(0.5, 0.5, 0.26, 5, 'rock')
    s.cylinder(0.5, 0.5, 0.17, 6, 'dark')
    s.cone(0.5, 0.5, 0.13, 30, 'red', z0=6)
    s.cone(0.5, 0.5, 0.07, 16, 'gold', z0=6)
    s.box(0.78, 0.2, 0.9, 0.62, 8, 'wood')
    return s


def woodcutter():
    s = Sprite(1)
    s.box(0.18, 0.2, 0.8, 0.8, 28, 'wood')
    s.gable(0.18, 0.2, 0.8, 0.8, 28, 24, 'red', ridge='y')
    s.door(0.8, w=10, h=16)
    s.box(0.84, 0.12, 0.98, 0.62, 10, 'wood')
    s.cylinder(0.9, 0.2, 0.06, 7, 'wood')
    return s


def quarry():
    s = Sprite(2)
    s.plate(0.1, 0.1, 1.9, 1.9, 'rock', h=2)
    s.box(0.15, 0.15, 0.95, 1.85, 56, 'rock')
    s.box(0.95, 0.15, 1.45, 1.1, 30, 'rock')
    s.box(1.5, 1.3, 1.8, 1.6, 12, 'stone')
    s.box(1.45, 0.25, 1.75, 0.55, 10, 'stone')
    s.box(1.6, 0.85, 1.9, 1.15, 14, 'wood')
    return s


def hunter_lodge():
    s = Sprite(1)
    s.box(0.18, 0.2, 0.8, 0.8, 26, 'wood')
    s.gable(0.18, 0.2, 0.8, 0.8, 26, 24, 'green', ridge='x')
    s.door(0.8, w=10, h=16)
    s.box(0.84, 0.14, 0.94, 0.34, 18, 'wood')
    return s


def orchard():
    s = Sprite(3)
    s.plate(0.12, 0.12, 2.88, 2.88, 'grass', h=2)
    for gx, gy in ((0.6, 0.6), (1.5, 0.55), (2.4, 0.6), (0.55, 1.5), (1.45, 1.45), (2.4, 1.5), (0.6, 2.4), (2.4, 2.4)):
        s.ball_tree(gx, gy, 1.05)
    s.box(1.25, 2.35, 1.75, 2.8, 22, 'wood')
    s.gable(1.25, 2.35, 1.75, 2.8, 22, 14, 'red', ridge='x')
    s.door(2.8, w=9, h=14)
    s.box(2.0, 2.2, 2.25, 2.45, 8, 'red')
    return s


def wheat_farm():
    s = Sprite(3)
    s.plate(0.08, 0.08, 2.92, 2.92, 'ochre', h=4)
    for k in range(4):
        a = 0.3 + k * 0.42
        s.plate(a, 0.25, a + 0.24, 2.0, 'gold', h=6)
    s.box(1.15, 2.25, 1.85, 2.85, 26, 'stone')
    s.gable(1.15, 2.25, 1.85, 2.85, 26, 20, 'ochre', ridge='x')
    s.door(2.85, w=10, h=15)
    return s


def mill():
    s = Sprite(2)
    s.cylinder(1.0, 1.0, 0.5, 82, 'stone')
    s.cone(1.0, 1.0, 0.58, 46, 'red', z0=82)
    x, y = s.P(1.0, 1.0)
    rx, ry = 0.5 * 90.5, 0.5 * 45.25
    dx, dy = x - rx * 0.7, y + ry * 0.7
    s.add(poly([(dx - 7, dy - 3), (dx + 7, dy + 3), (dx + 7, dy - 17), (dx - 7, dy - 23)], DOOR))
    hx, hy = s.P(1.0, 1.6, 86)
    wt, wl, wr = M['wood']
    st = M['stone']
    blades = ''
    for a in (30, 120, 210, 300):
        rad = math.radians(a)
        c, sn = math.cos(rad), math.sin(rad)

        def q(u, v):
            # blade drawn in the plane of the SW face (u along gx, v up)
            px, py = u * c - v * sn, u * sn + v * c
            return (hx + px, hy + px * 0.5 - py)
        blades += poly([q(-2, 0), q(2, 0), q(2, 74), q(-2, 74)], wr) + poly([q(3, 16), q(16, 16), q(16, 70), q(3, 70)], st[0])
    s.add(blades + f'<circle cx="{f(hx)}" cy="{f(hy)}" r="5" fill="{wr}"/>')
    s.box(1.65, 0.3, 1.9, 0.55, 10, 'ochre')
    return s


def bakery():
    s = Sprite(2)
    s.box(0.3, 0.35, 1.6, 1.65, 44, 'stone')
    s.gable(0.3, 0.35, 1.6, 1.65, 44, 30, 'red', ridge='x')
    s.box(0.55, 0.5, 0.75, 0.7, 30, 'stone', z0=56)
    s.door(1.65, w=14, h=22)
    s.window(1.65, 0.6, 18, face='L')
    s.cylinder(0.95, 1.85, 0.16, 16, 'rock')
    s.box(1.65, 1.6, 1.9, 1.85, 9, 'wood')
    return s


def hovel():
    s = Sprite(1)
    s.box(0.2, 0.22, 0.8, 0.78, 24, 'stone')
    s.gable(0.2, 0.22, 0.8, 0.78, 24, 26, 'ochre', ridge='x', oh=0.08)
    s.box(0.32, 0.3, 0.42, 0.4, 18, 'rock', z0=34)
    s.door(0.78, w=9, h=14)
    return s


def barracks():
    s = Sprite(2)
    s.box(0.2, 0.55, 1.6, 1.8, 40, 'stone')
    s.gable(0.2, 0.55, 1.6, 1.8, 40, 26, 'slate', ridge='x')
    s.box(1.15, 0.15, 1.8, 0.75, 104, 'stone')
    s.box(1.1, 0.1, 1.85, 0.8, 8, 'stone', z0=104)
    s.door(1.8, w=14, h=22, gx_center=0.9)
    s.flag(1.48, 0.45, 112, 22)
    x, y = s.P(1.85, 1.6)
    s.add(f'<rect x="{f(x)}" y="{f(y - 34)}" width="2" height="34" fill="{M["dark"][1]}"/>' + poly([(x - 2, y - 34), (x + 1, y - 42), (x + 4, y - 34)], M['stone'][0]))
    return s


BUILDINGS = dict(keep=keep, stockpile=stockpile, granary=granary, campfire=campfire, woodcutter=woodcutter, quarry=quarry, hunter_lodge=hunter_lodge,
                 orchard=orchard, wheat_farm=wheat_farm, mill=mill, bakery=bakery, hovel=hovel, barracks=barracks)


# ---------- terrain ----------
def terrain(t, v=0):
    col = GROUND[t]
    body = poly([(64, 0), (128, 32), (64, 64), (0, 32)], col)
    if v:
        # very subtle variation: one soft lighter or darker ellipse inside the diamond
        shade = {1: ('#ffffff', 0.06, 52, 30, 26, 9), 2: ('#000000', 0.04, 76, 34, 22, 8), 3: ('#ffffff', 0.05, 60, 38, 30, 8)}[v]
        body += f'<ellipse cx="{shade[2]}" cy="{shade[3]}" rx="{shade[4]}" ry="{shade[5]}" fill="{shade[0]}" opacity="{shade[1]}"/>'
    return 128, 64, body


# ---------- decals: (w, h, body, anchor) ----------
def d_tree(kind, s):
    if kind == 'cone':
        w, h = int(28 * s) + 18, int(46 * s) + 6
        x, y = w / 2, h - 4
        body = f'<ellipse cx="{f(x + 7 * s)}" cy="{f(y)}" rx="{f(12 * s)}" ry="{f(4 * s)}" fill="{SHADOW}" opacity="{SH_OP}"/>' + tree_cone_markup(x, y, s)
    else:
        R = 13 * s
        w, h = int(2 * R + 14 * s) + 6, int(10 * s + 2 * R) + 8
        x, y = w / 2, h - 4
        body = f'<ellipse cx="{f(x + 7 * s)}" cy="{f(y)}" rx="{f(13 * s)}" ry="{f(4 * s)}" fill="{SHADOW}" opacity="{SH_OP}"/>' + tree_ball_markup(x, y, s)
    return w, h, body, (0.5, round(y / h, 3))


def d_bush():
    t, l, r = M['green']
    w, h = 40, 24
    x, y = 20, 21
    body = (f'<ellipse cx="{x + 4}" cy="{y}" rx="13" ry="3.6" fill="{SHADOW}" opacity="{SH_OP}"/>'
            f'<ellipse cx="{x}" cy="{y - 8}" rx="14" ry="9" fill="{l}"/><path d="M{x} {y - 17}A14 9 0 0 1 {x} {y + 1}Z" fill="{r}"/><ellipse cx="{x - 4}" cy="{y - 11}" rx="6" ry="4" fill="{t}"/>')
    return w, h, body, (0.5, round(y / h, 3))


def d_boulder(s):
    t, l, r = M['rock']
    w, h = int(36 * s) + 10, int(24 * s) + 8
    x, y = w / 2, h - 4
    a = 14 * s
    body = (f'<ellipse cx="{f(x + 5 * s)}" cy="{f(y)}" rx="{f(a)}" ry="{f(4 * s)}" fill="{SHADOW}" opacity="{SH_OP}"/>'
            + poly([(x - a, y - 6 * s), (x - a * 0.7, y - 14 * s), (x, y - 18 * s), (x, y + 1 * s), (x - a * 0.6, y)], l)
            + poly([(x, y - 18 * s), (x + a * 0.8, y - 14 * s), (x + a, y - 6 * s), (x + a * 0.6, y), (x, y + 1 * s)], r)
            + poly([(x - a * 0.7, y - 14 * s), (x, y - 18 * s), (x + a * 0.8, y - 14 * s), (x, y - 10 * s)], t))
    return w, h, body, (0.5, round(y / h, 3))


def d_tuft(k):
    t, l, r = M['green']
    w, h = 16, 12
    if k == 1:
        body = poly([(2, 11), (5, 2), (7, 11)], l) + poly([(6, 11), (9, 0), (11, 11)], r) + poly([(10, 11), (13, 4), (14, 11)], l)
    else:
        body = poly([(3, 11), (6, 4), (8, 11)], t) + poly([(7, 11), (10, 2), (12, 11)], l)
    return w, h, body, (0.5, 0.5)


def d_patch(col, w, h, seed):
    import random
    rng = random.Random(seed)
    n = 9
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = rng.uniform(0.78, 1.0)
        pts.append((w / 2 + math.cos(a) * (w / 2 - 2) * k, h / 2 + math.sin(a) * (h / 2 - 2) * k))
    d = f'M{f((pts[0][0] + pts[-1][0]) / 2)} {f((pts[0][1] + pts[-1][1]) / 2)}'
    for i in range(n):
        p, q = pts[i], pts[(i + 1) % n]
        d += f'Q{f(p[0])} {f(p[1])} {f((p[0] + q[0]) / 2)} {f((p[1] + q[1]) / 2)}'
    return w, h, f'<path d="{d}Z" fill="{col}"/>', (0.5, 0.5)


DECALS = {
    'decal_tree_1': lambda: d_tree('ball', 0.75),
    'decal_tree_2': lambda: d_tree('cone', 1.0),
    'decal_tree_3': lambda: d_tree('ball', 1.25),
    'decal_bush_1': d_bush,
    'decal_boulder_1': lambda: d_boulder(0.7),
    'decal_boulder_2': lambda: d_boulder(1.0),
    'decal_boulder_3': lambda: d_boulder(1.4),
    'decal_tuft_1': lambda: d_tuft(1),
    'decal_tuft_2': lambda: d_tuft(2),
    'decal_patch_grass_1': lambda: d_patch('#b2be78', 96, 40, 1),
    'decal_patch_grass_2': lambda: d_patch('#95a35f', 72, 30, 2),
    'decal_patch_forest_1': lambda: d_patch('#7a8a50', 96, 40, 3),
    'decal_patch_rock_1': lambda: d_patch('#aaa391', 88, 36, 4),
}


# ---------- units: sheet 64x96, frames 32x48, rows SE and NE, feet at y = 44 ----------
UNIT = {'peasant': ('ochre', '#d9c69a'), 'hunter': ('green', '#5c6b3a'), 'soldier': ('lord', '#8a8c8e')}


def figure(kind, facing, frame):
    m, cap = UNIT[kind]
    t, l, r = M[m]
    bob = -1.5 if frame == 1 else 0
    x, feet = 16, 44
    o = [f'<ellipse cx="{x + 3}" cy="{feet}" rx="7" ry="2.2" fill="{SHADOW}" opacity="0.22"/>']
    lf, rf = (feet, feet - 2) if frame == 1 else (feet, feet)
    dk = M['dark']
    o.append(f'<rect x="{x - 3.5}" y="{f(feet - 9 + bob)}" width="3" height="{f(lf - feet + 9 - bob)}" fill="{dk[1]}"/><rect x="{x + 0.5}" y="{f(feet - 9 + bob)}" width="3" height="{f(rf - feet + 9 - bob)}" fill="{dk[2]}"/>')
    y0 = feet - 24 + bob
    o.append(f'<path d="M{x - 6} {f(y0 + 16)}L{x - 5} {f(y0 + 2)}Q{x} {f(y0 - 0.5)} {x} {f(y0)}V{f(y0 + 16)}Z" fill="{l}"/>'
             f'<path d="M{x} {f(y0)}Q{x} {f(y0 - 0.5)} {x + 5} {f(y0 + 2)}L{x + 6} {f(y0 + 16)}H{x}Z" fill="{r}"/>'
             f'<rect x="{x - 5}" y="{f(y0 + 1)}" width="10" height="2.4" fill="{t}"/>')
    hy = y0 - 5
    hx = x + (1 if facing == 'SE' else -1)
    if facing == 'SE':
        o.append(f'<circle cx="{hx}" cy="{f(hy)}" r="5" fill="{SKIN}"/><path d="M{hx} {f(hy - 5)}A5 5 0 0 1 {hx} {f(hy + 5)}Z" fill="#c09370"/>')
        o.append(f'<path d="M{hx - 5} {f(hy - 1)}Q{hx} {f(hy - 8)} {hx + 5} {f(hy - 1)}Q{hx} {f(hy - 4)} {hx - 5} {f(hy - 1)}Z" fill="{cap}"/>')
    else:
        o.append(f'<circle cx="{hx}" cy="{f(hy)}" r="5" fill="{cap}"/><path d="M{hx} {f(hy - 5)}A5 5 0 0 1 {hx} {f(hy + 5)}Z" fill="#000000" opacity="0.12"/>')
    if kind == 'soldier':
        sx = x + 8 if facing == 'SE' else x - 8
        o.append(f'<rect x="{sx - 0.8}" y="{f(feet - 40 + bob)}" width="1.6" height="{f(40 - bob)}" fill="{M["dark"][1]}"/>' + poly([(sx - 2, feet - 40 + bob), (sx, feet - 45 + bob), (sx + 2, feet - 40 + bob)], M['stone'][0]))
    if kind == 'hunter':
        bx = x - 7 if facing == 'SE' else x + 7
        o.append(f'<path d="M{bx} {f(y0)}Q{bx - 4 if facing == "SE" else bx + 4} {f(y0 + 9)} {bx} {f(y0 + 18)}" stroke="{M["wood"][2]}" stroke-width="1.6" fill="none"/>')
    return ''.join(o)


def unit_sheet(kind):
    parts = []
    for row, facing in enumerate(('SE', 'NE')):
        for fr in range(2):
            parts.append(f'<g transform="translate({fr * 32} {row * 48})">{figure(kind, facing, fr)}</g>')
    return 64, 96, '\n'.join(parts)


# ---------- icons ----------
def icons():
    st, wd, gd = M['stone'], M['wood'], M['gold']
    return {
        'wood': f'<rect x="4" y="15" width="22" height="10" rx="5" fill="{wd[1]}"/><circle cx="26" cy="20" r="5" fill="{wd[0]}"/><rect x="6" y="5" width="20" height="10" rx="5" fill="{wd[2]}"/><circle cx="26" cy="10" r="5" fill="{wd[0]}"/>',
        'stone': poly([(16, 5), (28, 11), (16, 17), (4, 11)], st[0]) + poly([(4, 11), (16, 17), (16, 27), (4, 21)], st[1]) + poly([(16, 17), (28, 11), (28, 21), (16, 27)], st[2]),
        'apple': f'<circle cx="16" cy="18" r="10" fill="{M["red"][1]}"/><path d="M16 8a10 10 0 0 1 0 20Z" fill="{M["red"][2]}"/><circle cx="12" cy="14" r="3" fill="{M["red"][0]}"/><path d="M16 9q1-5 6-6q-1 5-6 6Z" fill="{M["green"][1]}"/>',
        'meat': f'<path d="M18 5C26 4 30 11 27 18C25 23 19 25 14 22L11 19C8 14 10 6 18 5Z" fill="{M["red"][1]}"/><path d="M27 15C25 21 20 24 15 22L19 16C22 17 25 15 27 11Z" fill="{M["red"][2]}"/><path d="M12 20L6 26" stroke="{st[0]}" stroke-width="3.4" stroke-linecap="round"/><circle cx="5" cy="25" r="2.6" fill="{st[0]}"/><circle cx="7.6" cy="28" r="2.6" fill="{st[1]}"/>',
        'wheat': f'<rect x="15" y="12" width="2" height="18" fill="{M["ochre"][2]}"/>' + ''.join(poly([(cx, cy - 5), (cx + 3, cy), (cx, cy + 5), (cx - 3, cy)], gd[k % 2]) for k, (cx, cy) in enumerate(((16, 7), (11, 13), (21, 13), (11, 21), (21, 21)))),
        'flour': poly([(8, 28), (10, 14), (13, 8), (19, 8), (22, 14), (24, 28)], st[0]) + poly([(16, 8), (19, 8), (22, 14), (24, 28), (16, 28)], st[1]) + f'<rect x="11" y="10" width="10" height="3" fill="{wd[1]}"/>',
        'bread': f'<path d="M4 22Q4 11 16 10Q28 11 28 22V26H4Z" fill="{M["ochre"][1]}"/><path d="M16 10Q28 11 28 22V26H16Z" fill="{M["ochre"][2]}"/><path d="M10 15l3 5M16 13l3 6M22 15l3 5" stroke="{M["ochre"][0]}" stroke-width="2" stroke-linecap="round"/>',
        'gold': f'<circle cx="16" cy="16" r="12" fill="{gd[1]}"/><path d="M16 4a12 12 0 0 1 0 24Z" fill="{gd[2]}"/><circle cx="16" cy="16" r="7" fill="{gd[0]}"/>',
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    files, meta = {}, {'buildings': {}, 'decals': {}, 'terrain': [], 'units': [], 'icons': []}
    for k, fn in BUILDINGS.items():
        s = fn()
        files[k] = (s.W, s.H, s.body())
        meta['buildings'][k] = {'n': s.n, 'w': s.W, 'h': s.H, 'anchor': [0.5, 1]}
    for t in GROUND:
        for v in range(4):
            name = t if v == 0 else f'{t}_v{v}'
            files[name] = terrain(t, v)
            meta['terrain'].append(name)
    for k, fn in DECALS.items():
        w, h, body, anchor = fn()
        files[k] = (w, h, body)
        meta['decals'][k] = {'w': w, 'h': h, 'anchor': list(anchor)}
    for k in UNIT:
        files[k] = unit_sheet(k)
        meta['units'].append(k)
    for k, body in icons().items():
        files[k] = (32, 32, body)
        meta['icons'].append(k)
    for name, (w, h, body) in files.items():
        with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as fh:
            fh.write(svg(w, h, body))
    with open(os.path.join(HERE, '..', 'sprites.json'), 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, indent=1)
    print(len(files), 'files')


if __name__ == '__main__':
    main()
