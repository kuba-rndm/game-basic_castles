"""Shared drawing helpers for the Kronika 2 sprite set (flat SVG, earthy palette, soft warm outline).

Every helper returns an SVG fragment string. No <use>, no url(), no fonts: each sprite file stays standalone.
Light comes from the top left: lit strips on the left, shade on the right, cast shadows to the lower right.
"""
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'sprites')

# Outline: dark warm brown, heavier on silhouettes, thin or none inside.
OL = '#3a2a1e'

# Palette (roles in STYLE_GUIDE.md, section Kronika 2)
STONE = dict(base='#b5a88f', light='#cbbfa6', dark='#8e836e', mortar='#7f7462')
STONE_DARK = dict(base='#968b77', light='#ab9f89', dark='#776d5c', mortar='#665d4e')
TIMBER = dict(base='#7a5a3c', light='#94714d', dark='#5a412b', line='#4c3725')
PLASTER = dict(base='#d6c8a5', light='#e3d7b8', dark='#b6a682', line='#a39472')
THATCH = dict(base='#b28d4c', light='#c8a764', dark='#8a6b35', row='#7a5c2c', kind='thatch')
SHINGLE = dict(base='#6d5038', light='#86654a', dark='#4e3828', row='#3f2d20', kind='shingle')
SLATE = dict(base='#58626b', light='#717c86', dark='#3f474f', row='#343b42', kind='shingle')
TILE = dict(base='#97503a', light='#ae654d', dark='#723a28', row='#5e2f20', kind='tile')
MOSS = dict(base='#5d6a3b', light='#72804a', dark='#465030', row='#3a4428', kind='thatch')
LORD = '#2f4a7d'
GOLD = '#c49a3e'
GLOW = '#e9b25a'
FIRE = '#d9692e'
FIRE_L = '#f0c04f'
SKIN = '#d4a27b'
IRON = '#6f6c66'


def svg(w, h, body):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n{body}\n</svg>\n'
    assert '<use' not in s and 'url(' not in s and 'font' not in s
    return s


def write(name, w, h, body):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(svg(w, h, body))


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def poly(pts):
    return 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pts) + 'Z'


def path(d, fill='none', stroke=None, sw=1, op=None, extra=''):
    s = f'<path d="{d}" fill="{fill}"'
    if stroke:
        s += f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round" stroke-linecap="round"'
    if op is not None:
        s += f' opacity="{op}"'
    return s + extra + '/>'


def rect(x, y, w, h, fill, stroke=None, sw=1, rx=0, op=None):
    s = f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="{fill}"'
    if rx:
        s += f' rx="{f(rx)}"'
    if stroke:
        s += f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round"'
    if op is not None:
        s += f' opacity="{op}"'
    return s + '/>'


def circle(cx, cy, r, fill, stroke=None, sw=1, op=None):
    s = f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}"'
    if stroke:
        s += f' stroke="{stroke}" stroke-width="{f(sw)}"'
    if op is not None:
        s += f' opacity="{op}"'
    return s + '/>'


def ellipse(cx, cy, rx, ry, fill, op=None, stroke=None, sw=1):
    s = f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="{fill}"'
    if stroke:
        s += f' stroke="{stroke}" stroke-width="{f(sw)}"'
    if op is not None:
        s += f' opacity="{op}"'
    return s + '/>'


def shadow(xl, xr, yb, W, wedge_h=16, ry=5):
    """Contact shadow under the base plus a cast shadow to the lower right, clamped to the canvas."""
    cx = (xl + xr) / 2 + 4
    rx = (xr - xl) / 2 + 5
    out = [ellipse(cx, yb, min(rx, W - cx), ry, OL, op=0.26)]
    x2 = min(xr + 10, W)
    if x2 > xr + 2:
        out.append(path(poly([(xr - 1, yb - wedge_h), (x2, yb - wedge_h + 7), (x2, yb + 3), (xr - 1, yb + 2)]), OL, op=0.16))
    return ''.join(out)


def stone_wall(x, y, w, h, m=STONE, course=7, block=12, sw=1.8, outline=True):
    out = [rect(x, y, w, h, m['base'])]
    out.append(rect(x, y, min(3.5, w / 6), h, m['light']))
    out.append(rect(x + w - min(6, w / 4), y, min(6, w / 4), h, m['dark'], op=0.85))
    lines = []
    row = 0
    yy = y + course
    while yy < y + h - 1:
        lines.append(f'M{f(x + 1)} {f(yy)}H{f(x + w - 1)}')
        off = (row % 2) * block / 2
        xx = x + off + block
        while xx < x + w - 2:
            lines.append(f'M{f(xx)} {f(yy - course + 0.6)}V{f(yy - 0.6)}')
            xx += block
        yy += course
        row += 1
    out.append(path(''.join(lines), stroke=m['mortar'], sw=0.8, op=0.75))
    if outline:
        out.append(rect(x, y, w, h, 'none', OL, sw))
    return ''.join(out)


def plank_wall(x, y, w, h, m=TIMBER, step=5, vertical=False, sw=1.6, outline=True):
    out = [rect(x, y, w, h, m['base']), rect(x, y, 2.5, h, m['light']), rect(x + w - 5, y, 5, h, m['dark'], op=0.8)]
    lines = []
    if vertical:
        xx = x + step
        while xx < x + w - 1:
            lines.append(f'M{f(xx)} {f(y + 1)}V{f(y + h - 1)}')
            xx += step
    else:
        yy = y + step
        while yy < y + h - 1:
            lines.append(f'M{f(x + 1)} {f(yy)}H{f(x + w - 1)}')
            yy += step
    out.append(path(''.join(lines), stroke=m['line'], sw=0.8, op=0.8))
    if outline:
        out.append(rect(x, y, w, h, 'none', OL, sw))
    return ''.join(out)


def log_wall(x, y, w, h, m=TIMBER, step=4.5, sw=1.6):
    out = [rect(x, y, w, h, m['base'])]
    yy = y
    i = 0
    while yy < y + h - 0.5:
        hh = min(step, y + h - yy)
        out.append(rect(x, yy + 0.4, w, hh - 0.8, m['light'] if i % 2 == 0 else m['base'], rx=hh / 2))
        out.append(path(f'M{f(x)} {f(yy + hh)}H{f(x + w)}', stroke=m['line'], sw=0.7, op=0.8))
        yy += step
        i += 1
    out.append(rect(x + w - 5, y, 5, h, m['dark'], op=0.6))
    for yy2 in [y + step * k + step / 2 for k in range(int(h // step))]:
        out.append(circle(x + 1.5, yy2, 1.6, '#a98458', OL, 0.6))
        out.append(circle(x + w - 1.5, yy2, 1.6, '#8a6a46', OL, 0.6))
    out.append(rect(x, y, w, h, 'none', OL, sw))
    return ''.join(out)


def half_timber(x, y, w, h, sw=1.6):
    p, t = PLASTER, TIMBER
    out = [rect(x, y, w, h, p['base']), rect(x, y, 2.5, h, p['light']), rect(x + w - 6, y, 6, h, p['dark'], op=0.8)]
    mid = y + h * 0.45
    beams = [f'M{f(x)} {f(mid)}H{f(x + w)}']
    n = max(2, int(w // 22))
    for i in range(n + 1):
        xx = x + w * i / n
        beams.append(f'M{f(xx)} {f(y)}V{f(y + h)}')
    for i in range(n):
        x0, x1 = x + w * i / n, x + w * (i + 1) / n
        beams.append(f'M{f(x0)} {f(mid)}L{f(x1)} {f(y)}' if i % 2 == 0 else f'M{f(x0)} {f(y)}L{f(x1)} {f(mid)}')
    out.append(path(''.join(beams), stroke=t['dark'], sw=2.2))
    out.append(rect(x, y, w, h, 'none', OL, sw))
    return ''.join(out)


def roof(xl0, xr0, ye, xl1, xr1, yr, m, sw=2, step=5.5):
    """Roof seen from the front: trapezoid (hip) or triangle (gable) from the eave (ye) to the ridge (yr)."""
    H = ye - yr
    out = [path(poly([(xl0, ye), (xl1, yr), (xr1, yr), (xr0, ye)]), m['base'])]
    # lit strip along the left slope, shade on the right
    out.append(path(poly([(xl0, ye), (xl1, yr), (xl1 + 4, yr), (xl0 + 11, ye)]), m['light']))
    out.append(path(poly([(xr0 - 13, ye), (xr1 - (4 if xr1 > xl1 else 0), yr), (xr1, yr), (xr0, ye)]), m['dark'], op=0.9))

    def xs(t):
        return xl0 + (xl1 - xl0) * t / H, xr0 + (xr1 - xr0) * t / H

    rows, ticks = [], []
    t = step
    k = 0
    while t < H - 1.5:
        a, b = xs(t)
        rows.append(f'M{f(a + 1.2)} {f(ye - t)}H{f(b - 1.2)}')
        a0, b0 = xs(t - step)
        if m['kind'] in ('shingle', 'tile'):
            gap = 7 if m['kind'] == 'shingle' else 5
            xx = a + (gap / 2 if k % 2 else gap)
            while xx < b - 2:
                ticks.append(f'M{f(xx)} {f(ye - t + 0.6)}V{f(ye - t + step - 0.6)}')
                xx += gap
        else:
            xx = a + 2 + (k % 2) * 2
            while xx < b - 2:
                ticks.append(f'M{f(xx)} {f(ye - t + step - 0.8)}L{f(xx + 1.2)} {f(ye - t + 1.2)}')
                xx += 4
        t += step
        k += 1
    out.append(path(''.join(rows), stroke=m['row'], sw=0.9, op=0.7))
    out.append(path(''.join(ticks), stroke=m['row'], sw=0.7, op=0.55))
    out.append(path(f'M{f(xl0)} {f(ye)}H{f(xr0)}', stroke=m['dark'], sw=2.4))
    out.append(path(poly([(xl0, ye), (xl1, yr), (xr1, yr), (xr0, ye)]), 'none', OL, sw))
    return ''.join(out)


def eave_shadow(x, y, w, h=4):
    return rect(x, y, w, h, OL, op=0.22)


def door(cx, yb, w=10, h=15, frame=STONE_DARK, wood=TIMBER, arch=True, sw=1.4):
    x = cx - w / 2
    r = w / 2
    d = f'M{f(x)} {f(yb)}V{f(yb - h + r)}a{f(r)} {f(r)} 0 0 1 {f(w)} 0V{f(yb)}Z' if arch else poly([(x, yb), (x, yb - h), (x + w, yb - h), (x + w, yb)])
    fr = f'M{f(x - 1.6)} {f(yb)}V{f(yb - h + r)}a{f(r + 1.6)} {f(r + 1.6)} 0 0 1 {f(w + 3.2)} 0V{f(yb)}Z' if arch else poly([(x - 1.6, yb), (x - 1.6, yb - h - 1.6), (x + w + 1.6, yb - h - 1.6), (x + w + 1.6, yb)])
    out = [path(fr, frame['base'], OL, 1), path(d, wood['dark'], OL, sw)]
    lines = ''.join(f'M{f(x + w * i / 3)} {f(yb - 0.5)}V{f(yb - h + (r * 0.5 if arch else 0.5))}' for i in (1, 2))
    out.append(path(lines, stroke=wood['line'], sw=0.8))
    out.append(circle(cx + w * 0.28, yb - h * 0.45, 0.8, '#b9a27a'))
    out.append(rect(x - 2.4, yb - 1.4, w + 4.8, 1.8, frame['light'], OL, 0.6))
    return ''.join(out)


def window(x, y, w=6, h=7, lit=True, shutters=True):
    out = [rect(x, y, w, h, '#2b211a', OL, 0.8)]
    if lit:
        out.append(rect(x + 0.8, y + h * 0.45, w - 1.6, h * 0.5, GLOW, op=0.9))
    out.append(path(f'M{f(x + w / 2)} {f(y)}V{f(y + h)}M{f(x)} {f(y + h / 2)}H{f(x + w)}', stroke='#5a412b', sw=0.6))
    if shutters:
        out.append(rect(x - 2.2, y - 0.4, 2.2, h + 0.8, TIMBER['base'], OL, 0.6))
        out.append(rect(x + w, y - 0.4, 2.2, h + 0.8, TIMBER['dark'], OL, 0.6))
    out.append(rect(x - 0.8, y + h, w + 1.6, 1.4, STONE['light'], OL, 0.5))
    return ''.join(out)


def barrel(x, yb, w=9, h=11):
    out = [path(f'M{f(x)} {f(yb)}Q{f(x - 1)} {f(yb - h / 2)} {f(x)} {f(yb - h)}H{f(x + w)}Q{f(x + w + 1)} {f(yb - h / 2)} {f(x + w)} {f(yb)}Z', TIMBER['light'], OL, 1.1)]
    out.append(rect(x + w * 0.62, yb - h + 0.6, w * 0.35, h - 1.2, TIMBER['dark'], op=0.6))
    out.append(path(f'M{f(x - 0.4)} {f(yb - h * 0.28)}H{f(x + w + 0.4)}M{f(x - 0.4)} {f(yb - h * 0.72)}H{f(x + w + 0.4)}', stroke=IRON, sw=1.2))
    out.append(ellipse(x + w / 2, yb - h, w / 2, 1.4, TIMBER['base'], stroke=OL, sw=0.8))
    return ''.join(out)


def sack(x, yb, w=9, h=10, col='#cfc09a'):
    d = f'M{f(x)} {f(yb)}Q{f(x - 1.5)} {f(yb - h * 0.7)} {f(x + w * 0.3)} {f(yb - h * 0.85)}L{f(x + w * 0.35)} {f(yb - h)}H{f(x + w * 0.65)}L{f(x + w * 0.7)} {f(yb - h * 0.85)}Q{f(x + w + 1.5)} {f(yb - h * 0.7)} {f(x + w)} {f(yb)}Z'
    return path(d, col, OL, 1) + path(f'M{f(x + w * 0.3)} {f(yb - h * 0.82)}H{f(x + w * 0.7)}', stroke='#8a6b45', sw=0.9) + path(f'M{f(x + w * 0.62)} {f(yb - h * 0.75)}Q{f(x + w + 0.6)} {f(yb - h * 0.5)} {f(x + w - 0.6)} {f(yb - 0.6)}', stroke='#a8996f', sw=1.4, op=0.8)


def crate(x, yb, s=10):
    return (rect(x, yb - s, s, s, TIMBER['light'], OL, 1) + rect(x + s - 3, yb - s, 3, s, TIMBER['dark'], op=0.6)
            + path(f'M{f(x)} {f(yb - s)}L{f(x + s)} {f(yb)}M{f(x + s / 2)} {f(yb - s)}V{f(yb)}', stroke=TIMBER['line'], sw=0.8))


def logs(x, yb, n=3, r=3.2, rows=2):
    """Stacked log ends, seen from the front."""
    out = []
    for row in range(rows):
        k = n - row
        for i in range(k):
            cx = x + r + i * 2 * r + row * r
            cy = yb - r - row * 2 * r * 0.9
            out.append(circle(cx, cy, r, '#c9a274', OL, 0.9))
            out.append(circle(cx, cy, r * 0.45, '#a8804f'))
    return ''.join(out)


def woodpile(x, yb, w=20, h=9):
    """Side-on stack of split logs with end grain on the right."""
    out = [rect(x, yb - h, w, h, TIMBER['base'], OL, 1)]
    out.append(path(''.join(f'M{f(x + 0.5)} {f(yb - h + h * i / 3)}H{f(x + w - 0.5)}' for i in (1, 2)), stroke=TIMBER['line'], sw=0.8))
    for i in range(3):
        out.append(circle(x + w - 1.5, yb - h / 6 - h * i / 3, h / 6, '#c9a274', OL, 0.6))
    return ''.join(out)


def cart(x, yb, load=None):
    out = [path(f'M{f(x + 18)} {f(yb - 7)}L{f(x + 27)} {f(yb - 3)}', stroke=TIMBER['dark'], sw=1.6)]
    out.append(rect(x, yb - 12, 20, 6, TIMBER['light'], OL, 1))
    out.append(path(f'M{f(x + 1)} {f(yb - 9)}H{f(x + 19)}', stroke=TIMBER['line'], sw=0.7))
    if load == 'stone':
        out += [path(poly([(x + 2, yb - 12), (x + 4, yb - 17), (x + 10, yb - 18), (x + 12, yb - 12)]), STONE['base'], OL, 0.9),
                path(poly([(x + 10, yb - 12), (x + 12, yb - 16), (x + 17, yb - 16), (x + 18, yb - 12)]), STONE['light'], OL, 0.9)]
    elif load == 'logs':
        out.append(logs(x + 2, yb - 12, 3, 2.6, 2))
    out.append(circle(x + 7, yb - 4, 4, TIMBER['dark'], OL, 1))
    out.append(circle(x + 7, yb - 4, 1.2, IRON))
    return ''.join(out)


def fence(x0, x1, yb, posts=None, h=8, gap=None):
    """Front fence with two rails; gap=(a, b) leaves an opening (gate)."""
    segs = [(x0, x1)] if not gap else [(x0, gap[0]), (gap[1], x1)]
    out = []
    for a, b in segs:
        out.append(path(f'M{f(a)} {f(yb - h * 0.75)}H{f(b)}M{f(a)} {f(yb - h * 0.35)}H{f(b)}', stroke=OL, sw=2.6))
        out.append(path(f'M{f(a)} {f(yb - h * 0.75)}H{f(b)}M{f(a)} {f(yb - h * 0.35)}H{f(b)}', stroke=TIMBER['light'], sw=1.2))
    pts = posts if posts is not None else []
    if not pts:
        for a, b in segs:
            n = max(1, round((b - a) / 22))
            pts += [a + (b - a) * i / n for i in range(n + 1)]
    for px in pts:
        out.append(rect(px - 1.6, yb - h - 1.5, 3.2, h + 1.5, TIMBER['base'], OL, 0.9))
    return ''.join(out)


def banner(x, y, w=8, h=14):
    """Small hanging banner in the lord's colour with a gold stripe (accent only)."""
    d = poly([(x, y), (x + w, y), (x + w, y + h), (x + w / 2, y + h - 3), (x, y + h)])
    return (rect(x - 1, y - 1.2, w + 2, 1.6, TIMBER['dark']) + path(d, LORD, OL, 0.9)
            + path(f'M{f(x + w / 2)} {f(y + 1.5)}V{f(y + h - 4.5)}', stroke=GOLD, sw=1.4))


def pennant(x, ytop, ybase, length=12):
    return (path(f'M{f(x)} {f(ybase)}V{f(ytop)}', stroke=OL, sw=1.8)
            + path(poly([(x, ytop + 0.5), (x + length, ytop + 3), (x, ytop + 6)]), LORD, OL, 0.8)
            + path(f'M{f(x + 1)} {f(ytop + 3)}H{f(x + length * 0.55)}', stroke=GOLD, sw=0.9))


def smoke(x, y):
    return (circle(x, y, 3.4, '#b9b3a8', OL, 0.6, op=0.85) + circle(x + 4, y - 5, 2.8, '#c9c4ba', OL, 0.5, op=0.75)
            + circle(x + 7, y - 10, 2.1, '#d6d2ca', OL, 0.5, op=0.6))


def apple_tree(cx, base, r=17, apples=True):
    """Apple tree: trunk, overlapping crown clusters, lit top-left, apples."""
    cc = base - 11 - r * 0.75
    out = [ellipse(cx + 5, base, r * 0.8, 3.6, OL, op=0.26)]
    out.append(rect(cx - 2.4, base - 13, 4.8, 13, TIMBER['base'], OL, 0.9))
    blobs = [(-r * 0.45, r * 0.15, r * 0.62), (r * 0.45, r * 0.1, r * 0.62), (0, -r * 0.3, r * 0.68)]
    for dx, dy, rr in blobs:
        out.append(circle(cx + dx, cc + dy, rr, '#4b6235', OL, 1.4))
    for dx, dy, rr in blobs:
        out.append(circle(cx + dx, cc + dy, rr - 0.7, '#4b6235'))
    out.append(circle(cx - r * 0.3, cc - r * 0.42, r * 0.36, '#61793f'))
    out.append(circle(cx + r * 0.5, cc + r * 0.3, r * 0.34, '#3a4f2a', op=0.8))
    if apples:
        for dx, dy in ((-0.5, 0.25), (0.35, -0.3), (0.6, 0.35), (-0.1, 0.5), (-0.55, -0.25), (0.1, -0.05)):
            out.append(circle(cx + dx * r, cc + dy * r, 1.6, '#a8402e', OL, 0.6))
    return ''.join(out)
