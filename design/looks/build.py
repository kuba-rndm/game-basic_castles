"""Builds public/looks/<look>/ (atlas.webp, tex-*.webp) and src/view/tactics/atlas/<look>.json from the painted sheets in design/looks/src.
Run: python3 design/looks/build.py [look ...]"""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = HERE + '/src/', HERE + '/../../public/looks/'
R = {'sen': 2, 'robot': 2, 'papir': 3}  # atlas pixels per map pixel
KINDS = [['infantry', 'spearmen', 'swords', 'archers', 'crossbows'], ['gunners', 'militia', 'ladders', 'crew', 'knights']]
THINGS = [['tree0', 'tree1', 'tree2', 'tree3', 'bush'], ['catapult0', 'catapult1', 'cannon0', 'ram0', 'tower0'],
          ['ballista0', 'cauldron0', 'rubble', 'barrel', 'cart'], ['house0', 'house1', 'barn', 'decor0', 'decor1']]
# a second sheet of things for two of the looks; a name that is already above replaces it
MORE = {'sen': [['cherry', 'willow', 'snow0', 'snow1', 'snowbush'], ['tento', 'tentf', 'well', 'lamp', 'fire'],
                ['bloom0', 'bloom1', 'bloom2', 'reeds', 'lily'], ['boulder', 'crag', 'rocks', 'ivy', 'cart1']],
        'robot': [['tento', 'tentf', 'well', 'lamp', 'fire'], ['tree0', 'tree1', 'tree2', 'tree3', 'bush'],
                  ['bloom0', 'bloom1', 'reeds', 'gears', 'mast'], ['boulder', 'crag', 'house0', 'house1', 'barn']]}
HD = {'sen': dict(cherry=66, willow=60, snow0=62, snow1=56, snowbush=20, tento=46, tentf=46, well=34, lamp=30, fire=16, bloom0=15, bloom1=15, bloom2=16,
                  reeds=20, lily=11, boulder=16, crag=44, rocks=17, ivy=16, cart1=22),
      'robot': dict(tento=46, tentf=46, well=34, lamp=36, fire=20, tree0=48, tree1=56, tree2=48, tree3=48, bush=20, bloom0=18, bloom1=18, reeds=22,
                    gears=16, mast=52, boulder=15, crag=40, house0=50, house1=50, barn=54)}
# heights in map pixels
H = dict(tree0=58, tree1=54, tree2=52, tree3=60, bush=20, catapult0=46, catapult1=46, cannon0=17, ram0=26, tower0=62, ballista0=22,
         cauldron0=23, rubble=15, barrel=13, cart=19, house0=52, house1=52, barn=44, decor0=13, decor1=13)
if len(sys.argv) > 1: looks = sys.argv[1:]
else: looks = list(R)


def load(look, part):
    im = np.array(Image.open(f'{SRC}{look}-{part}.webp').convert('RGBA')).astype(np.float32)
    if look == 'papir' and part == 's':  # painted on green: key it out and take the green spill away
        r, g, b = im[..., 0], im[..., 1], im[..., 2]
        ex = np.clip(g - np.maximum(r, b), 0, 255)
        im[..., 3] = np.clip(255 - ex * 2.2, 0, 255)
        im[..., 1] = np.minimum(g, np.maximum(r, b))
    if look == 'robot' and part == 's':  # the white insides were lost with the ground: fill what the outside cannot reach
        solid = nd.binary_closing(im[..., 3] > 90, iterations=3)
        solid = np.pad(solid, 1)
        inside = nd.binary_fill_holes(solid)[1:-1, 1:-1]
        a = im[..., 3:4] / 255
        im[..., :3] = im[..., :3] * a + 255 * (1 - a)
        im[..., 3] = np.where(inside, 255, im[..., 3])
    return im


def cells(im, cols, rows, speck=60):
    """One picture per cell. Whole shapes go to the cell of their centre, so a long spear is not cut."""
    h, w = im.shape[:2]
    lab, n = nd.label(nd.binary_dilation(im[..., 3] > 60, iterations=2))
    sl = nd.find_objects(lab)
    own = np.full((n + 1,), -1)
    split = np.zeros(n + 1, bool)
    for i, s in enumerate(sl, 1):
        if (lab[s] == i).sum() < speck: continue
        y, x = (s[0].start + s[0].stop) / 2, (s[1].start + s[1].stop) / 2
        if s[1].stop - s[1].start > 1.5 * w / cols or s[0].stop - s[0].start > 1.5 * h / rows: split[i] = True
        own[i] = int(y // (h / rows)) * cols + int(x // (w / cols))
    yy, xx = np.mgrid[0:h, 0:w]
    grid = (yy // (h / rows)).astype(int) * cols + (xx // (w / cols)).astype(int)
    m = np.where(split[lab], grid, own[lab])
    out = []
    for c in range(cols * rows):
        k = m == c
        ys, xs = np.where(k & (im[..., 3] > 60))
        if not len(ys): out.append(None); continue
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        t = im[box].copy()
        t[..., 3] *= k[box]
        out.append(t)
    return out


def scaled(t, k):
    pre = t.copy(); pre[..., :3] *= t[..., 3:4] / 255
    im = [Image.fromarray(pre[..., c]).resize((max(1, round(t.shape[1] * k)), max(1, round(t.shape[0] * k))), Image.BOX if k < .5 else Image.LANCZOS) for c in range(4)]
    a = np.stack([np.array(c) for c in im], -1)
    al = np.clip(a[..., 3:4], 0, 255)
    a[..., :3] = np.clip(a[..., :3] / np.maximum(al, 1) * 255, 0, 255)
    a[..., 3:4] = al
    return a


lum = lambda a: a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
INK, PAPER, BLUE, CORAL = [(18, 17, 20), (240, 234, 221), (43, 84, 255), (255, 92, 92)]
SPOT = np.array([INK, (255, 255, 255), BLUE, CORAL, (255, 205, 28), (88, 204, 134), (196, 118, 60)], float)


def pal_of(tiles, n):
    px = np.concatenate([t[t[..., 3] > 140][:, :3] for t in tiles])
    px = px[:: max(1, len(px) // 60000)]
    im = Image.fromarray(px.astype(np.uint8)[None])
    return im.quantize(n, Image.MEDIANCUT)


def outline(a, col):
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)))
    s = p[..., 3] > 0
    ring = nd.binary_dilation(s) & ~s
    p[ring] = (*col, 255)
    return p


def finish(look, t, k, thing, foe, pal):
    a = scaled(t, k)
    if look == 'papir':
        if foe:  # coral paper cut
            l = np.clip((lum(a) - 60) / 195, 0, 1)[..., None]
            lo, mid, hi = [np.array(c, float) for c in ((96, 22, 40), (232, 84, 72), (255, 176, 150))]
            a[..., :3] = np.where(l < .6, lo + (mid - lo) * l / .6, mid + (hi - mid) * (l - .6) / .4)
        if not thing:  # darker towards the feet, so a dense crowd still reads as single men
            sh = np.clip(np.linspace(-.35, 1, a.shape[0]), 0, 1)[:, None, None] * .62
            a[..., :3] = a[..., :3] * (1 - sh) + np.array((96, 14, 34) if foe else (52, 88, 138)) * sh
        return np.pad(a, ((1, 1), (1, 1), (0, 0)))
    a[..., 3] = np.where(a[..., 3] > 120, 255, 0)
    if look == 'sen' and thing == 'bright':  # flowers are tiny: more light, more colour and a palette of their own
        g = lum(a)[..., None]
        a[..., :3] = np.clip((g + (a[..., :3] - g) * 1.7) * 1.3 + 22, 0, 255)
        pal = pal_of([a], 20)
        a[..., :3] = np.array(Image.fromarray(a[..., :3].astype(np.uint8)).quantize(palette=pal, dither=0).convert('RGB'))
        return outline(a, (62, 74, 122))
    if look == 'sen':
        rgb = np.array(Image.fromarray(a[..., :3].astype(np.uint8)).quantize(palette=pal, dither=0).convert('RGB')).astype(np.float32)
        if foe:
            r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
            blue = (b > r + 22) & (b > g + 4)
            l = lum(rgb)[..., None] / 255
            red = np.where(l < .5, np.array([70, 16, 52]) + (np.array([214, 52, 74]) - np.array([70, 16, 52])) * l * 2, np.array([214, 52, 74]) + (np.array([255, 178, 160]) - np.array([214, 52, 74])) * (l * 2 - 1))
            rgb = np.where(blue[..., None], red, rgb)
        a[..., :3] = rgb
        return outline(a, (46, 34, 84))
    # robot: ink, paper and a few flat spot colours
    if thing == 'spot':
        L, grey = lum(a), a[..., :3].max(-1) - a[..., :3].min(-1) < 34
        d = ((a[..., None, :3] - SPOT) ** 2).sum(-1)
        a[..., :3] = SPOT[d.argmin(-1)]
        th = BAYER[np.arange(a.shape[0])[:, None] % 4, np.arange(a.shape[1])[None] % 4] * 150 + 60
        a[..., :3] = np.where(grey[..., None], np.where((L > th)[..., None], 255, INK), a[..., :3])
        return outline(a, INK)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    blue = (b > r + 60) & (b > 110)
    th = BAYER[np.arange(a.shape[0])[:, None] % 4, np.arange(a.shape[1])[None] % 4] * 150 + (10 if thing == 'snow' else 55 if thing is True else 95) if thing else 128
    white = lum(a) > th
    fill = (CORAL if foe else (176, 196, 255)) if thing == 'team' else (255, 255, 255) if thing == 'snow' else PAPER if thing else CORAL if foe else (255, 255, 255)
    a[..., :3] = np.where(white[..., None], fill, INK)
    a[..., :3] = np.where(blue[..., None], INK if foe else BLUE, a[..., :3])
    if foe and not thing:  # white faces and shields on red robots
        h = a.shape[0]
        face = np.zeros(a.shape[:2], bool); face[int(h * .16):int(h * .42)] = True
        core = nd.distance_transform_edt(np.pad(a[..., 3] > 0, 1))[1:-1, 1:-1] > 4
        a[..., :3] = np.where((white & face & core)[..., None], (255, 226, 214), a[..., :3])
    a = outline(a, INK)
    return outline(a, PAPER) if not thing else a  # a light rim keeps the men apart in a crowd


def anchor(a):
    s = a[..., 3] > 90
    ys, xs = np.where(s)
    low = ys > ys.max() - (ys.max() - ys.min()) * .45
    return int(np.median(xs[low])), int(ys.max())


def trim(a):
    ys, xs = np.where(a[..., 3] > 8)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


for look in looks:
    k0, out = R[look], {}
    men, sheets = {}, [cells(load(look, p), 5, 5) for p in 'ab']
    things = cells(load(look, 's'), 5, 4)
    pal = pal_of([t for s in sheets for t in s if t is not None], 40) if look == 'sen' else None
    pal2 = pal_of([t for t in things if t is not None], 56) if look == 'sen' else None
    for si, sh in enumerate(sheets):
        base = np.median([sh[r * 5].shape[0] for r in range(5 if si == 0 else 4)])
        for r, kind in enumerate(KINDS[si]):
            k = 22 * k0 / base if kind != 'knights' else 33 * k0 / sh[r * 5].shape[0]
            for c in range(5):
                for foe in (0, 1):
                    if sh[r * 5 + c] is None: print('missing', look, kind, c); continue
                    out[f'{kind}{c}{"f" if foe else "o"}'] = trim(finish(look, sh[r * 5 + c], k, False, foe, pal))
    for r, row in enumerate(THINGS):
        for c, name in enumerate(row):
            t = things[r * 5 + c]
            if t is None: print('missing', look, name); continue
            if name == 'catapult1': k = H['catapult0'] * k0 / things[5].shape[0]
            else: k = H[name] * k0 / t.shape[0]
            for foe in ((0, 1) if r == 1 or name in ('ballista0', 'cauldron0') else (0,)):
                foe_c = foe and look != 'sen'
                out[name + ('f' if foe else 'o' if r == 1 or name in ('ballista0', 'cauldron0') else '')] = trim(finish(look, t, k, 'dark' if name[:4] in ('tree', 'bush') else 'team' if r == 1 or name in ('ballista0', 'cauldron0') else True, foe if look == 'sen' else foe_c, pal2))
    if look in MORE:
        if look == 'robot':  # the black and white trees stay for the winter
            for row, names in enumerate(THINGS):
                for c, name in enumerate(names):
                    if name[:4] in ('tree', 'bush'):
                        t = things[row * 5 + c]
                        out[name.replace('tree', 'snow') if name != 'bush' else 'snowbush'] = trim(finish(look, t, H[name] * k0 / t.shape[0], 'snow', 0, None))
        extra = cells(load(look, 'd'), 5, 4, 700)
        pal3 = pal_of([t for t in extra if t is not None], 72) if look == 'sen' else None
        for r, row in enumerate(MORE[look]):
            for c, name in enumerate(row):
                t = extra[r * 5 + c]
                if look == 'robot' and name == 'bloom1':  # white tulips: coral belongs to the enemy
                    t = t.copy(); red = (t[..., 0] > 200) & (t[..., 1] < 140); t[red, :3] = 255
                out[name] = trim(finish(look, t, HD[look][name] * k0 / t.shape[0], 'spot' if look == 'robot' else 'bright' if name[:5] in ('bloom', 'ivy', 'lily', 'reeds') else True, 0, pal3))
        things[15], things[16] = (extra[17], extra[18]) if look == 'robot' else things[15:17]
    for i in (0, 1):
        t = things[15 + i]
        out[f'hut{i}'] = trim(finish(look, t, 34 * k0 / t.shape[0], 'spot' if look == 'robot' else True, 0, pal2))
    # shelf packing
    W, x, y, sh_h, meta = 1024, 1, 1, 0, {}
    for n, a in sorted(out.items(), key=lambda e: -e[1].shape[0]):
        h, w = a.shape[:2]
        if x + w + 1 > W: x, y, sh_h = 1, y + sh_h + 1, 0
        meta[n] = [x, y, w, h, *anchor(a)]
        x += w + 1; sh_h = max(sh_h, h)
    atlas = np.zeros((y + sh_h + 1, W, 4), np.uint8)
    for n, a in out.items():
        X, Y, w, h = meta[n][:4]
        atlas[Y:Y + h, X:X + w] = a.astype(np.uint8)
    os.makedirs(OUT + look, exist_ok=True)
    im = Image.fromarray(atlas)
    if look == 'papir': im.save(f'{OUT}{look}/atlas.webp', quality=90, method=6)
    else: im.save(f'{OUT}{look}/atlas.webp', lossless=True, method=6)
    json.dump({'r': k0, 's': meta}, open(f'{HERE}/../../src/view/tactics/atlas/{look}.json', 'w'), separators=(',', ':'))
    # ground and wall textures: six swatches, 3 x 2
    if look != 'robot':
        t = Image.open(f'{SRC}{look}-t.webp').convert('RGB')
        if look == 'sen': size = dict(grass=192, yard=192, earth=192, face=96, top=96, water=160)
        else: size = dict(grass=420, yard=330, earth=420, face=150, top=180, water=360)
        for i, (n, px) in enumerate(size.items()):
            q = t.crop((i % 3 * 512 + 4, i // 3 * 512 + 4, i % 3 * 512 + 508, i // 3 * 512 + 508)).resize((px, px), Image.BOX)
            q = np.array(q).astype(np.float32)
            if n in ('face', 'top', 'yard'): q = np.concatenate([q, q[:, ::-1]], 1)  # mirrored, so it tiles across
            else:  # soft edges: cross-fade with itself moved by half
                for ax in (0, 1):
                    half = np.roll(q, px // 2, ax)
                    d = np.abs(np.linspace(-1, 1, px)); m = np.clip((d - .7) / .25, 0, 1)
                    m = m[:, None, None] if ax == 0 else m[None, :, None]
                    q = q * (1 - m) + half * m
            q = Image.fromarray(q.astype(np.uint8))
            if look == 'sen': q = q.quantize(24, Image.MEDIANCUT, dither=0).convert('RGB')
            q.save(f'{OUT}{look}/tex-{n}.webp', quality=88, method=6, lossless=look == 'sen')
    if look == 'sen':
        t = Image.open(f'{SRC}sen-u.webp').convert('RGB')
        for i, (n, px) in enumerate(dict(meadow=224, snow=224, rock=224, logs=96, planks=96, marsh=224).items()):
            top = 100 if n == 'logs' else 4
            q = np.array(t.crop((i % 3 * 512 + 4, i // 3 * 512 + top, i % 3 * 512 + 508, i // 3 * 512 + 508)).resize((px, px), Image.BOX)).astype(np.float32)
            if n in ('logs', 'planks'): q = np.concatenate([q, q[:, ::-1]], 1)
            else:
                for ax in (0, 1):
                    half = np.roll(q, px // 2, ax)
                    d = np.abs(np.linspace(-1, 1, px)); m = np.clip((d - .7) / .25, 0, 1)
                    m = m[:, None, None] if ax == 0 else m[None, :, None]
                    q = q * (1 - m) + half * m
            Image.fromarray(q.astype(np.uint8)).quantize(32, Image.MEDIANCUT, dither=0).convert('RGB').save(f'{OUT}{look}/tex-{n}.webp', method=6, lossless=True)
    print(look, atlas.shape, os.path.getsize(f'{OUT}{look}/atlas.webp') // 1024, 'kB')
