"""Kronika 2 unit sheets: 96x128, 4 walk frames x rows s, w, e, n, frame 24x32, feet at about y = 29.5.

Proportions about 1:4 (head about 7 px of a 27 px figure), muted clothes, thin warm outline.
Frame 0 = standing pose, frames 1 to 3 = stride, passing, other stride.
Usage: python3 design/kronika2/tools/units.py
"""
from lib import *

OW = 0.9   # outline weight on figures
FEET = 29.5
HIP = 21.5


def limb(d, col, w=2.2):
    return path(d, stroke=OL, sw=w + 1.1) + path(d, stroke=col, sw=w)


# Leg end points per frame (front view: lift one leg; side view: far and near leg)
FRONT_LEGS = [(29.5, 29.5), (28.0, 29.5), (29.5, 29.5), (29.5, 28.0)]
SIDE_LEGS = [((11.6, 11.2), (12.8, 13.4)), ((11.6, 8.9), (12.8, 15.6)), ((11.8, 11.8), (12.8, 13.6)), ((11.6, 15.0), (12.8, 9.6))]
SIDE_NEAR_KNEE = [None, None, (14.4, 26), None]
SIDE_ARM = [(12.6, 18.6), (10.4, 18.2), (12.8, 18.6), (15.0, 18.0)]   # near hand
BOB = [0, 0, -0.5, 0]


class Look:
    def __init__(self, tunic, tunic_d, legs, hood, hood_d, extra_front='', extra_back='', side_back='', side_front='',
                 hood_side=None, skin=SKIN, carry_side=None, front_after=''):
        self.__dict__.update(locals())


def head_front(lk, dy):
    y = 7.6 + dy
    o = circle(12, y, 3.3, lk.skin, OL, OW)
    o += circle(10.9, y + 0.3, 0.45, '#2b211a') + circle(13.1, y + 0.3, 0.45, '#2b211a')
    o += path(f'M8.6 {f(y + 0.9)}Q8.2 {f(y - 3.7)} 12 {f(y - 3.8)}Q15.8 {f(y - 3.7)} 15.4 {f(y + 0.9)}Q14.6 {f(y - 1.6)} 12 {f(y - 1.7)}Q9.4 {f(y - 1.6)} 8.6 {f(y + 0.9)}Z', lk.hood, OL, 0.7)
    return o


def head_back(lk, dy):
    y = 7.6 + dy
    return circle(12, y, 3.4, lk.hood, OL, OW) + path(f'M9.6 {f(y - 1.6)}Q12 {f(y - 3)} 14.4 {f(y - 1.6)}', stroke=lk.hood_d, sw=0.8)


def head_side(lk, dy):
    y = 7.6 + dy
    o = circle(12.6, y, 3.3, lk.skin, OL, OW)
    o += circle(15.9, y + 0.6, 0.7, lk.skin, OL, 0.5) + circle(14.4, y, 0.45, '#2b211a')
    o += path(f'M9.4 {f(y + 1.6)}Q8.8 {f(y - 3.6)} 12.8 {f(y - 3.7)}Q15.9 {f(y - 3.6)} 15.9 {f(y - 1.4)}L12.4 {f(y - 1.2)}L11.6 {f(y + 2.6)}Z', lk.hood, OL, 0.7)
    return o


def torso_front(lk, dy, back=False):
    y0, y1 = 11.4 + dy, HIP + 0.8 + dy
    o = path(f'M8.4 {f(y0 + 0.6)}Q12 {f(y0 - 0.8)} 15.6 {f(y0 + 0.6)}L16.4 {f(y1)}H7.6Z', lk.tunic, OL, OW)
    if back:
        o += path(poly([(8.4, y0 + 0.6), (12, y0 - 0.2), (12, y1), (7.6, y1)]), lk.tunic_d, op=0.55)
    else:
        o += path(poly([(12, y0 - 0.2), (15.6, y0 + 0.6), (16.4, y1), (12, y1)]), lk.tunic_d, op=0.75)
    o += path(f'M7.9 {f(y0 + 6.6)}H16.1', stroke='#4c3725', sw=1.1)
    return o


def arms_front(lk, f, dy):
    la = 0.6 if f == 3 else (-0.6 if f == 1 else 0)
    ra = -la
    o = ''
    for x, a in ((7.2, la), (16.8, ra)):
        o += limb(f'M{x} {f_(12.6 + dy)}L{f_(x + (0.2 if x > 12 else -0.2))} {f_(18.6 + dy + a)}', lk.tunic_d, 1.8)
        o += circle(x + (0.2 if x > 12 else -0.2), 19.2 + dy + a, 0.9, lk.skin, OL, 0.5)
    return o


def f_(v):
    return f(v)


def legs_front(lk, fr):
    l, r = FRONT_LEGS[fr]
    return limb(f'M10.6 {HIP}V{l}', lk.legs) + limb(f'M13.4 {HIP}V{r}', lk.legs) + \
        ellipse(10.4, l + 0.2, 1.5, 0.8, '#2f241b') + ellipse(13.6, r + 0.2, 1.5, 0.8, '#2f241b')


def legs_side(lk, fr):
    (fx0, fx1), (nx0, nx1) = SIDE_LEGS[fr]
    far = limb(f'M{fx0} {HIP}L{fx1} {FEET}', '#3e3226')
    knee = SIDE_NEAR_KNEE[fr]
    near_d = f'M{nx0} {HIP}L{knee[0]} {knee[1]}L{nx1} {FEET - 1.4}' if knee else f'M{nx0} {HIP}L{nx1} {FEET}'
    near = limb(near_d, lk.legs)
    ny = FEET - 1.4 if knee else FEET
    return far + ellipse(fx1 + 0.6, FEET + 0.2, 1.5, 0.8, '#2f241b') + near + ellipse(nx1 + 0.6, ny + 0.2, 1.5, 0.8, '#2f241b')


def torso_side(lk, dy):
    y0, y1 = 11.4 + dy, HIP + 0.8 + dy
    o = path(f'M9.4 {f(y0 + 0.6)}Q12.4 {f(y0 - 0.8)} 15 {f(y0 + 0.6)}L15.6 {f(y1)}H8.8Z', lk.tunic, OL, OW)
    o += path(poly([(12.6, y0 - 0.3), (15, y0 + 0.6), (15.6, y1), (12.6, y1)]), lk.tunic_d, op=0.6)
    o += path(f'M9 {f(y0 + 6.6)}H15.4', stroke='#4c3725', sw=1.1)
    return o


def arm_side(lk, fr, dy, far=False):
    hx, hy = SIDE_ARM[fr]
    if far:
        hx = 25.2 - hx
        col = '#3e3226'
    else:
        col = lk.tunic_d
    o = limb(f'M12.4 {f_(12.8 + dy)}L{f_(hx)} {f_(hy + dy)}', col, 1.8)
    o += circle(hx, hy + dy + 0.5, 0.9, lk.skin, OL, 0.5)
    return o


def frame(lk, d, fr):
    dy = BOB[fr]
    if d == 's':
        return lk.extra_back + legs_front(lk, fr) + torso_front(lk, dy) + arms_front(lk, fr, dy) + lk.extra_front + head_front(lk, dy) + lk.front_after
    if d == 'n':
        return legs_front(lk, fr) + torso_front(lk, dy, back=True) + arms_front(lk, fr, dy) + head_back(lk, dy) + getattr(lk, 'extra_back_n', '')
    # side (e); w is mirrored
    hx, hy = SIDE_ARM[fr]
    o = lk.side_back + arm_side(lk, fr, dy, far=True) + legs_side(lk, fr) + torso_side(lk, dy) + head_side(lk, dy)
    o += arm_side(lk, fr, dy)
    if lk.carry_side:
        o += lk.carry_side(hx, hy + dy)
    o += lk.side_front
    return o


def sheet(name, lk):
    parts = []
    for ri, d in enumerate(['s', 'w', 'e', 'n']):
        for fr in range(4):
            inner = frame(lk, 'e' if d == 'w' else d, fr)
            if d == 'w':
                inner = f'<g transform="translate(24 0) scale(-1 1)">{inner}</g>'
            parts.append(f'<g transform="translate({fr * 24} {ri * 32})">{inner}</g>')
    write(name, 96, 128, '\n'.join(parts))


# Peasant: undyed madder tunic, linen coif, dark hose
peasant = Look('#8b5b3e', '#6e452f', '#4b3d2f', '#cbbd9a', '#a89a78')
peasant.extra_back_n = ''

# Hunter: moss cloak with hood, bow and quiver on the back
H_CLOAK, H_CLOAK_D, H_HOOD = '#56633a', '#424d2c', '#4a5531'
hunter = Look(H_CLOAK, H_CLOAK_D, '#4b3d2f', H_HOOD, '#39422a',
              extra_back=path('M16.6 10.4Q19.6 16.6 16.6 23', stroke=OL, sw=2.2) + path('M16.6 10.4Q19.6 16.6 16.6 23', stroke='#7a5838', sw=1.1),
              extra_front=path('M10.6 14.2H13.4V22H10.6Z', '#6b5a3c'),
              side_back=path('M8.6 10.6Q5.8 16.6 8.6 23', stroke=OL, sw=2.2) + path('M8.6 10.6Q5.8 16.6 8.6 23', stroke='#7a5838', sw=1.1)
              + rect(9.2, 11.2, 2.4, 7.6, '#6e4f32', OL, 0.6) + path('M9.8 11.2V8.8M11 11.2V9', stroke='#cbbd9a', sw=0.8))
hunter.extra_back_n = (rect(10.6, 11.6, 2.8, 8, '#6e4f32', OL, 0.6) + path('M11.3 11.6V9M12.6 11.6V9.2', stroke='#cbbd9a', sw=0.8)
                       + path('M7.4 10.6Q12 17 16.6 23', stroke=OL, sw=2.2) + path('M7.4 10.6Q12 17 16.6 23', stroke='#7a5838', sw=1.1))

# Soldier: quilted gambeson, lord's blue tabard (accent), kettle helmet, spear, small round shield
S_GAMB, S_GAMB_D, S_HELM = '#9a8b6b', '#7c6f54', '#8a8882'
soldier = Look(S_GAMB, S_GAMB_D, '#4b3d2f', S_HELM, '#6c6a65',
               extra_front=path('M10.4 13H13.6V22.4H10.4Z', LORD, OL, 0.5) + path('M12 13.6V21.6', stroke=GOLD, sw=0.8),
               front_after=path('M4.4 29.6V3.4', stroke=OL, sw=2) + path('M4.4 29.6V3.4', stroke='#7a5838', sw=0.9)
               + path('M4.4 1.4l1.4 3.2h-2.8Z', '#b5b1a8', OL, 0.6)
               + circle(17.6, 17.6, 3.2, LORD, OL, 0.8) + circle(17.6, 17.6, 0.9, GOLD))
soldier.extra_back_n = (circle(12, 16.6, 3.6, LORD, OL, 0.8) + circle(12, 16.6, 1, GOLD)
                        + path('M19.6 29.6V3.4', stroke=OL, sw=2) + path('M19.6 29.6V3.4', stroke='#7a5838', sw=0.9)
                        + path('M19.6 1.4l1.4 3.2h-2.8Z', '#b5b1a8', OL, 0.6))
soldier.side_front = circle(11.2, 16.8, 3.1, LORD, OL, 0.8) + circle(11.2, 16.8, 0.9, GOLD)
soldier.carry_side = lambda hx, hy: (path(f'M{f(hx)} {f(min(hy + 9, 29.8))}V{f(hy - 15)}', stroke=OL, sw=2) + path(f'M{f(hx)} {f(min(hy + 9, 29.8))}V{f(hy - 15)}', stroke='#7a5838', sw=0.9)
                                     + path(f'M{f(hx)} {f(hy - 17.2)}l1.4 3.2h-2.8Z', '#b5b1a8', OL, 0.6))


def helmet_heads():
    """Soldier heads get a kettle helmet instead of a coif."""
    global head_front, head_back, head_side
    hf, hb, hs = head_front, head_back, head_side

    def k_front(lk, dy):
        if lk is not soldier:
            return hf(lk, dy)
        y = 7.6 + dy
        return (circle(12, y + 0.3, 3.2, lk.skin, OL, OW) + circle(10.9, y + 0.7, 0.45, '#2b211a') + circle(13.1, y + 0.7, 0.45, '#2b211a')
                + path(f'M8.8 {f(y - 0.4)}Q12 {f(y - 5.4)} 15.2 {f(y - 0.4)}Z', S_HELM, OL, 0.7)
                + rect(7.4, y - 0.9, 9.2, 1.6, '#6c6a65', OL, 0.6, rx=0.8))

    def k_back(lk, dy):
        if lk is not soldier:
            return hb(lk, dy)
        y = 7.6 + dy
        return (circle(12, y + 0.3, 3.2, '#5a412b', OL, OW) + path(f'M8.8 {f(y - 0.4)}Q12 {f(y - 5.4)} 15.2 {f(y - 0.4)}Z', S_HELM, OL, 0.7)
                + rect(7.4, y - 0.9, 9.2, 1.6, '#6c6a65', OL, 0.6, rx=0.8))

    def k_side(lk, dy):
        if lk is not soldier:
            return hs(lk, dy)
        y = 7.6 + dy
        return (circle(12.6, y + 0.3, 3.2, lk.skin, OL, OW) + circle(15.9, y + 0.9, 0.7, lk.skin, OL, 0.5) + circle(14.4, y + 0.4, 0.45, '#2b211a')
                + path(f'M9.4 {f(y - 0.4)}Q12.6 {f(y - 5.4)} 15.8 {f(y - 0.4)}Z', S_HELM, OL, 0.7)
                + rect(8, y - 0.9, 9.4, 1.6, '#6c6a65', OL, 0.6, rx=0.8))
    head_front, head_back, head_side = k_front, k_back, k_side


if __name__ == '__main__':
    helmet_heads()
    sheet('peasant', peasant)
    sheet('hunter', hunter)
    sheet('soldier', soldier)
    print('units ok')
