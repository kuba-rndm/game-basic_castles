"""Exploration E: Axonometrie. True 2:1 dimetric view, diamond tile 128x64, crisp flat faces, light from the top left.

Writes design/canvas/project/axonometrie.dc.html (one artboard). Usage: python3 design/explorace/tools/gen_axo.py
"""
import math
import os
import random
from common import f, pts, poly, line, lerp, hud, page, swatches

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'axonometrie.dc.html')

# ---------- palette (roles in the artboard) ----------
INK = '#2d2620'
STONE = dict(top='#ece3cf', left='#d9cdb1', right='#ab9d81', line='#9a8b70')
STONE_D = dict(top='#cfc4ad', left='#bcae93', right='#8f826a', line='#7f725c')
TIMBER = dict(top='#b88d5c', left='#a07648', right='#7b5735', line='#5f432a')
PLASTER = dict(top='#f3ead6', left='#e7dcc1', right='#c2b291', line='#ad9c7b')
LOGS = dict(top='#a98153', left='#94693f', right='#6f4e30', line='#563b24')
THATCH = dict(front='#d8b067', back='#c69d55', side='#a4823f', row='#94723a', kind='thatch')
TILE = dict(front='#c66a43', back='#b15b37', side='#8c4428', row='#7a3a22', kind='tile')
SLATE = dict(front='#71808f', back='#647281', side='#4e5966', row='#434c57', kind='tile')
SHINGLE = dict(front='#8a6646', back='#7a593c', side='#5c4029', row='#4d3523', kind='tile')
MOSS = dict(front='#7f8f4c', back='#717f43', side='#58653a', row='#4b5732', kind='thatch')
LORD, GOLD = '#2f5a9a', '#d6a640'
GLOW, FIRE = '#f2c164', '#e0733a'
GRASS = ('#9fac5f', '#93a157', '#aab868')
FOREST_G = ('#6f7f44', '#66773f')
ROCK_G = ('#a9a291', '#9e9786')
FERT = ('#9a7347', '#8c6740')
WATER = ('#4f8e98', '#47838d')
SHADOW = '#2b2418'


class S:
    """Sprite-local isometric projection. Footprint w x d tiles, overhang OV px above the footprint top corner."""

    def __init__(self, w, d, ov):
        self.w, self.d, self.ov = w, d, ov
        self.W = (w + d) * 64
        self.H = (w + d) * 32 + ov
        self.ox, self.oy = d * 64, ov
        self.o = []

    def P(self, gx, gy, z=0):
        return (self.ox + (gx - gy) * 64, self.oy + (gx + gy) * 32 - z)

    def add(self, s):
        self.o.append(s)

    def svg(self):
        return ''.join(self.o)

    # ----- primitives -----
    def shadow(self, gx0, gy0, gx1, gy1, h):
        s = min(h / 64 * 0.9, 1.4)
        P = self.P
        self.add(poly([P(gx1, gy0), P(gx1 + s, gy0 + s * 0.25), P(gx1 + s, gy1 + s * 0.25), P(gx1, gy1), P(gx0 + 0.15, gy1 + s * 0.25 + 0.05), P(gx0, gy1)], SHADOW, ' opacity="0.22"'))

    def box(self, gx0, gy0, gx1, gy1, h, m, z0=0, courses=None, planks=None, shade=True):
        P = self.P
        top = [P(gx0, gy0, z0 + h), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)]
        left = [P(gx0, gy1, z0), P(gx1, gy1, z0), P(gx1, gy1, z0 + h), P(gx0, gy1, z0 + h)]
        right = [P(gx1, gy1, z0), P(gx1, gy0, z0), P(gx1, gy0, z0 + h), P(gx1, gy1, z0 + h)]
        self.add(poly(left, m['left']) + poly(right, m['right']) + poly(top, m['top']))
        lw, rw = (gx1 - gx0) * 64, (gy1 - gy0) * 64
        if courses:
            self.face_lines('L', gx0, gy0, gx1, gy1, z0, h, courses, m['line'], stagger=True)
            self.face_lines('R', gx0, gy0, gx1, gy1, z0, h, courses, m['line'], stagger=True)
        if planks:
            self.face_lines('L', gx0, gy0, gx1, gy1, z0, h, planks, m['line'])
            self.face_lines('R', gx0, gy0, gx1, gy1, z0, h, planks, m['line'])
        # crisp edges: light on lit edges, dark seam at the corner, contact line at the base
        self.add(line(P(gx0, gy1, z0 + h), P(gx1, gy1, z0 + h), '#ffffff', 1, 0.35) + line(P(gx1, gy1, z0), P(gx1, gy1, z0 + h), INK, 0.8, 0.25)
                 + line(P(gx0, gy1, z0), P(gx1, gy1, z0), INK, 1.2, 0.3) + line(P(gx1, gy1, z0), P(gx1, gy0, z0), INK, 1.2, 0.35))

    def face_lines(self, side, gx0, gy0, gx1, gy1, z0, h, step, col, stagger=False):
        P = self.P
        out = []
        z = z0 + step
        row = 0
        while z < z0 + h - 1:
            if side == 'L':
                a, b = P(gx0, gy1, z), P(gx1, gy1, z)
                L = gx1 - gx0
            else:
                a, b = P(gx1, gy1, z), P(gx1, gy0, z)
                L = gy1 - gy0
            out.append(line(a, b, col, 0.7, 0.6))
            if stagger:
                n = max(2, int(L * 64 / 13))
                for k in range(n):
                    t = (k + (0.5 if row % 2 else 0)) / n
                    if 0.04 < t < 0.96:
                        p = lerp(a, b, t)
                        out.append(line(p, (p[0], p[1] + step - 0.6), col, 0.6, 0.5))
            z += step
            row += 1
        self.add(''.join(out))

    def on_face(self, side, gx0, gy0, gx1, gy1, svg_local, z0=0):
        """Draw local markup (u right along the face in px, y up negative) onto the left (L) or right (R) wall plane."""
        if side == 'L':
            o = self.P(gx0, gy1, z0)
            m = f'matrix(1 0.5 0 1 {f(o[0])} {f(o[1])})'
        else:
            o = self.P(gx1, gy1, z0)
            m = f'matrix(1 -0.5 0 1 {f(o[0])} {f(o[1])})'
        self.add(f'<g transform="{m}">{svg_local}</g>')

    def gable(self, gx0, gy0, gx1, gy1, h, rh, m, ridge='x', oh=0.08):
        P = self.P
        if ridge == 'x':
            gyc = (gy0 + gy1) / 2
            A, B = P(gx0 - oh, gy1 + oh, h), P(gx1 + oh, gy1 + oh, h)
            C, D = P(gx1 + oh, gyc, h + rh), P(gx0 - oh, gyc, h + rh)
            back = [P(gx0 - oh, gy0 - oh, h), P(gx1 + oh, gy0 - oh, h), C, D]
            tri = [P(gx1, gy0, h), P(gx1, gy1, h), P(gx1, gyc, h + rh)]
            self.add(poly(back, m['back']) + poly(tri, m['side']))
            self.add(poly([A, B, C, D], m['front']))
            self.rows(A, B, C, D, m)
            self.add(line(D, C, '#ffffff', 1.2, 0.3) + line(A, B, INK, 1.4, 0.35))
        else:
            gxc = (gx0 + gx1) / 2
            A, B = P(gx1 + oh, gy1 + oh, h), P(gx1 + oh, gy0 - oh, h)
            C, D = P(gxc, gy0 - oh, h + rh), P(gxc, gy1 + oh, h + rh)
            back = [P(gx0 - oh, gy0 - oh, h), P(gx0 - oh, gy1 + oh, h), D, C]
            tri = [P(gx0, gy1, h), P(gx1, gy1, h), P(gxc, gy1, h + rh)]
            self.add(poly(back, m['back']) + poly(tri, m['front']))
            # gable end faces the light: lighter, with a plank or plaster texture line
            self.add(poly([A, B, C, D], m['side']))
            self.rows(A, B, C, D, m)
            self.add(line(D, C, '#ffffff', 1.2, 0.25) + line(A, B, INK, 1.4, 0.35))

    def rows(self, A, B, C, D, m, step=6):
        L = math.dist(A, D)
        n = max(2, int(L / step))
        out = []
        for i in range(1, n):
            t = i / n
            a, b = lerp(A, D, t), lerp(B, C, t)
            out.append(line(a, b, m['row'], 0.8, 0.55))
            if m['kind'] == 'tile':
                k = max(3, int(math.dist(a, b) / 7))
                for j in range(k):
                    s = (j + (0.5 if i % 2 else 0)) / k
                    if 0.03 < s < 0.97:
                        p = lerp(a, b, s)
                        q = lerp(lerp(A, D, t - 1 / n), lerp(B, C, t - 1 / n), s)
                        out.append(line(p, q, m['row'], 0.6, 0.4))
            else:
                k = max(4, int(math.dist(a, b) / 4.5))
                for j in range(k):
                    s = (j + 0.3 * (i % 2)) / k
                    p = lerp(a, b, s)
                    q = lerp(lerp(A, D, t - 0.6 / n), lerp(B, C, t - 0.6 / n), s + 0.012)
                    out.append(line(p, q, m['row'], 0.6, 0.45))
        self.add(''.join(out))

    def pyramid(self, gx0, gy0, gx1, gy1, h, rh, m, oh=0.06):
        P = self.P
        ap = P((gx0 + gx1) / 2, (gy0 + gy1) / 2, h + rh)
        lf = [P(gx0 - oh, gy1 + oh, h), P(gx1 + oh, gy1 + oh, h), ap]
        rt = [P(gx1 + oh, gy1 + oh, h), P(gx1 + oh, gy0 - oh, h), ap]
        self.add(poly(lf, m['front']) + poly(rt, m['side']))
        for t in (0.3, 0.55, 0.78):
            self.add(line(lerp(lf[0], ap, t), lerp(lf[1], ap, t), m['row'], 0.7, 0.5) + line(lerp(rt[0], ap, t), lerp(rt[1], ap, t), m['row'], 0.7, 0.5))
        self.add(line(lf[1], ap, '#ffffff', 0.8, 0.25))

    def merlons(self, gx0, gy0, gx1, gy1, h, m, n=None, s=0.14):
        """Merlons along the two front top edges of a box."""
        L = gx1 - gx0
        k = n or max(3, int(L / 0.3))
        for i in range(k):
            a = gx0 + (L - s) * i / (k - 1)
            self.box(a, gy1 - s, a + s, gy1, 9, m, z0=h, shade=False)
        L2 = gy1 - gy0
        k2 = n or max(3, int(L2 / 0.3))
        for i in range(k2 - 1):
            b = gy0 + (L2 - s) * i / (k2 - 1)
            self.box(gx1 - s, b, gx1, b + s, 9, m, z0=h, shade=False)

    def banner(self, gx, gy, z, h=22):
        x, y = self.P(gx, gy, z)
        self.add(line((x, y), (x, y - h - 10), INK, 1.4) + poly([(x, y - h - 10), (x + 13, y - h - 6), (x, y - h - 1)], LORD) + line((x + 1, y - h - 6), (x + 7, y - h - 5.5), GOLD, 1.1))

    def smoke(self, x, y):
        self.add(''.join(f'<circle cx="{f(x + dx)}" cy="{f(y - dy)}" r="{r}" fill="#e7e2d8" opacity="{op}"/>' for dx, dy, r, op in ((0, 0, 4, 0.8), (5, 7, 3.4, 0.6), (9, 15, 2.6, 0.45))))


def window_local(u, v, w=7, h=9, lit=True):
    s = f'<rect x="{f(u)}" y="{f(-v - h)}" width="{w}" height="{h}" fill="#3a2f27"/>'
    if lit:
        s += f'<rect x="{f(u + 1)}" y="{f(-v - h * 0.5)}" width="{w - 2}" height="{f(h * 0.4)}" fill="{GLOW}" opacity="0.9"/>'
    s += f'<rect x="{f(u - 1)}" y="{f(-v)}" width="{w + 2}" height="1.6" fill="#f3ead6" opacity="0.7"/>'
    return s


def door_local(u, w=11, h=16, arch=True, col='#5f432a'):
    r = w / 2
    d = f'M{f(u)} 0V{f(-h + r)}a{f(r)} {f(r)} 0 0 1 {f(w)} 0V0Z' if arch else f'M{f(u)} 0V{f(-h)}H{f(u + w)}V0Z'
    return (f'<path d="{d}" fill="{col}"/>' + f'<path d="M{f(u + w / 3)} -1V{f(-h + 4)}M{f(u + 2 * w / 3)} -1V{f(-h + 4)}" stroke="#3f2c1c" stroke-width="0.8"/>'
            + f'<rect x="{f(u - 2)}" y="-1.4" width="{f(w + 4)}" height="1.6" fill="#cfc4ad"/>')


def barrel(x, y, s=1.0):
    return (f'<rect x="{f(x - 5 * s)}" y="{f(y - 11 * s)}" width="{f(10 * s)}" height="{f(11 * s)}" fill="{TIMBER["left"]}"/>'
            f'<rect x="{f(x + 1 * s)}" y="{f(y - 11 * s)}" width="{f(4 * s)}" height="{f(11 * s)}" fill="{TIMBER["right"]}"/>'
            f'<ellipse cx="{f(x)}" cy="{f(y - 11 * s)}" rx="{f(5 * s)}" ry="{f(2.5 * s)}" fill="{TIMBER["top"]}"/>'
            f'<path d="M{f(x - 5 * s)} {f(y - 3 * s)}h{f(10 * s)}M{f(x - 5 * s)} {f(y - 8 * s)}h{f(10 * s)}" stroke="#5d5953" stroke-width="1"/>'
            f'<ellipse cx="{f(x + 2)}" cy="{f(y)}" rx="{f(7 * s)}" ry="{f(2.4 * s)}" fill="{SHADOW}" opacity="0.2"/>')


def sack(x, y, col='#e2d5b0'):
    return (f'<ellipse cx="{f(x + 2)}" cy="{f(y)}" rx="7" ry="2.4" fill="{SHADOW}" opacity="0.2"/>'
            f'<path d="M{f(x - 5)} {f(y)}q-1-8 3-10l1-2h2l1 2q4 2 3 10Z" fill="{col}"/><path d="M{f(x + 1)} {f(y - 10)}q4 2 3 10h-3Z" fill="#bfae86"/>')


def logs_local(u, v, n=3, r=3.4):
    """Log ends stacked on a wall plane (local coords)."""
    out = []
    for row in range(n):
        for i in range(n - row):
            cx, cy = u + r + i * 2 * r + row * r, -v - r - row * 1.8 * r
            out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{r}" fill="#d6b07c"/><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r * 0.45)}" fill="#b18855"/>')
    return ''.join(out)


# ---------- buildings ----------
def keep():
    s = S(3, 3, 210)
    st = STONE
    s.shadow(0, 0, 3, 3, 120)
    # back tower and back walls
    s.box(0, 0, 0.7, 0.7, 80, st, courses=7)
    s.merlons(0, 0, 0.7, 0.7, 80, st, n=3)
    s.box(0.7, 0.1, 2.3, 0.35, 50, st, courses=7)
    s.box(0.1, 0.7, 0.35, 2.3, 50, st, courses=7)
    s.box(2.3, 0, 3, 0.7, 80, st, courses=7)
    s.merlons(2.3, 0, 3, 0.7, 80, st, n=3)
    s.box(0, 2.3, 0.7, 3, 80, st, courses=7)
    s.merlons(0, 2.3, 0.7, 3, 80, st, n=3)
    s.pyramid(2.3, 0, 3, 0.7, 89, 34, SLATE)
    s.pyramid(0, 2.3, 0.7, 3, 89, 34, SLATE)
    s.pyramid(0, 0, 0.7, 0.7, 89, 34, SLATE)
    # courtyard and donjon
    s.add(poly([s.P(0.35, 0.35, 2), s.P(2.65, 0.35, 2), s.P(2.65, 2.65, 2), s.P(0.35, 2.65, 2)], '#b9ad92'))
    s.box(0.95, 0.95, 2.05, 2.05, 128, st, courses=7)
    s.on_face('L', 0.95, 0.95, 2.05, 2.05, window_local(22, 70) + window_local(42, 70) + window_local(32, 100, lit=False))
    s.on_face('R', 0.95, 0.95, 2.05, 2.05, window_local(30, 84, lit=False))
    s.merlons(0.95, 0.95, 2.05, 2.05, 128, st, n=5)
    s.gable(1.1, 1.1, 1.9, 1.9, 128, 30, SLATE, ridge='x')
    s.banner(1.5, 1.5, 158)
    # front walls with gate, front tower
    s.box(0.7, 2.65, 2.3, 2.9, 52, st, courses=7)
    s.merlons(0.7, 2.65, 2.3, 2.9, 52, st, n=7)
    s.on_face('L', 0.7, 2.65, 2.3, 2.9, door_local(37, 28, 36, col='#4a3524')
              + '<path d="M40 -6V-30M46 -6V-34M52 -6V-35M58 -6V-34M64 -6V-30M38 -16H66M38 -26H66" stroke="#5d5953" stroke-width="1.2"/>'
              + f'<path d="M22 -20h8v14l-4 -3l-4 3Z" fill="{LORD}"/><path d="M74 -20h8v14l-4 -3l-4 3Z" fill="{LORD}"/>')
    s.box(2.65, 0.7, 2.9, 2.3, 52, st, courses=7)
    s.merlons(2.65, 0.7, 2.9, 2.3, 52, st, n=7)
    s.box(2.3, 2.3, 3, 3, 84, st, courses=7)
    s.on_face('L', 2.3, 2.3, 3, 3, window_local(18, 50, 6, 9, lit=False))
    s.merlons(2.3, 2.3, 3, 3, 84, st, n=3)
    s.pyramid(2.3, 2.3, 3, 3, 93, 36, SLATE)
    x, y = s.P(1.5, 3.05)
    s.add(barrel(x - 50, y - 8) + sack(x - 38, y - 4) + barrel(x + 40, y - 10, 0.9))
    return s


def stockpile():
    s = S(3, 3, 90)
    P = s.P
    s.add(poly([P(0.05, 0.05, 0), P(2.95, 0.05, 0), P(2.95, 2.95, 0), P(0.05, 2.95, 0)], '#b9a272'))
    s.add(''.join(f'<circle cx="{f(P(a, b)[0])}" cy="{f(P(a, b)[1])}" r="1.1" fill="#9a8458"/>' for a, b in ((0.6, 1.4), (1.9, 2.4), (2.4, 0.9), (1.2, 2.1), (2.2, 1.6))))
    # open shed along the back
    for gx in (0.2, 1.4, 2.6):
        s.box(gx, 0.2, gx + 0.12, 0.32, 40, TIMBER)
    for gy in (0.2, 1.4):
        s.box(0.2, gy, 0.32, gy + 0.12, 40, TIMBER)
    s.add(poly([P(0.3, 0.3, 0), P(2.7, 0.3, 0), P(2.7, 0.9, 0), P(0.3, 0.9, 0)], '#8f7c55'))
    s.box(0.5, 0.35, 1.3, 0.75, 16, LOGS, planks=4)
    s.on_face('L', 0.5, 0.35, 1.3, 0.75, logs_local(4, 0, 3, 3) + logs_local(30, 0, 2, 3))
    s.gable(0.1, 0.1, 2.9, 1.0, 42, 22, SHINGLE, ridge='x')
    # piles in the yard
    s.box(0.5, 1.4, 1.4, 1.9, 18, LOGS, planks=4.5)
    s.on_face('L', 0.5, 1.4, 1.4, 1.9, logs_local(2, 0, 3, 3) + logs_local(26, 0, 3, 3) + logs_local(50, 0, 2, 3))
    for (a, b, h) in ((1.8, 1.3, 14), (2.15, 1.3, 14), (1.8, 1.65, 10), (2.2, 1.7, 22), (1.95, 1.95, 12)):
        s.box(a, b, a + 0.3, b + 0.3, h, STONE_D, courses=6)
    x, y = P(1.0, 2.6)
    s.add(sack(x - 14, y) + sack(x - 4, y + 3) + sack(x - 9, y - 6, '#d6c8a0') + barrel(x + 60, y - 14) + barrel(x + 72, y - 8))
    # low fence along the two front edges with a gap (gate) at the front corner side
    for i in range(9):
        t = i / 8
        if 0.42 < t < 0.6:
            continue
        a = P(0.05 + 2.9 * t, 2.95)
        b = P(2.95, 0.05 + 2.9 * t)
        s.add(line(a, (a[0], a[1] - 10), TIMBER['right'], 2.4) + line(b, (b[0], b[1] - 10), TIMBER['right'], 2.4))
    for (p0, p1) in ((P(0.05, 2.95), P(1.25, 2.95)), (P(1.8, 2.95), P(2.95, 2.95)), (P(2.95, 2.95), P(2.95, 0.05))):
        s.add(line((p0[0], p0[1] - 7), (p1[0], p1[1] - 7), TIMBER['top'], 1.6) + line((p0[0], p0[1] - 3), (p1[0], p1[1] - 3), TIMBER['left'], 1.4))
    s.banner(2.9, 0.15, 40, 20)
    return s


def mill():
    s = S(2, 2, 170)
    s.shadow(0.4, 0.4, 1.6, 1.6, 110)
    s.box(0.45, 0.45, 1.55, 1.55, 24, STONE_D, courses=6)
    s.box(0.55, 0.55, 1.45, 1.45, 84, STONE, z0=24, courses=7)
    s.on_face('L', 0.55, 0.55, 1.45, 1.45, door_local(22, 14, 22, col='#5f432a') + window_local(26, 50, 7, 9))
    s.on_face('R', 0.55, 0.55, 1.45, 1.45, window_local(24, 60, 7, 9, lit=False), z0=0)
    s.pyramid(0.5, 0.5, 1.5, 1.5, 108, 44, THATCH, oh=0.1)
    # sails in the plane of the left face, hub on the front
    hx, hy = s.P(1.0, 1.55, 104)
    sails = []
    for a in (25, 115, 205, 295):
        sails.append(f'<g transform="translate({f(hx)} {f(hy)}) matrix(1 0.5 0 1 0 0) rotate({a})">'
                     f'<rect x="-2" y="-78" width="4" height="78" fill="{TIMBER["right"]}"/><rect x="2" y="-74" width="15" height="58" fill="#efe7d4"/>'
                     f'<path d="M2 -60h15M2 -46h15M2 -32h15M9.5 -74v58" stroke="{TIMBER["left"]}" stroke-width="1"/></g>')
    s.add(''.join(sails) + f'<circle cx="{f(hx)}" cy="{f(hy)}" r="5" fill="{TIMBER["right"]}"/>')
    x, y = s.P(1.6, 1.9)
    s.add(sack(x + 10, y - 4) + sack(x + 22, y - 10) + sack(x + 16, y + 1, '#d6c8a0'))
    return s


def woodcutter():
    s = S(1, 1, 80)
    s.shadow(0.15, 0.15, 0.85, 0.85, 40)
    s.box(0.18, 0.2, 0.82, 0.8, 30, LOGS, planks=4.5)
    s.on_face('L', 0.18, 0.2, 0.82, 0.8, door_local(16, 10, 17, arch=False))
    s.on_face('R', 0.18, 0.2, 0.82, 0.8, window_local(14, 12, 6, 7))
    s.gable(0.18, 0.2, 0.82, 0.8, 30, 24, SHINGLE, ridge='y')
    s.box(0.84, 0.25, 1.0, 0.75, 14, LOGS, planks=3.5)
    s.on_face('R', 0.84, 0.25, 1.0, 0.75, logs_local(2, 0, 3, 2.6))
    x, y = s.P(0.6, 1.0)
    s.add(f'<ellipse cx="{f(x - 22)}" cy="{f(y - 6)}" rx="6" ry="3" fill="#c9a274"/><rect x="{f(x - 28)}" y="{f(y - 6)}" width="12" height="5" fill="{TIMBER["left"]}"/>'
          + line((x - 24, y - 8), (x - 20, y - 22), TIMBER['right'], 2) + poly([(x - 21, y - 22), (x - 14, y - 26), (x - 13, y - 20)], '#b5b1a8'))
    return s


def hovel():
    s = S(1, 1, 80)
    s.shadow(0.2, 0.2, 0.8, 0.8, 34)
    s.box(0.2, 0.22, 0.8, 0.78, 26, PLASTER)
    s.on_face('L', 0.2, 0.22, 0.8, 0.78, door_local(14, 9, 15, arch=False) + window_local(28, 10, 6, 6))
    s.on_face('R', 0.2, 0.22, 0.8, 0.78, '<path d="M4 -4h8M20 -16h6" stroke="#ad9c7b" stroke-width="1"/>' + window_local(14, 10, 6, 6, lit=False))
    s.gable(0.2, 0.22, 0.8, 0.78, 26, 26, THATCH, ridge='x', oh=0.1)
    s.box(0.58, 0.32, 0.68, 0.42, 26, STONE_D, z0=40)
    x, y = s.P(0.63, 0.37, 68)
    s.smoke(x, y - 6)
    x, y = s.P(0.95, 0.6)
    s.add(sack(x - 4, y + 2, '#d6c8a0'))
    return s


def barracks():
    s = S(2, 2, 150)
    s.shadow(0.1, 0.1, 1.9, 1.9, 90)
    s.box(0.15, 0.55, 1.55, 1.85, 40, STONE, courses=7)
    s.on_face('L', 0.15, 0.55, 1.55, 1.85, door_local(38, 14, 22) + window_local(14, 18, 7, 9) + window_local(68, 18, 7, 9)
              + f'<circle cx="26" cy="-30" r="5" fill="{LORD}"/><circle cx="26" cy="-30" r="1.6" fill="{GOLD}"/><circle cx="64" cy="-30" r="5" fill="{LORD}"/><circle cx="64" cy="-30" r="1.6" fill="{GOLD}"/>')
    s.on_face('R', 0.15, 0.55, 1.55, 1.85, window_local(30, 18, 7, 9, lit=False))
    s.gable(0.15, 0.55, 1.55, 1.85, 40, 28, TILE, ridge='y')
    s.box(1.3, 0.1, 1.9, 0.7, 108, STONE, courses=7)
    s.on_face('L', 1.3, 0.1, 1.9, 0.7, window_local(16, 70, 5, 10, lit=False))
    s.on_face('R', 1.3, 0.1, 1.9, 0.7, window_local(16, 80, 5, 10, lit=False))
    s.merlons(1.3, 0.1, 1.9, 0.7, 108, STONE, n=4)
    s.banner(1.6, 0.4, 117, 20)
    # weapon rack and training post at the front
    x, y = s.P(1.75, 1.9)
    rack = line((x - 4, y), (x - 4, y - 18), TIMBER['right'], 2) + line((x + 22, y + 13), (x + 22, y - 5), TIMBER['right'], 2) + line((x - 4, y - 14), (x + 22, y - 1), TIMBER['top'], 1.6)
    for k in range(4):
        px, py = x + k * 6, y + k * 3
        rack += line((px, py), (px + 2, py - 30), TIMBER['left'], 1.2) + poly([(px + 1, py - 30), (px + 2, py - 36), (px + 3.4, py - 30)], '#c9c5bc')
    s.add(rack)
    return s


def hunter_lodge():
    s = S(1, 1, 80)
    s.shadow(0.15, 0.15, 0.85, 0.85, 38)
    s.box(0.18, 0.2, 0.82, 0.8, 28, LOGS, planks=4)
    s.on_face('L', 0.18, 0.2, 0.82, 0.8, door_local(16, 10, 16, arch=False))
    s.gable(0.18, 0.2, 0.82, 0.8, 28, 22, MOSS, ridge='x', oh=0.1)
    x, y = s.P(0.82, 0.5, 40)
    s.add(f'<path d="M{f(x)} {f(y)}q-6-5-7-13M{f(x - 4)} {f(y - 7)}l-5-1M{f(x)} {f(y)}q6-5 7-13M{f(x + 4)} {f(y - 7)}l5-1" stroke="#efe5cc" stroke-width="2" fill="none" stroke-linecap="round"/>')
    x, y = s.P(0.4, 1.0)
    s.add(line((x - 10, y), (x - 10, y - 20), TIMBER['right'], 2) + line((x + 6, y + 8), (x + 6, y - 12), TIMBER['right'], 2) + line((x - 10, y - 18), (x + 6, y - 10), TIMBER['top'], 1.4)
          + poly([(x - 7, y - 16), (x + 3, y - 11), (x + 2, y - 1), (x - 6, y - 5)], '#b07b50'))
    return s


BUILDINGS = {'keep': keep, 'stockpile': stockpile, 'mill': mill, 'woodcutter': woodcutter, 'hovel': hovel, 'barracks': barracks, 'hunter_lodge': hunter_lodge}

# ---------- terrain decals ----------


def tree(x, y, rng, s=1.0, conifer=False):
    o = [f'<ellipse cx="{f(x + 10 * s)}" cy="{f(y + 2)}" rx="{f(15 * s)}" ry="{f(5 * s)}" fill="{SHADOW}" opacity="0.25"/>',
         f'<rect x="{f(x - 2 * s)}" y="{f(y - 12 * s)}" width="{f(4 * s)}" height="{f(12 * s)}" fill="#6a4c30"/>']
    if conifer:
        for k, w in enumerate((15, 12, 8)):
            yy = y - 8 * s - k * 11 * s
            o.append(poly([(x - w * s, yy), (x, yy - 18 * s), (x + w * s, yy)], '#4d6a3c') + poly([(x, yy), (x, yy - 18 * s), (x + w * s, yy)], '#3c5631'))
    else:
        base = rng.choice(['#5f7c40', '#678543', '#5a763d'])
        for dx, dy, r in ((-6, -18, 10), (6, -19, 10), (0, -27, 11)):
            o.append(f'<circle cx="{f(x + dx * s)}" cy="{f(y + dy * s)}" r="{f(r * s)}" fill="{base}"/>')
        o.append(f'<circle cx="{f(x - 4 * s)}" cy="{f(y - 29 * s)}" r="{f(5.5 * s)}" fill="#7d9a52"/>')
        o.append(f'<circle cx="{f(x + 7 * s)}" cy="{f(y - 15 * s)}" r="{f(6 * s)}" fill="#4a6534" opacity="0.9"/>')
    return ''.join(o)


def boulder(x, y, s=1.0):
    return (f'<ellipse cx="{f(x + 6 * s)}" cy="{f(y + 1)}" rx="{f(14 * s)}" ry="{f(4 * s)}" fill="{SHADOW}" opacity="0.25"/>'
            + poly([(x - 12 * s, y), (x - 9 * s, y - 10 * s), (x - 1 * s, y - 15 * s), (x + 9 * s, y - 12 * s), (x + 13 * s, y - 2 * s), (x + 4 * s, y + 2 * s)], '#a7a092')
            + poly([(x - 9 * s, y - 10 * s), (x - 1 * s, y - 15 * s), (x + 9 * s, y - 12 * s), (x + 1 * s, y - 7 * s)], '#c9c2b2')
            + poly([(x + 9 * s, y - 12 * s), (x + 13 * s, y - 2 * s), (x + 4 * s, y + 2 * s), (x + 1 * s, y - 7 * s)], '#857e70')
            + f'<ellipse cx="{f(x - 3 * s)}" cy="{f(y - 11 * s)}" rx="{f(3 * s)}" ry="{f(1.4 * s)}" fill="#97a25c"/>')


def tuft(x, y, col='#7f8e46'):
    return f'<path d="M{f(x)} {f(y)}l-2-6M{f(x + 2)} {f(y)}l0-7M{f(x + 4)} {f(y)}l2-5" stroke="{col}" stroke-width="1.2" stroke-linecap="round"/>'


def reeds(x, y):
    return f'<path d="M{f(x)} {f(y)}l-1-10M{f(x + 3)} {f(y)}l1-12M{f(x + 6)} {f(y)}l2-9" stroke="#6f7d3e" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="{f(x + 3.6)}" cy="{f(y - 12)}" rx="1.2" ry="2.6" fill="#7b5a36"/>'


# ---------- units ----------


def figure(x, y, d, kind, s=1.0):
    """Small iso figure, d in SE, SW, NE, NW. Feet at (x, y)."""
    flip = d in ('SW', 'NW')
    back = d in ('NE', 'NW')
    body = {'peasant': ('#9a5f3d', '#7d4b30', '#d8cba6'), 'soldier': ('#a49577', '#857858', '#8a8a86')}[kind]
    o = [f'<ellipse cx="{f(x + 3)}" cy="{f(y)}" rx="7" ry="2.4" fill="{SHADOW}" opacity="0.3"/>',
         f'<path d="M{f(x - 2.4)} {f(y)}V{f(y - 8)}M{f(x + 2.4)} {f(y - 1)}V{f(y - 8)}" stroke="#4b3d2f" stroke-width="2.6" stroke-linecap="round"/>',
         f'<path d="M{f(x - 5)} {f(y - 7)}L{f(x - 4)} {f(y - 19)}Q{f(x)} {f(y - 21)} {f(x + 4)} {f(y - 19)}L{f(x + 5)} {f(y - 7)}Z" fill="{body[0]}"/>',
         f'<path d="M{f(x)} {f(y - 20)}Q{f(x + 4)} {f(y - 20)} {f(x + 4)} {f(y - 19)}L{f(x + 5)} {f(y - 7)}H{f(x)}Z" fill="{body[1]}"/>']
    if kind == 'soldier':
        o.append(f'<rect x="{f(x - 1.6)}" y="{f(y - 19)}" width="3.2" height="12" fill="{LORD}"/>')
    hx = x + (1.2 if not flip else -1.2)
    o.append(f'<circle cx="{f(hx)}" cy="{f(y - 24)}" r="4" fill="{"#d6a77d" if not back else body[2]}"/>')
    if kind == 'soldier':
        o.append(f'<path d="M{f(hx - 4.6)} {f(y - 24.6)}Q{f(hx)} {f(y - 31)} {f(hx + 4.6)} {f(y - 24.6)}Z" fill="#8a8a86"/><rect x="{f(hx - 5.6)}" y="{f(y - 25.4)}" width="11.2" height="1.6" fill="#6d6d69"/>')
        sx = x + (7 if not flip else -7)
        o.append(f'<path d="M{f(sx)} {f(y + 1)}V{f(y - 36)}" stroke="#6a4c30" stroke-width="1.4"/><path d="M{f(sx - 1.6)} {f(y - 36)}L{f(sx)} {f(y - 41)}L{f(sx + 1.6)} {f(y - 36)}Z" fill="#c9c5bc"/>')
        shx = x + (-5 if not flip else 5)
        if not back:
            o.append(f'<circle cx="{f(shx)}" cy="{f(y - 14)}" r="4.4" fill="{LORD}"/><circle cx="{f(shx)}" cy="{f(y - 14)}" r="1.4" fill="{GOLD}"/>')
        else:
            o.append(f'<circle cx="{f(x)}" cy="{f(y - 14)}" r="4.6" fill="{LORD}"/><circle cx="{f(x)}" cy="{f(y - 14)}" r="1.4" fill="{GOLD}"/>')
    else:
        if back:
            o.append(f'<path d="M{f(hx - 4)} {f(y - 23)}Q{f(hx)} {f(y - 30)} {f(hx + 4)} {f(y - 23)}Z" fill="#c8bb98"/>')
        else:
            o.append(f'<path d="M{f(hx - 4.2)} {f(y - 23.4)}Q{f(hx)} {f(y - 30)} {f(hx + 4.2)} {f(y - 23.4)}Q{f(hx)} {f(y - 26.4)} {f(hx - 4.2)} {f(y - 23.4)}Z" fill="{body[2]}"/>')
            ex = hx + (1.6 if not flip else -1.6)
            o.append(f'<circle cx="{f(ex)}" cy="{f(y - 24)}" r="0.6" fill="#2d2620"/>')
    return ''.join(o)


# ---------- icons ----------
def icon(i, size):
    body = {
        'wood': f'<g transform="translate(16 18)">' + poly([(-12, 2), (4, 10), (14, 5), (-2, -3)], '#94693f') + poly([(-12, 2), (-12, -4), (-2, -9), (-2, -3)], '#a98153')
                + poly([(-2, -3), (-2, -9), (14, -1), (14, 5)], '#6f4e30') + '<ellipse cx="-7" cy="-2" rx="4.4" ry="3" fill="#d6b07c"/><ellipse cx="-7" cy="-2" rx="1.8" ry="1.2" fill="#b18855"/></g>',
        'stone': poly([(16, 6), (28, 12), (16, 18), (4, 12)], '#ece3cf') + poly([(4, 12), (16, 18), (16, 27), (4, 21)], '#d9cdb1') + poly([(16, 18), (28, 12), (28, 21), (16, 27)], '#ab9d81'),
        'apple': '<circle cx="16" cy="18" r="10" fill="#b5442f"/><path d="M16 8a10 10 0 0 1 0 20Z" fill="#963625"/><ellipse cx="11.5" cy="15" rx="2.4" ry="3.4" fill="#d87a62"/><path d="M16 9q1-5 6-6q-1 5-6 6Z" fill="#6c8a42"/>',
        'meat': '<path d="M18 5C26 4 30 11 27 18C25 23 19 25 14 22L11 19C8 14 10 6 18 5Z" fill="#b5513a"/><path d="M27 15C25 21 20 24 15 22L19 16C22 17 25 15 27 11Z" fill="#8f3c29"/><path d="M12 20L6 26" stroke="#efe5cc" stroke-width="3.4" stroke-linecap="round"/><circle cx="5" cy="25" r="2.6" fill="#efe5cc"/><circle cx="7.6" cy="28" r="2.6" fill="#e2d6b8"/>',
        'bread': '<path d="M4 22Q4 11 16 10Q28 11 28 22Q28 26 24 26H8Q4 26 4 22Z" fill="#c78a4c"/><path d="M18 11Q28 12 28 22Q28 26 24 26H18Z" fill="#a46d38"/><path d="M10 15l3 5M16 13l3 6M22 15l3 5" stroke="#efcf9c" stroke-width="2" stroke-linecap="round"/>',
        'gold': f'<circle cx="16" cy="16" r="12" fill="{GOLD}"/><path d="M16 4a12 12 0 0 1 0 24Z" fill="#b48a30"/><circle cx="16" cy="16" r="7.4" fill="none" stroke="#f3d68a" stroke-width="1.4"/>',
        'people': '<circle cx="12" cy="10" r="4" fill="#d6a77d"/><path d="M6 26Q6 16 12 16Q18 16 18 26Z" fill="#9a5f3d"/><circle cx="21" cy="12" r="3.4" fill="#c99a70"/><path d="M16.4 26Q16.6 18 21 18Q26 18 26 26Z" fill="#7d4b30"/>',
        'smile': '<circle cx="16" cy="16" r="12" fill="#7fa451"/><circle cx="12" cy="13" r="1.6" fill="#2d2620"/><circle cx="20" cy="13" r="1.6" fill="#2d2620"/><path d="M10 19q6 6 12 0" stroke="#2d2620" stroke-width="2" fill="none" stroke-linecap="round"/>',
    }[i]
    return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{body}</svg>'


# ---------- scene ----------
OX, OY = 960, -150


def SP(gx, gy, z=0):
    return (OX + (gx - gy) * 64, OY + (gx + gy) * 32 - z)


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


TCOL = {'grass': GRASS[0], 'forest': FOREST_G[0], 'rock': ROCK_G[0], 'fertile': FERT[0], 'water': WATER[0]}


def scene(sprites):
    rng = random.Random(42)
    ground, objs = [], []
    for gx in range(-6, 32):
        for gy in range(-6, 32):
            x, y = SP(gx, gy)
            if x < -140 or x > 2060 or y < -80 or y > 1160:
                continue
            t = terr(gx, gy)
            ground.append(poly([SP(gx, gy), SP(gx + 1, gy), SP(gx + 1, gy + 1), SP(gx, gy + 1)], TCOL[t], f' stroke="{TCOL[t]}" stroke-width="0.6"'))
    # wavy region borders: each tile pushes soft blobs of its own colour across edges it shares with another terrain
    for gx in range(-6, 32):
        for gy in range(-6, 32):
            t = terr(gx, gy)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if terr(gx + dx, gy + dy) == t:
                    continue
                for k in range(2):
                    a = gx + 0.5 + dx * rng.uniform(0.45, 0.75) + (rng.uniform(-0.35, 0.35) if dx == 0 else 0)
                    b = gy + 0.5 + dy * rng.uniform(0.45, 0.75) + (rng.uniform(-0.35, 0.35) if dy == 0 else 0)
                    x, y = SP(a, b)
                    if -80 < x < 2000 and -60 < y < 1140:
                        ground.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rng.uniform(30, 44))}" ry="{f(rng.uniform(12, 18))}" fill="{TCOL[t]}"/>')
    # soft patches across tile borders so the grid never shows
    for _ in range(140):
        gx, gy = rng.uniform(-4, 30), rng.uniform(-4, 30)
        t = terr(int(gx), int(gy))
        x, y = SP(gx, gy)
        col = {'grass': GRASS[rng.randint(1, 2)], 'forest': FOREST_G[1], 'rock': ROCK_G[1], 'fertile': FERT[1], 'water': WATER[1]}[t]
        ground.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rng.uniform(30, 70))}" ry="{f(rng.uniform(10, 22))}" fill="{col}" opacity="0.8"/>')
    # water shore highlight and fields
    for gx in range(9, 15):
        for gy in range(16, 21):
            if terr(gx, gy) != 'fertile':
                continue
            for k in range(1, 6):
                ground.append(line(SP(gx + k / 6, gy + 0.05), SP(gx + k / 6, gy + 0.95), '#7d5c37', 1.4, 0.7))
    # wheat field block
    for gx in range(12, 15):
        for gy in range(17, 20):
            if terr(gx, gy) == 'fertile':
                ground.append(poly([SP(gx + 0.05, gy + 0.05), SP(gx + 0.95, gy + 0.05), SP(gx + 0.95, gy + 0.95), SP(gx + 0.05, gy + 0.95)], '#d9b55e'))
                for k in range(1, 5):
                    ground.append(line(SP(gx + k / 5, gy + 0.1), SP(gx + k / 5, gy + 0.9), '#b8923f', 1.2, 0.8))
    # paths
    path_pts = [SP(10.5, 12.2), SP(10.6, 14), SP(12, 15.5), SP(15.5, 16.2)]
    path_pts2 = [SP(10.6, 13.4), SP(13, 12.6), SP(14.5, 11.6)]
    path_pts3 = [SP(10.6, 13.4), SP(8.5, 13.6), SP(7.2, 12.2)]
    for pp in (path_pts, path_pts2, path_pts3):
        d = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pp)
        ground.append(f'<path d="{d}" stroke="#c9b27f" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
                      f'<path d="{d}" stroke="#b9a06c" stroke-width="1.2" fill="none" stroke-dasharray="2 9" stroke-linecap="round"/>')
    # buildings
    placed = [('keep', 9, 9, 3), ('stockpile', 14, 7, 3), ('barracks', 8, 12, 2), ('woodcutter', 6, 11, 1), ('hunter_lodge', 8, 16, 1),
              ('hovel', 13, 12, 1), ('hovel', 13, 13, 1), ('hovel', 12, 14, 1), ('mill', 16, 14, 2)]
    occupied = set()
    for name, gx, gy, n in placed:
        sp = sprites[name]
        x, y = SP(gx, gy)
        key = SP(gx + n, gy + n)[1]
        objs.append((key, f'<use href="#e-{name}" x="{f(x - sp.ox)}" y="{f(y - sp.oy)}" width="{sp.W}" height="{sp.H}"/>'))
        for a in range(gx - 1, gx + n + 1):
            for b in range(gy - 1, gy + n + 1):
                occupied.add((a, b))
    for a in range(9, 16):
        for b in range(16, 21):
            occupied.add((a, b))
    # decals: trees, boulders, tufts, reeds
    for _ in range(1400):
        gx, gy = rng.uniform(-6, 31), rng.uniform(-6, 31)
        x, y = SP(gx, gy)
        if x < -40 or x > 1960 or y < -20 or y > 1140 or (int(gx), int(gy)) in occupied:
            continue
        t = terr(int(gx), int(gy))
        if t == 'forest':
            objs.append((y, tree(x, y, rng, rng.uniform(0.9, 1.25), conifer=rng.random() < 0.3)))
        elif t == 'grass' and rng.random() < 0.06:
            objs.append((y, tree(x, y, rng, rng.uniform(0.8, 1.05))))
        elif t == 'grass' and rng.random() < 0.3:
            objs.append((y, tuft(x, y)))
        elif t == 'rock' and rng.random() < 0.35:
            objs.append((y, boulder(x, y, rng.uniform(0.7, 1.5))))
        elif t == 'water' and terr(int(gx) - 1, int(gy)) != 'water' and rng.random() < 0.6:
            objs.append((y, reeds(x, y)))
        elif t == 'water' and rng.random() < 0.05:
            objs.append((y, f'<path d="M{f(x)} {f(y)}q6-3 12 0" stroke="#8fc0c2" stroke-width="1.4" fill="none" opacity="0.8"/>'))
    # units: peasants on paths, soldiers at the gate, a woodcutter, a hunter
    units = [(SP(10.4, 12.9), 'SW', 'soldier'), (SP(11.2, 12.6), 'SE', 'soldier'), (SP(12.2, 15.2), 'SE', 'peasant'), (SP(13.4, 12.9), 'NE', 'peasant'),
             (SP(8.6, 13.5), 'SW', 'peasant'), (SP(6.4, 10.4), 'NW', 'peasant'), (SP(15, 16), 'SE', 'peasant'), (SP(13.3, 18.3), 'SW', 'peasant')]
    for (x, y), d, k in units:
        objs.append((y, figure(x, y, d, k)))
        if k == 'peasant' and d in ('SE', 'SW'):
            objs.append((y + 0.1, f'<g transform="translate({f(x - 7)} {f(y - 44)}) scale(0.44)">{icon("wood" if d == "SW" else "bread", 14)[:-6].split(">", 1)[1]}</g>'))
    objs.sort(key=lambda o: o[0])
    return ''.join(ground) + ''.join(o for _, o in objs)


def main():
    sprites = {k: fn() for k, fn in BUILDINGS.items()}
    defs = ''.join(f'<symbol id="e-{k}" viewBox="0 0 {s.W} {s.H}">{s.svg()}</symbol>' for k, s in sprites.items())
    sc = scene(sprites)
    defs += f'<symbol id="e-scene" viewBox="0 0 1920 1080">{sc}</symbol>'

    def thumb(bid):
        s = sprites[bid]
        return f'<svg width="56" height="{f(56 * s.H / s.W)}" viewBox="0 0 {s.W} {s.H}" aria-hidden="true" style="max-height: 80px"><use href="#e-{bid}"/></svg>'

    theme = dict(bar='rgba(34,38,44,0.94)', bar_edge='border-bottom: 1px solid #4a525c', bar_edge_b='border-top: 1px solid #4a525c', chip='#2f353d', chip2='#e9e2d2',
                 chip_border='', r=8, text='#f3eee4', muted='#aab2bc', title='#f3eee4', good='#9fd07a', accent='#d6a640', on_accent='#22262c',
                 btn_border='none', card='#f3eee4', card_text='#2d2620', card_border='2px solid transparent', card_sel='2px solid #d6a640',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=thumb, panel='#f6f1e6', panel_text='#2d2620', panel_muted='#6c6358', panel_border='box-shadow: 0 10px 30px rgba(20,16,10,0.35)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži',
                 panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.', thumb_bg='#9fac5f',
                 panel_thumb=thumb('barracks').replace('width="56"', 'width="84"').replace('max-height: 80px', 'max-height: 90px'),
                 track='#e2d9c6', danger='#b5513a',
                 panel_rows=[('people', 'Vojáci', 60, '#2f5a9a', '3 / 5'), ('bread', 'Chléb', 40, '#c78a4c', '4 / 10'), ('smile', 'Výcvik', 70, '#7fa451', '70 %')])

    def bset(names):
        out = ''
        for n in names:
            s = sprites[n]
            out += (f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="{s.W}" height="{s.H}" viewBox="0 0 {s.W} {s.H}" aria-hidden="true">'
                    f'<polygon points="{pts([s.P(0, 0), s.P(s.w, 0), s.P(s.w, s.d), s.P(0, s.d)])}" fill="#e4dccb" stroke="#c9bfa9" stroke-dasharray="4 3"/>'
                    f'<use href="#e-{n}" width="{s.W}" height="{s.H}"/></svg><span style="font-size: 15px; font-weight: 700">{n} · {s.w}×{s.d} · {s.W}×{s.H}</span></div>')
        return out

    def tile(t, deco=''):
        P = lambda a, b: (64 + (a - b) * 64, (a + b) * 32)
        d = poly([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], TCOL[t])
        return f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="128" height="64" viewBox="0 0 128 64" aria-hidden="true">{d}{deco}</svg><span style="font-size: 14px; font-weight: 700">{t}</span></div>'

    rng = random.Random(3)
    decal_demo = (f'<svg width="560" height="250" viewBox="0 0 560 250" aria-hidden="true">'
                  + ''.join(poly([(280 + (a - b) * 64, 20 + (a + b) * 32), (280 + (a + 1 - b) * 64, 20 + (a + 1 + b) * 32), (280 + (a + 1 - b - 1) * 64, 20 + (a + b + 2) * 32), (280 + (a - b - 1) * 64, 20 + (a + b + 1) * 32)],
                                 FOREST_G[0] if a + b < 3 else GRASS[0], ' stroke="#ffffff" stroke-opacity="0.5" stroke-dasharray="4 4"') for a in range(3) for b in range(3))
                  + ''.join(tree(x, y, rng, 1.0, rng.random() < 0.3) for x, y in sorted([(200, 120), (240, 100), (270, 140), (310, 118), (230, 150), (180, 150), (290, 96)], key=lambda p: p[1]))
                  + tuft(350, 190) + tuft(380, 170) + tuft(300, 210) + boulder(420, 200, 0.9) + '</svg>')

    pal = [('Kontura (jen jemné hrany)', INK), ('Kámen vrch', STONE['top']), ('Kámen světlá stěna', STONE['left']), ('Kámen stín', STONE['right']), ('Trám', TIMBER['left']),
           ('Omítka', PLASTER['left']), ('Sláma', THATCH['front']), ('Taška', TILE['front']), ('Břidlice', SLATE['front']), ('Tráva', GRASS[0]), ('Les', FOREST_G[0]),
           ('Skála', ROCK_G[0]), ('Úrodná', FERT[0]), ('Voda', WATER[0]), ('Barva pána', LORD), ('Zlato, světlo', GOLD)]
    units_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="96" height="128" viewBox="-12 -44 24 48" aria-hidden="true">{figure(0, 0, d, k)}</svg>'
                        f'<span style="font-size: 15px; font-weight: 700">{k} {d}</span></div>' for k in ('peasant', 'soldier') for d in ('SE', 'SW', 'NE', 'NW'))
    icons_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{icon(i, 32)}{icon(i, 64)}<span style="font-size: 15px; font-weight: 700">{i}</span></div>' for i in ('wood', 'stone', 'apple', 'meat', 'bread', 'gold'))

    H = 3900
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>{defs}</defs></svg>
<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: {GRASS[0]}">
  <svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Izometrická mapa: pevnost, sklad, kasárna, pole, les, skála a voda"><use href="#e-scene" width="1920" height="1080"/></svg>
  {hud(theme, icon)}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 56px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #2f5a9a">Explorace E · slug axonometrie</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 60px; line-height: 1">Axonometrie</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Skutečný dimetrický pohled 2:1, dlaždice kosočtverec 128×64. Budovy mají dvě viditelné stěny a střechu, světlo zleva nahoře: vrch nejsvětlejší, levá stěna světlá, pravá ve stínu. Bez obrysů, jen ostré plochy, jemné světlé hrany a stín vržený doprava. Diorama s vlastním obsahem: hromady klád, pytle, sudy, stráž u brány, rákosí u vody, lidé s nákladem.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6c6358">Proti clip artu: žádné plovoucí ikony, žádná šedomodrá generika, stejné měřítko všude, malé příběhy uvnitř scény (podle směru Izometrie v knihovně).</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta</h3>
      <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px">{swatches(pal, '')}</div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Písmo</h3>
      <p style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 40px; line-height: 1.1">Kasárna a mlýn</p>
      <p style="margin: 0; font-size: 15px; color: #6c6358">Fraunces 700, nadpisy (beze změny)</p>
      <p style="margin: 0; font-weight: 700; font-size: 28px; font-variant-numeric: tabular-nums">1 250 zlata · 14 / 20 · +3</p>
      <p style="margin: 0; font-size: 15px; color: #6c6358">Source Sans 3, tabulkové číslice. HUD je tmavý a klidný, ať vynikne barevná diorama.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 16px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Budovy v reálné velikosti (kosočtverec = footprint)</h3>
    <div style="display: flex; flex-wrap: wrap; gap: 36px; align-items: flex-end">{bset(['keep', 'stockpile', 'barracks', 'mill'])}</div>
    <div style="display: flex; flex-wrap: wrap; gap: 36px; align-items: flex-end">{bset(['woodcutter', 'hovel', 'hunter_lodge'])}</div>
  </div>

  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén 128×64 a jak zmizí mřížka</h3>
      <div style="display: flex; gap: 18px">{tile('grass')}{tile('forest')}{tile('rock')}{tile('fertile')}{tile('water')}</div>
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Dlaždice jsou jen plná barva. Mřížku rozbijí tři vrstvy: vlnité hranice (každá dlaždice přesahuje k sousedovi jiného terénu dvěma měkkými skvrnami své barvy), skvrny v odstínu terénu přes hrany dlaždic a volné decaly (stromy, balvany, trsy, rákosí) seřazené podle hloubky spolu s budovami. Přechod les a tráva navíc dělají stromy, které přesahují hranici.</p>
      {decal_demo}
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Ikony a postavy</h3>
      <div style="display: flex; gap: 24px; align-items: flex-end">{icons_row}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end">{units_row}</div>
      <p style="margin: 0; font-size: 16px; color: #6c6358">Směry jsou diagonální (SE, SW, NE, NW), protože se chodí po kosočtvercích. Ve hře 4 snímky chůze na směr, 1:1 zhruba 24×44 px.</p>
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5×</h3>
      <svg width="960" height="540" viewBox="0 0 1920 1080" role="img" aria-label="Mapa v polovičním měřítku" style="border-radius: 8px"><use href="#e-scene" width="1920" height="1080"/></svg>
    </div>
    <div style="display: flex; flex-direction: column; gap: 16px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> nejvyšší. Hloubka, dvě stěny a stíny dělají z mapy dioramu, kterou chceš zkoumat.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> dobrá. V 0,5× drží siluety (věže pevnosti, lopatky mlýna, věž kasáren). Slabina: budovy zakrývají dlaždice za sebou, klik na zakrytou dlaždici chce obrysy nebo průhlednost.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> střední až vyšší. Kreslit jde generátorem z krabic a střech (jako tady), ale každá budova má dvě stěny a víc detailu. Postavy potřebují 4 diagonální směry.</p>
      <p style="margin: 0"><strong>Implementace:</strong> nejtěžší. Izometrický renderer, řazení podle hloubky, klik na kosočtverec, nové kotvy, přepočet cest a placement ghostu. Simulace se nemění, jen view vrstva. Odhad: několik dní práce na rendereru.</p>
      <p style="margin: 0"><strong>Riziko nekonzistence:</strong> nízké, když všechno kreslí jeden generátor z krabic. Vysoké, kdyby se kreslilo ručně nebo AI obrázky (porušená projekce).</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {H}px; position: relative; overflow: hidden; background: #efe9dc; color: #2d2620'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace E: Axonometrie', root, body, H))
    print('axo ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
