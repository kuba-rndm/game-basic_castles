"""Builds the three looks of the campaign versions (obed, rukopis, vitraz) from the painted sheets in design/looks/src:
public/looks/<look>/ (atlas.webp, tex-*.webp) and src/view/tactics/atlas/<look>.json. Run: python3 design/looks/build_verze.py [look ...]"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = HERE + '/src/', HERE + '/../../public/looks/'
R = 3  # atlas pixels per map pixel
FOOT = ['infantry', 'spearmen', 'swords', 'archers', 'crossbows']
# sheet -> (rows, [(kind, side) per row])
MEN = {
    'obed': {'a': [(k, 'o') for k in FOOT], 'f': [(k, 'f') for k in FOOT], 'b': [('militia', 'o'), ('knights', 'o'), ('militia', 'f'), ('knights', 'f')]},
    'rukopis': {'a': [(k, 'o') for k in FOOT], 'f': [(k, 'f') for k in FOOT], 'b': [('militia', 'o'), ('knights', 'o'), ('militia', 'f'), ('knights', 'f')]},
    'vitraz': {'a': [(k, 'of') for k in FOOT], 'b': [('militia', 'of'), ('knights', 'of')]},
}
THINGS = ['tree0', 'tree1', 'tree2', 'tree3', 'bush', 'house0', 'house1', 'barn', 'tento', 'tentf', 'barrel', 'cart', 'well', 'fire', 'lamp', 'bloom0', 'bloom1', 'reeds', 'boulder', 'crag']
H = dict(tree0=50, tree1=52, tree2=50, tree3=58, bush=22, house0=50, house1=52, barn=42, tento=48, tentf=48, barrel=20, cart=24, well=32, fire=20, lamp=36,
         bloom0=15, bloom1=15, reeds=20, boulder=15, crag=40)
MAN, HORSE = {'obed': 23, 'rukopis': 24, 'vitraz': 23}, {'obed': 34, 'rukopis': 34, 'vitraz': 35}
TEX = dict(obed=dict(grass=330, hill=420, earth=300, water=420, marsh=300, deck=180), rukopis=dict(grass=420, hill=360, earth=360, water=270, marsh=330, deck=200),
           vitraz=dict(grass=420, hill=360, earth=240, water=360, marsh=300, deck=210))


def cells(im, cols, rows):
    """One picture per cell; whole shapes go to the cell of their centre, so a long spear is not cut."""
    h, w = im.shape[:2]
    lab, n = nd.label(nd.binary_dilation(im[..., 3] > 60, iterations=2))
    own, split = np.full(n + 1, -1), np.zeros(n + 1, bool)
    for i, s in enumerate(nd.find_objects(lab), 1):
        if (lab[s] == i).sum() < 50: continue
        y, x = (s[0].start + s[0].stop) / 2, (s[1].start + s[1].stop) / 2
        split[i] = s[1].stop - s[1].start > 1.5 * w / cols or s[0].stop - s[0].start > 1.5 * h / rows
        own[i] = int(y // (h / rows)) * cols + int(x // (w / cols))
    yy, xx = np.mgrid[0:h, 0:w]
    m = np.where(split[lab], (yy // (h / rows)).astype(int) * cols + (xx // (w / cols)).astype(int), own[lab])
    out = []
    for c in range(cols * rows):
        k = m == c
        ys, xs = np.where(k & (im[..., 3] > 60))
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        t = im[box].copy()
        t[..., 3] *= k[box]
        out.append(t)
    return out


def scaled(t, k):
    pre = t.copy(); pre[..., :3] *= t[..., 3:4] / 255
    size = (max(1, round(t.shape[1] * k)), max(1, round(t.shape[0] * k)))
    a = np.stack([np.array(Image.fromarray(pre[..., c]).resize(size, Image.LANCZOS)) for c in range(4)], -1)
    al = np.clip(a[..., 3:4], 0, 255)
    a[..., :3] = np.clip(a[..., :3] / np.maximum(al, 1) * 255, 0, 255)
    a[..., 3:4] = al
    return np.pad(a, ((3, 3), (3, 3), (0, 0)))


def rim(a, col, r):
    """A band of one colour around the figure keeps men apart in a crowd."""
    al = a[..., 3]
    big = np.clip(nd.gaussian_filter(nd.grey_dilation(al, size=(2 * r + 1, 2 * r + 1)), .6), 0, 255)
    o = np.zeros_like(a); o[..., :3] = col
    k = al[..., None] / 255
    o[..., :3] = a[..., :3] * k + o[..., :3] * (1 - k)
    o[..., 3] = np.maximum(al, big)
    return o


def ruby(a):
    """Cobalt glass turns ruby."""
    r, g, b = a[..., 0].copy(), a[..., 1].copy(), a[..., 2].copy()
    blue = np.clip((b - r - 14) / 40, 0, 1)[..., None]
    red = np.stack([np.clip(b * 1.02 + 10, 0, 255), g * .34 + r * .1, r * .5 + b * .12], -1)
    a = a.copy(); a[..., :3] = a[..., :3] * (1 - blue) + red * blue
    return a


def trim(a):
    ys, xs = np.where(a[..., 3] > 8)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def anchor(a):
    ys, xs = np.where(a[..., 3] > 90)
    low = ys > ys.max() - (ys.max() - ys.min()) * .45
    return int(np.median(xs[low])), int(ys.max())


def load(look, part): return np.array(Image.open(f'{SRC}{look}-{part}.webp').convert('RGBA')).astype(np.float32)


RIM = {'obed': {'o': (18, 28, 62), 'f': (70, 8, 14)}, 'rukopis': {'o': (250, 240, 214), 'f': (250, 240, 214)}, 'vitraz': {'o': (8, 10, 20), 'f': (8, 10, 20)}}
for look in sys.argv[1:] or list(MEN):
    out = {}
    for part, rows in MEN[look].items():
        sh = cells(load(look, part), 5, len(rows))
        foot = [i for i, (k, _) in enumerate(rows) if k != 'knights']
        for i, (kind, sides) in enumerate(rows):
            k = HORSE[look] * R / sh[i * 5].shape[0] if kind == 'knights' else MAN[look] * R / np.median([min(sh[j * 5 + c].shape[0] for c in range(3)) for j in foot])
            for c in range(5):
                for side in sides:
                    a = scaled(sh[i * 5 + c], k)
                    if look == 'vitraz':
                        if side == 'f': a = ruby(a)
                        a[..., :3] = np.clip(a[..., :3] * 1.12 + 6, 0, 255)
                    out[f'{kind}{c}{side}'] = trim(rim(a, RIM[look][side], 1))
    for name, t in zip(THINGS, cells(load(look, 's'), 5, 4)): out[name] = trim(scaled(t, H[name] * R / t.shape[0]))
    W, x, y, high, meta = 1536, 1, 1, 0, {}
    for n, a in sorted(out.items(), key=lambda e: -e[1].shape[0]):
        h, w = a.shape[:2]
        if x + w + 1 > W: x, y, high = 1, y + high + 1, 0
        meta[n] = [x, y, w, h, *anchor(a)]
        x += w + 1; high = max(high, h)
    atlas = np.zeros((y + high + 1, W, 4), np.uint8)
    for n, a in out.items():
        X, Y, w, h = meta[n][:4]
        atlas[Y:Y + h, X:X + w] = np.clip(a, 0, 255).astype(np.uint8)
    os.makedirs(OUT + look, exist_ok=True)
    Image.fromarray(atlas).save(f'{OUT}{look}/atlas.webp', quality=86, method=6)
    json.dump({'r': R, 's': meta}, open(f'{HERE}/../../src/view/tactics/atlas/{look}.json', 'w'), separators=(',', ':'))
    t = Image.open(f'{SRC}{look}-t.webp').convert('RGB')
    for i, (n, px) in enumerate(TEX[look].items()):
        x0, y0 = i % 3 * 512 + 6, i // 3 * 512 + 6
        if look == 'rukopis' and n == 'earth':  # the painter put a whole road there: wash the parchment ochre instead
            q = np.array(t.crop((6, 6, 506, 506)).resize((px, px), Image.LANCZOS)).astype(np.float32) * np.array((.93, .72, .44))
        else: q = np.array(t.crop((x0, y0, x0 + 500, y0 + 500)).resize((px, px), Image.LANCZOS)).astype(np.float32)
        for ax in (0, 1):  # soft seams: cross-fade with itself moved by half
            half = np.roll(q, px // 2, ax)
            m = np.clip((np.abs(np.linspace(-1, 1, px)) - .8) / .18, 0, 1)
            m = m[:, None, None] if ax == 0 else m[None, :, None]
            q = q * (1 - m) + half * m
        Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).save(f'{OUT}{look}/tex-{n}.webp', quality=82, method=6)
    print(look, atlas.shape, sum(os.path.getsize(f'{OUT}{look}/{f}') for f in os.listdir(OUT + look)) // 1024, 'kB')
