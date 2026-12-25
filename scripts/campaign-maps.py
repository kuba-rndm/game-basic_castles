#!/usr/bin/env python3
"""Generates the two campaign field-battle maps (mill, duke) as rectangular ASCII rows.

Run: python3 scripts/campaign-maps.py  -> prints TypeScript arrays to paste into src/config/battles.ts.
Legend as in battles.ts: . grass  , rough  T trees  = road  ~ water  h hill  H house  F flag  % ford.
Marshes (m) were added by hand in battles.ts on 25. 12. 2026.
"""
import random


def blank(w, h, fill='.'):
    return [[fill] * w for _ in range(h)]


def speckle(g, rnd, ch=',', share=0.08):
    for row in g:
        for x, c in enumerate(row):
            if c == '.' and rnd.random() < share:
                row[x] = ch


def blob(g, cx, cy, rx, ry, ch):
    for y in range(len(g)):
        for x in range(len(g[0])):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                g[y][x] = ch


def rect(g, x0, y0, x1, y1, ch):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g[y][x] = ch


def put(g, x, y, ch):
    g[y][x] = ch


def mill():
    """Lipový mlýn: a millstream from north to south, the mill and its village on the west bank, two crossings.
    The duke comes from the east over the bridge, then from the north along the stream, then from the south-east."""
    W, H = 46, 28
    rnd = random.Random(7)
    g = blank(W, H)
    speckle(g, rnd)
    # Woods: east (cover for the enemy approach), north-west, south.
    blob(g, 33, 5, 4, 3, 'T')
    blob(g, 36, 22, 4, 3, 'T')
    blob(g, 5, 4, 3, 2, 'T')
    blob(g, 10, 24, 4, 2, 'T')
    # Low hill west of the village: the player's camp.
    blob(g, 6, 14, 4, 5, 'h')
    # Millstream: two tiles wide, bends a little; mill pond above the mill.
    for y in range(H):
        x = 21 + (1 if 9 <= y <= 18 else 0) + (1 if y >= 22 else 0)
        g[y][x] = '~'
        g[y][x + 1] = '~'
    blob(g, 22, 9, 2, 2, '~')
    # Roads: east-west through the village over the bridge; a lane up the west bank to a northern ford.
    for x in range(W):
        if g[14][x] != 'h':
            g[14][x] = '='
    for y in range(3, 14):
        g[y][17] = '='
    for x in range(17, 26):
        g[3][x] = '%' if g[3][x] == '~' else '='  # ford over the stream in the north (the road crosses the water)
    # Mill on the bank, flag in the mill yard; village houses along the road.
    put(g, 20, 12, 'H')
    put(g, 20, 13, 'H')
    put(g, 18, 13, 'F')
    for x, y in [(13, 12), (15, 12), (13, 16), (15, 16), (11, 16), (18, 16), (11, 12)]:
        put(g, x, y, 'H')
    return [''.join(r) for r in g]


def duke():
    """Vévodův tábor: the duke's winter camp on a rise in the east behind a ditch, a frozen brook to cross."""
    W, H = 50, 28
    rnd = random.Random(11)
    g = blank(W, H)
    speckle(g, rnd, share=0.06)
    blob(g, 15, 4, 5, 3, 'T')
    blob(g, 14, 23, 5, 3, 'T')
    blob(g, 30, 13, 2, 2, 'T')  # a copse in the middle of the field
    # Brook across the field (north to south) with two fords and a bridge.
    for y in range(H):
        x = 23 + (y // 9)
        g[y][x] = '~'
    for y in (6, 21):
        x = 23 + (y // 9)
        g[y][x] = '%'  # fords
    # The rise with the camp.
    blob(g, 41, 14, 7, 9, 'h')
    # Ditch (rough) ringing the camp with two gaps (east-west road and a northern track).
    for y in range(H):
        for x in range(W):
            d = ((x - 41) / 9.0) ** 2 + ((y - 14) / 11.0) ** 2
            if 0.82 <= d <= 1.0 and g[y][x] in '.h,':
                g[y][x] = ','
    # Road from the west to the camp; a track north.
    for x in range(0, 41):
        if g[14][x] == '~':
            g[14][x] = '='  # bridge
        elif g[14][x] != 'T':
            g[14][x] = '='
    # Tents and the duke's hall.
    for x, y in [(39, 10), (43, 10), (45, 13), (45, 16), (39, 18), (43, 18), (37, 12), (37, 16)]:
        put(g, x, y, 'H')
    put(g, 41, 14, 'F')
    return [''.join(r) for r in g]


def emit(name, rows):
    assert all(len(r) == len(rows[0]) for r in rows), name
    assert sum(r.count('F') for r in rows) == 1, name
    print(f'// {name}: {len(rows[0])} x {len(rows)}')
    print('    map: [')
    for r in rows:
        print(f"      '{r}',")
    print('    ],')


if __name__ == '__main__':
    emit('mill', mill())
    emit('duke', duke())
