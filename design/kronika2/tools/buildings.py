"""Kronika 2 buildings. Canvas = tiles*64 wide, tiles*64 + 64 tall; door at the bottom centre of the footprint.

Usage: python3 design/kronika2/tools/buildings.py
"""
from lib import *


def merlons(xs, y, w, h, m=STONE):
    return ''.join(rect(x, y, w, h, m['light'], OL, 1.1) + rect(x + w - 2.2, y, 2.2, h, m['dark'], op=0.8) for x in xs)


def slit(x, y, h=10):
    return path(f'M{f(x)} {f(y + h)}V{f(y + 2)}a1.6 1.6 0 0 1 3.2 0V{f(y + h)}Z', '#2b211a', OL, 0.6)


def torch(x, y):
    return (rect(x - 0.8, y, 1.6, 6, TIMBER['dark']) + path(f'M{f(x)} {f(y - 5)}q3 3 1.4 5h-2.8q-1.6-2 1.4-5Z', FIRE, OL, 0.6)
            + circle(x, y - 1.6, 0.9, FIRE_L))


def keep():
    W, yb = 192, 246
    o = [shadow(8, 186, yb + 1, W, wedge_h=40)]
    # donjon
    o.append(stone_wall(62, 70, 68, 90))
    o.append(roof(70, 122, 68, 96, 96, 38, SLATE))
    o.append(merlons([62, 76, 90, 104, 119], 61, 9, 9))
    o.append(pennant(96, 20, 38, 14))
    o.append(slit(82, 92) + slit(107, 92))
    o.append(banner(91, 116, 10, 18))
    # wall walk and front curtain wall
    o.append(rect(28, 140, 136, 12, STONE['light'], OL, 1.4))
    o.append(stone_wall(28, 150, 136, 96))
    o.append(merlons([56, 74, 92, 110, 126], 140, 11, 11))
    # gate: stone arch, portcullis, doors
    o.append(path('M80 246V214a16 16 0 0 1 32 0V246Z', STONE_DARK['base'], OL, 1.6))
    o.append(path('M84 246V215a12 12 0 0 1 24 0V246Z', '#2b211a', OL, 1.2))
    o.append(rect(85, 228, 22, 18, TIMBER['dark'], OL, 0.8))
    o.append(path('M96 228V246M90.5 228V246M101.5 228V246', stroke=TIMBER['line'], sw=0.8))
    o.append(path('M88 205V228M92 203V228M96 202.5V228M100 203V228M104 205V228M85 211H107M84.5 219H107.5', stroke=IRON, sw=1.1))
    o.append(rect(78, 245, 36, 2, STONE['light'], OL, 0.6))
    o.append(banner(62, 160, 10, 18) + banner(120, 160, 10, 18))
    o.append(torch(76, 206) + torch(116, 206))
    # towers
    for x, rx in ((6, 2), (136, 132)):
        o.append(stone_wall(x, 108, 50, 138, course=7, block=10))
        o.append(merlons([x, x + 11, x + 22, x + 33, x + 42], 100, 8, 9))
        o.append(roof(rx, rx + 58, 104, rx + 29, rx + 29, 64, SLATE))
        o.append(slit(x + 23, 140) + slit(x + 23, 186))
    # lived-in props
    o.append(barrel(58, 247, 8, 10) + crate(124, 247, 9) + sack(66, 247, 7, 8))
    return W, 256, ''.join(o)


def stockpile():
    W, yb = 192, 246
    o = [shadow(6, 186, yb + 1, W, wedge_h=20)]
    o.append(rect(8, 84, 176, 160, '#9c8862', OL, 1.8, rx=6))
    o.append(path('M24 128h10M150 132h12M40 200h8M130 214h14M60 150h6', stroke='#86734f', sw=1.6))
    o.append(''.join(circle(x, y, 0.9, '#7c6a49') for x, y in ((30, 140), (166, 190), (52, 230), (140, 160), (100, 128))))
    # lean-to shed at the back
    o.append(rect(16, 100, 116, 18, '#2e241b', OL, 1))
    o.append(''.join(rect(x, 102, 5, 18, TIMBER['base'], OL, 0.9) for x in (16, 71, 127)))
    o.append(''.join(rect(24 + i * 8, 108 - (i % 3) * 2, 7, 10 + (i % 3) * 2, TIMBER['light'], OL, 0.7) for i in range(5)))
    o.append(logs(84, 118, 4, 2.6, 2))
    o.append(roof(10, 138, 104, 18, 130, 72, SHINGLE))
    # lumber stack with straps
    o.append(''.join(rect(56, 170 - i * 5, 50 - i * 2, 5, TIMBER['light'] if i % 2 else TIMBER['base'], OL, 0.8) for i in range(4)))
    o.append(path('M66 150V171M92 152V171', stroke=IRON, sw=1.2))
    o.append(logs(18, 178, 4, 3.4, 3))
    # stone pile
    o.append(path(poly([(118, 180), (122, 164), (136, 156), (152, 158), (164, 170), (166, 180)]), STONE['base'], OL, 1.5))
    o.append(path(poly([(122, 164), (136, 156), (134, 168)]), STONE['light']))
    o.append(path(poly([(152, 158), (164, 170), (166, 180), (150, 172)]), STONE['dark']))
    o.append(rect(140, 182, 14, 9, STONE['light'], OL, 1) + rect(154, 186, 12, 8, STONE['base'], OL, 1))
    # sacks, barrels, cart
    o.append(sack(22, 228, 10, 11) + sack(33, 230, 10, 10) + sack(28, 216, 9, 9, '#c4b48d'))
    o.append(barrel(138, 232) + barrel(149, 234, 8, 10))
    o.append(cart(52, 236, 'logs'))
    o.append(fence(6, 186, 246, gap=(82, 110), posts=[6, 44, 80, 112, 150, 186]))
    o.append(path('M86 244H106', stroke='#b29c6e', sw=4))
    o.append(pennant(176, 62, 100, 12))
    return W, 256, ''.join(o)


def granary():
    W, yb = 128, 184
    o = [shadow(14, 114, yb + 1, W, wedge_h=50)]
    for x in (24, 44, 84, 104):
        o.append(rect(x - 3, 168, 6, 15, STONE_DARK['base'], OL, 1) + ellipse(x, 168, 7, 2.8, STONE['light'], stroke=OL, sw=1))
    o.append(rect(14, 157, 100, 9, TIMBER['dark'], OL, 1.6))
    o.append(plank_wall(20, 112, 88, 46, vertical=True, step=7))
    o.append(eave_shadow(20, 112, 88))
    o.append(window(30, 126, 6, 7, lit=False, shutters=False))
    o.append(door(64, 157, 16, 28, frame=TIMBER, arch=False))
    o.append(path('M54 166H74V172H54ZM52 172H76V178H52ZM50 178H78V183.5H50Z', TIMBER['base'], OL, 1))
    o.append(roof(8, 120, 116, 28, 100, 72, THATCH))
    o.append(pennant(64, 54, 72, 13))
    o.append(sack(88, 184, 10, 11) + sack(99, 184, 8, 9, '#c4b48d') + barrel(6, 184, 8, 10))
    return W, 192, ''.join(o)


def campfire():
    W, yb = 64, 122
    o = [ellipse(34, 116, 24, 7, OL, op=0.24)]
    o.append(ellipse(32, 114, 19, 6, '#4b3d30'))
    stones = [(14, 113), (19, 119), (28, 121), (38, 121), (46, 118), (50, 112), (21, 108), (44, 108)]
    o.append(''.join(ellipse(x, y, 4.2, 3, STONE['base'], stroke=OL, sw=0.9) + ellipse(x - 1, y - 0.8, 2, 1.2, STONE['light']) for x, y in stones))
    o.append(path('M22 116L42 108M22 108L42 116', stroke=OL, sw=4.6))
    o.append(path('M22 116L42 108M22 108L42 116', stroke=TIMBER['base'], sw=2.8))
    o.append(path('M32 82q11 10 9 22q-2 8-9 8q-8 0-9-8q-1-9 6-13q-1 6 2 8q3-9 1-17Z', FIRE, OL, 1.2))
    o.append(path('M32 96q4 4 3.4 8.4q-1 3-3.4 3q-3 0-3.4-3q0-4.4 3.4-8.4Z', FIRE_L))
    o.append(path('M20 112L32 78L44 112', stroke=OL, sw=2.4) + path('M20 112L32 78L44 112', stroke=TIMBER['dark'], sw=1.2))
    o.append(path('M27 86h10l-1.4 6.6h-7.2Z', '#3d3a36', OL, 0.8))
    o.append(rect(2, 118, 13, 4.6, TIMBER['base'], OL, 0.9, rx=2.3) + circle(14, 120.3, 2.1, '#c9a274', OL, 0.6))
    return W, 128, ''.join(o)


def woodcutter():
    W, yb = 64, 122
    o = [shadow(12, 52, yb + 1, W, wedge_h=20)]
    o.append(log_wall(14, 93, 36, 29))
    o.append(eave_shadow(14, 93, 36, 3))
    o.append(door(32, 122, 10, 16, frame=TIMBER, arch=False))
    o.append(roof(7, 57, 95, 32, 32, 68, SHINGLE, sw=1.8, step=5))
    o.append(woodpile(1, 122, 13, 15))
    o.append(rect(52, 114, 10, 8, TIMBER['base'], OL, 0.9) + ellipse(57, 114, 5, 1.6, '#c9a274', stroke=OL, sw=0.6))
    o.append(path('M56 114L59 101', stroke=OL, sw=2.8) + path('M56 114L59 101', stroke=TIMBER['light'], sw=1.2))
    o.append(path('M56.6 103l5.4-3.4l0.8 5l-4.6 1Z', '#a39e94', OL, 0.8))
    o.append(circle(44, 121, 1, '#c9a274') + circle(48, 120, 0.8, '#c9a274'))
    return W, 128, ''.join(o)


def hunter_lodge():
    W, yb = 64, 122
    o = [shadow(12, 52, yb + 1, W, wedge_h=20)]
    o.append(log_wall(14, 95, 36, 27))
    o.append(eave_shadow(14, 95, 36, 3))
    o.append(door(32, 122, 10, 15, frame=TIMBER, arch=False))
    o.append(roof(7, 57, 97, 32, 32, 70, MOSS, sw=1.8, step=5))
    ant = 'M31 86q-6-4-8-12M25 80l-5-1M33 86q6-4 8-12M39 80l5-1'
    o.append(path(ant, stroke=OL, sw=3.4) + path(ant, stroke='#e6d8b6', sw=1.6))
    # hide frame on the right, drying rack on the left
    o.append(path('M54 122V100M62 122V100M53 102H63', stroke=OL, sw=2.6) + path('M54 122V100M62 122V100M53 102H63', stroke=TIMBER['base'], sw=1.1))
    o.append(path('M55 104q3-1.4 6 0l-0.6 12q-2.4 1.4-4.8 0Z', '#a8774e', OL, 0.9))
    o.append(path('M3 122V104M12 122V104M2 106H13', stroke=OL, sw=2.4) + path('M3 122V104M12 122V104M2 106H13', stroke=TIMBER['base'], sw=1))
    o.append(path('M5 107q1 6 0 9q2 1 3 0q-1-4 0-9Z', '#8e3f2c', OL, 0.6) + path('M9 107q1 5 0 7q1.6 1 2.6 0q-1-3 0-7Z', '#8e3f2c', OL, 0.6))
    return W, 128, ''.join(o)


def orchard():
    W, yb = 192, 246
    o = [rect(6, 80, 180, 166, '#86965a', OL, 1.8, rx=6)]
    o.append(path('M20 100l1.6-4l1.6 4M150 214l1.6-4l1.6 4M60 232l1.6-4l1.6 4M130 150l1.6-4l1.6 4M174 110l1.6-4l1.6 4', stroke='#5f6d3a', sw=1.2))
    o.append(path('M96 246V194', stroke='#a08a5e', sw=14))
    o.append(path('M96 246V194', stroke='#8c774f', sw=1, op=0.6))
    for base, xs in ((126, (34, 96, 158)), (166, (34, 96, 158)), (214, (34, 158))):
        for x in xs:
            o.append(apple_tree(x, base, 17))
    o.append(path('M150 196L160 150M158 198L168 152M152 188L161 190M154 178L163 180M156 168L165 170M158 158L167 160', stroke=OL, sw=2) +
             path('M150 196L160 150M158 198L168 152', stroke=TIMBER['light'], sw=0.9))
    o.append(path('M110 240l2-9h14l2 9Z', TIMBER['base'], OL, 1) + ''.join(circle(x, 229.5, 2.4, '#a8402e', OL, 0.6) for x in (115, 120, 125)))
    o.append(path('M7 244V84M185 244V84', stroke=OL, sw=2.6) + path('M7 244V84M185 244V84', stroke=TIMBER['light'], sw=1.1))
    o.append(fence(6, 186, 246, gap=(82, 110), posts=[6, 44, 80, 112, 150, 186]))
    return W, 256, ''.join(o)


def wheat_farm():
    W, yb = 192, 246
    o = [rect(6, 88, 180, 158, '#c29c4f', OL, 1.8, rx=5)]
    rows = []
    for i, y in enumerate(range(96, 244, 8)):
        rows.append(f'M10 {y}H182')
    o.append(path(''.join(rows), stroke='#a07e3a', sw=2.6))
    o.append(path(''.join(f'M10 {y - 2.6}H182' for y in range(96, 244, 16)), stroke='#d8b765', sw=1.2))
    ticks = ''.join(f'M{x} {y}l1-3.4' for y in range(100, 244, 8) for x in range(14 + (y % 16), 180, 13))
    o.append(path(ticks, stroke='#7f6230', sw=0.8, op=0.7))
    # harvested strip with stooks at the front left
    o.append(rect(10, 214, 60, 30, '#b39a62'))
    o.append(path('M10 222H70M10 230H70M10 238H70', stroke='#9a8452', sw=1, op=0.8))
    for x in (20, 40, 60):
        o.append(path(f'M{x - 7} 236L{x} 216L{x + 7} 236Z', '#d0ad5c', OL, 1.1) + path(f'M{x} 216L{x + 7} 236H{x}Z', '#a8843c') + path(f'M{x - 5} 229H{x + 5}', stroke=TIMBER['dark'], sw=1.2))
    o.append(path('M96 246V206', stroke='#a08a5e', sw=12))
    # small barn at the back right
    o.append(shadow(118, 178, 112, W, wedge_h=18, ry=3))
    o.append(half_timber(120, 84, 56, 28))
    o.append(eave_shadow(120, 84, 56, 3))
    o.append(door(148, 112, 10, 15, arch=False))
    o.append(roof(114, 182, 88, 128, 168, 60, THATCH))
    o.append(fence(6, 186, 246, gap=(82, 110), posts=[6, 44, 80, 112, 150, 186]))
    return W, 256, ''.join(o)


def tapered_stone(xl0, xr0, yb, xl1, xr1, yt, m=STONE):
    H = yb - yt
    out = [path(poly([(xl0, yb), (xl1, yt), (xr1, yt), (xr0, yb)]), m['base'])]
    out.append(path(poly([(xl0, yb), (xl1, yt), (xl1 + 4, yt), (xl0 + 5, yb)]), m['light']))
    out.append(path(poly([(xr0 - 9, yb), (xr1 - 7, yt), (xr1, yt), (xr0, yb)]), m['dark'], op=0.85))
    lines = []
    row = 0
    for y in range(int(yt) + 7, int(yb) - 1, 7):
        t = (yb - y) / H
        a = xl0 + (xl1 - xl0) * t
        b = xr0 + (xr1 - xr0) * t
        lines.append(f'M{f(a + 1)} {y}H{f(b - 1)}')
        x = a + 6 + (row % 2) * 5
        while x < b - 3:
            lines.append(f'M{f(x)} {y - 6.4}V{y - 0.6}')
            x += 11
        row += 1
    out.append(path(''.join(lines), stroke=m['mortar'], sw=0.8, op=0.75))
    out.append(path(poly([(xl0, yb), (xl1, yt), (xr1, yt), (xr0, yb)]), 'none', OL, 1.8))
    return ''.join(out)


def mill():
    W, yb = 128, 184
    o = [shadow(36, 92, yb + 1, W, wedge_h=60)]
    o.append(tapered_stone(36, 92, 184, 46, 82, 86))
    o.append(window(59, 118, 7, 8, shutters=False))
    o.append(door(64, 184, 14, 20))
    o.append(roof(40, 88, 90, 64, 64, 58, SHINGLE, sw=1.8))
    sails = []
    for a in (20, 110, 200, 290):
        sails.append(f'<g transform="rotate({a} 64 70)">' + rect(62, 12, 4, 58, TIMBER['dark'], OL, 1)
                     + rect(66, 15, 14, 46, '#d9cdb0', OL, 1)
                     + path('M66 26.5h14M66 38h14M66 49.5h14M73 15v46', stroke=TIMBER['base'], sw=0.9) + '</g>')
    o.append(''.join(sails))
    o.append(circle(64, 70, 5, TIMBER['dark'], OL, 1.2) + circle(64, 70, 1.6, IRON))
    o.append(sack(94, 184, 10, 11) + sack(105, 184, 8, 9, '#c4b48d'))
    o.append(cart(6, 186))
    return W, 192, ''.join(o)


def bakery():
    W, yb = 128, 184
    o = [shadow(28, 124, yb + 1, W, wedge_h=46)]
    o.append(rect(106, 100, 10, 50, TILE['dark'], OL, 1.4) + rect(104, 96, 14, 5, TILE['base'], OL, 1.2))
    o.append(path('M108 104h6M108 112h6M108 120h6M108 128h6M108 136h6', stroke='#5e2f20', sw=0.8))
    o.append(smoke(111, 88))
    o.append(half_timber(30, 118, 68, 66))
    o.append(eave_shadow(30, 118, 68))
    o.append(window(38, 146, 7, 8) + window(82, 146, 7, 8))
    o.append(door(64, 184, 13, 21))
    o.append(roof(24, 104, 120, 42, 86, 80, TILE))
    o.append(path('M98 184V165Q98 144 111 144Q124 144 124 165V184Z', STONE['base'], OL, 1.6))
    o.append(path('M100.5 182V165Q100.5 147 110 146Q104 152 104 165V182Z', STONE['light']))
    o.append(path('M105 184V176a6 6 0 0 1 12 0V184Z', FIRE, OL, 1) + path('M108 184V178a3 3 0 0 1 6 0V184Z', FIRE_L))
    o.append(path('M30 132H17', stroke=OL, sw=1.8) + circle(17, 140, 6, TIMBER['light'], OL, 1.1) + path('M12.6 142q0-5 4.4-5q4.4 0 4.4 5Z', '#b97a3c', OL, 0.8))
    o.append(woodpile(4, 184, 18, 9))
    return W, 192, ''.join(o)


def quarry():
    W, yb = 128, 184
    o = [ellipse(66, 186, 62, 5, OL, op=0.24)]
    o.append(rect(4, 104, 120, 80, '#7f7a6e', OL, 1.8, rx=6))
    o.append(path('M14 172h18M86 150h22M58 156h10', stroke='#6c675d', sw=1.8))
    face = [(4, 136), (8, 92), (28, 76), (52, 84), (80, 68), (106, 78), (124, 98), (124, 136)]
    o.append(path(poly(face), '#9a958a'))
    o.append(path(poly([(9, 93), (28, 77.5), (27, 98), (11, 106)]), '#b4afa3'))
    o.append(path(poly([(53, 85), (80, 69.5), (75, 92), (57, 98)]), '#b4afa3'))
    o.append(path(poly([(106, 79), (123, 98.5), (123, 135), (108, 135), (103, 98)]), '#77736a'))
    o.append(path('M8 112H58M60 104H120M12 124H118', stroke='#6c675d', sw=1.4))
    o.append(path('M30 100v12M78 96v8M96 112v12M44 112v12', stroke='#6c675d', sw=1))
    o.append(''.join(ellipse(x, y, rx, ry, '#8a9456', op=0.9) for x, y, rx, ry in ((22, 88, 4, 1.8), (66, 80, 5, 2), (98, 84, 3.4, 1.6), (40, 118, 3, 1.4), (110, 118, 3, 1.4))))
    o.append(path(poly(face), 'none', OL, 2))
    o.append(rect(12, 150, 20, 13, STONE['light'], OL, 1.2) + rect(16, 138, 18, 12, STONE['base'], OL, 1.2) + rect(30, 156, 15, 11, STONE['dark'], OL, 1.2))
    o.append(path('M94 168L106 46L118 168', stroke=OL, sw=3.6) + path('M94 168L106 46L118 168', stroke=TIMBER['base'], sw=1.8))
    o.append(path('M106 48L70 66', stroke=OL, sw=3.6) + path('M106 48L70 66', stroke=TIMBER['base'], sw=1.8))
    o.append(path('M72 66V118', stroke=OL, sw=1) + rect(66, 118, 12, 9, STONE['light'], OL, 1.1))
    o.append(plank_wall(48, 160, 32, 24))
    o.append(eave_shadow(48, 160, 32, 3))
    o.append(door(64, 184, 10, 14, frame=TIMBER, arch=False))
    o.append(roof(43, 85, 162, 64, 64, 142, SHINGLE, sw=1.8, step=5))
    o.append(cart(88, 190, 'stone'))
    return W, 192, ''.join(o)


def hovel():
    W, yb = 64, 122
    o = [shadow(12, 52, yb + 1, W, wedge_h=18)]
    o.append(rect(14, 96, 36, 26, PLASTER['base'], OL, 1.6))
    o.append(rect(14, 96, 2.5, 26, PLASTER['light']) + rect(44, 96, 6, 26, PLASTER['dark'], op=0.8))
    o.append(path('M18 104h5M36 110h6M20 116h4M40 101h3', stroke=PLASTER['line'], sw=1))
    o.append(rect(14, 117, 36, 5, STONE_DARK['base'], OL, 1))
    o.append(rect(14, 96, 36, 26, 'none', OL, 1.6))
    o.append(eave_shadow(14, 96, 36, 3))
    o.append(window(18, 103, 5, 6, shutters=False))
    o.append(door(33, 122, 9, 14, frame=TIMBER, arch=False))
    o.append(roof(7, 57, 99, 25, 39, 74, THATCH, sw=1.8, step=5))
    o.append(rect(40, 70, 7, 17, STONE['base'], OL, 1.1) + rect(39, 68, 9, 3, STONE['light'], OL, 0.9))
    o.append(smoke(44, 60))
    o.append(woodpile(50, 122, 12, 8))
    return W, 128, ''.join(o)


def barracks():
    W, yb = 128, 184
    o = [shadow(10, 124, yb + 1, W, wedge_h=80)]
    o.append(stone_wall(92, 82, 30, 102, course=7, block=10))
    o.append(merlons([91, 99.5, 108, 116], 73, 7, 9))
    o.append(slit(105.4, 98) + slit(105.4, 130))
    o.append(banner(102, 112, 9, 15))
    o.append(stone_wall(10, 132, 84, 52))
    o.append(eave_shadow(10, 132, 84))
    o.append(roof(4, 100, 134, 20, 84, 104, SHINGLE))
    o.append(door(64, 184, 14, 22))
    o.append(window(40, 146, 6, 7))
    for x in (24, 84):
        o.append(circle(x, 151, 5.4, LORD, OL, 1) + circle(x, 151, 1.6, GOLD) + path(f'M{x} 146V156', stroke=GOLD, sw=0.9, op=0.7))
    # weapon rack in front
    o.append(path('M14 184V162M38 184V162M13 166H39M13 176H39', stroke=OL, sw=2.6) + path('M14 184V162M38 184V162M13 166H39M13 176H39', stroke=TIMBER['base'], sw=1.2))
    for x in (19, 26, 33):
        o.append(path(f'M{x} 184L{x + 2} 150', stroke=OL, sw=2) + path(f'M{x} 184L{x + 2} 150', stroke=TIMBER['light'], sw=0.9)
                 + path(f'M{x + 2} 145l1.8 5.4h-3.6Z', '#b5b1a8', OL, 0.7))
    return W, 192, ''.join(o)


ALL = [keep, stockpile, granary, campfire, woodcutter, quarry, hunter_lodge, orchard, wheat_farm, mill, bakery, hovel, barracks]

if __name__ == '__main__':
    for fn in ALL:
        w, h, body = fn()
        write(fn.__name__, w, h, body)
    print('buildings ok')
