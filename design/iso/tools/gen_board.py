"""Builds the E2 artboard (design/canvas/project/axonometrie_jednoducha.dc.html) from the primitive kit in gen_iso.py.

Design only: no sprite files are exported. Usage: python3 design/iso/tools/gen_board.py
"""
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'explorace', 'tools'))
import gen_iso as K  # noqa: E402
from common import hud, page, swatches  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'axonometrie_jednoducha.dc.html')
f = K.f


def sym(prefix, name, w, h, body):
    return f'<symbol id="{prefix}{name}" viewBox="0 0 {w} {h}">{body}</symbol>'


def main():
    defs = ''
    B = {}
    for k, fn in K.BUILDINGS.items():
        s = fn()
        B[k] = s
        defs += sym('j-', k, s.W, s.H, s.body())
    D = {}
    for k, fn in K.DECALS.items():
        w, h, body, anchor = fn()
        D[k] = (w, h, anchor)
        defs += sym('j-', k, w, h, body)
    for t in K.GROUND:
        w, h, body = K.terrain(t)
        defs += sym('j-t-', t, w, h, body)

    # ---------- scene ----------
    OX, OY = 960, -150

    def SP(gx, gy):
        return (OX + (gx - gy) * 64, OY + (gx + gy) * 32)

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

    rng = random.Random(8)
    ground, patches, objs = [], [], []
    for gx in range(-6, 32):
        for gy in range(-6, 32):
            x, y = SP(gx, gy)
            if -140 < x < 2060 and -80 < y < 1160:
                c = K.GROUND[terr(gx, gy)]
                ground.append(K.poly([SP(gx, gy), SP(gx + 1, gy), SP(gx + 1, gy + 1), SP(gx, gy + 1)], c).replace('/>', f' stroke="{c}" stroke-width="0.8"/>'))

    def decal(name, x, y):
        w, h, (ax, ay) = D[name]
        return f'<use href="#j-{name}" x="{f(x - ax * w)}" y="{f(y - ay * h)}" width="{w}" height="{h}"/>'

    placed = [('keep', 9, 9), ('stockpile', 14, 7), ('barracks', 7, 12), ('woodcutter', 6, 11), ('hunter_lodge', 8, 16), ('hovel', 13, 12), ('hovel', 13, 13),
              ('hovel', 12, 14), ('mill', 16, 14), ('wheat_farm', 11, 16), ('granary', 15, 11)]
    occ = set()
    for name, gx, gy in placed:
        s = B[name]
        n = s.n
        bx, by = SP(gx + n, gy + n)
        objs.append((by, f'<use href="#j-{name}" x="{f(bx - s.W / 2)}" y="{f(by - s.H)}" width="{s.W}" height="{s.H}"/>'))
        for a in range(gx, gx + n):
            for b in range(gy, gy + n):
                occ.add((a, b))
    for _ in range(1100):
        gx, gy = rng.uniform(-6, 31), rng.uniform(-6, 31)
        x, y = SP(gx, gy)
        if not (-40 < x < 1960 and -20 < y < 1140) or (int(gx), int(gy)) in occ:
            continue
        t = terr(int(gx), int(gy))
        near = {terr(int(gx) + a, int(gy) + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))}
        border = len(near - {t}) > 0
        r = rng.random()
        if t == 'forest':
            objs.append((y, decal(rng.choice(['decal_tree_1', 'decal_tree_2', 'decal_tree_3', 'decal_tree_2']), x, y)))
        elif t == 'grass':
            if border and ('forest' in near or 'rock' in near) and r < 0.5:
                patches.append(decal('decal_patch_forest_1' if 'forest' in near else 'decal_patch_rock_1', x, y))
                if r < 0.3:
                    objs.append((y, decal('decal_tree_1' if 'forest' in near else 'decal_boulder_1', x, y)))
            elif border and r < 0.35:
                objs.append((y, decal(rng.choice(['decal_bush_1', 'decal_tree_1', 'decal_boulder_1']), x, y)))
            elif r < 0.04:
                objs.append((y, decal('decal_tree_3', x, y)))
            elif r < 0.12:
                objs.append((y, decal(rng.choice(['decal_tuft_1', 'decal_tuft_2']), x, y)))
            elif r < 0.16:
                patches.append(decal(rng.choice(['decal_patch_grass_1', 'decal_patch_grass_2']), x, y))
        elif t == 'rock':
            if r < 0.22:
                objs.append((y, decal(rng.choice(['decal_boulder_1', 'decal_boulder_2', 'decal_boulder_3']), x, y)))
            elif r < 0.3:
                patches.append(decal('decal_patch_rock_1', x, y))
        elif t == 'water' and border and r < 0.25:
            objs.append((y, decal('decal_tuft_1', x, y)))
    # paths: flat ochre strips
    for pp in ([SP(10.5, 12.3), SP(10.6, 14.4), SP(12.5, 15.4), SP(16.5, 16.2)], [SP(10.6, 13.6), SP(13.5, 12.8), SP(15.2, 11.6)], [SP(10.6, 13.6), SP(8.2, 14.3), SP(6.6, 12.3)]):
        d = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pp)
        patches.append(f'<path d="{d}" stroke="#cdb886" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    # units
    def unit(kind, facing, mirror, fr, x, y):
        inner = K.figure(kind, facing, fr)
        tr = f'translate({f(x + 16)} {f(y - 44)}) scale(-1 1)' if mirror else f'translate({f(x - 16)} {f(y - 44)})'
        return f'<g transform="{tr}">{inner}</g>'
    for kind, facing, mir, fr, gx, gy in (('soldier', 'SE', True, 0, 10.2, 12.9), ('soldier', 'SE', False, 0, 11.0, 12.7), ('peasant', 'SE', False, 1, 12.0, 15.1),
                                          ('peasant', 'NE', False, 0, 13.9, 12.5), ('peasant', 'SE', True, 1, 8.7, 14.2), ('hunter', 'NE', True, 0, 7.4, 15.4),
                                          ('peasant', 'SE', False, 0, 15.4, 16.0), ('peasant', 'NE', True, 1, 12.2, 17.8)):
        x, y = SP(gx, gy)
        objs.append((y, unit(kind, facing, mir, fr, x, y)))
    objs.sort(key=lambda o: o[0])
    scene = ''.join(ground) + ''.join(patches) + ''.join(o for _, o in objs)
    defs += f'<symbol id="j-scene" viewBox="0 0 1920 1080">{scene}</symbol>'

    # ---------- HUD ----------
    icons = K.icons()
    extra = {
        'people': f'<circle cx="12" cy="10" r="4" fill="{K.SKIN}"/><path d="M6 26Q6 16 12 16Q18 16 18 26Z" fill="{K.M["ochre"][1]}"/><circle cx="21" cy="12" r="3.4" fill="{K.SKIN}"/><path d="M16.4 26Q16.6 18 21 18Q26 18 26 26Z" fill="{K.M["lord"][1]}"/>',
        'smile': f'<circle cx="16" cy="16" r="12" fill="{K.M["green"][0]}"/><circle cx="12" cy="13" r="1.6" fill="#2d2620"/><circle cx="20" cy="13" r="1.6" fill="#2d2620"/><path d="M10 19q6 6 12 0" stroke="#2d2620" stroke-width="2" fill="none" stroke-linecap="round"/>',
    }

    def icon(i, size):
        return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{icons.get(i) or extra[i]}</svg>'

    def thumb(bid, hgt=72):
        s = B[bid]
        return f'<svg width="{f(hgt * s.W / s.H)}" height="{hgt}" viewBox="0 0 {s.W} {s.H}" aria-hidden="true"><use href="#j-{bid}"/></svg>'

    theme = dict(bar='#f4efe3', bar_edge='border-bottom: 1px solid #ddd3bf', bar_edge_b='border-top: 1px solid #ddd3bf', chip='#e9e1cf', chip2='#e9e1cf',
                 chip_border='', r=10, text='#2d2a24', muted='#6b6457', title='#2f4b7b', good='#4f7a2f', accent='#3f63a0', on_accent='#ffffff',
                 btn_border='none', card='#ffffff', card_text='#2d2a24', card_border='1px solid #e3dac6', card_sel='2px solid #3f63a0',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('granary', 'Sýpka', 15, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=lambda b: thumb(b, 64), panel='#ffffff', panel_text='#2d2a24', panel_muted='#6b6457', panel_border='box-shadow: 0 8px 24px rgba(40,34,24,0.18)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                 thumb_bg='#a3b06a', panel_thumb=thumb('barracks', 84), track='#ece5d6', danger='#bd6544',
                 panel_rows=[('people', 'Vojáci', 60, '#3f63a0', '3 / 5'), ('bread', 'Chléb', 40, '#d2ad66', '4 / 10'), ('smile', 'Výcvik', 70, '#71894a', '70 %')])

    # ---------- kit diagram ----------
    def mini(draw, label):
        s = K.Sprite(1)
        draw(s)
        return (f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="128" height="192" viewBox="0 0 128 192" aria-hidden="true">'
                f'{K.poly([s.P(0, 0), s.P(1, 0), s.P(1, 1), s.P(0, 1)], "#e7dfcc")}{s.body()}</svg><span style="font-size: 15px; font-weight: 700">{label}</span></div>')
    kit = ''.join([
        mini(lambda s: s.box(0.2, 0.2, 0.8, 0.8, 40, 'stone'), 'box'),
        mini(lambda s: (s.box(0.2, 0.2, 0.8, 0.8, 24, 'wood'), s.gable(0.2, 0.2, 0.8, 0.8, 24, 26, 'red', ridge='x')), 'box + gable'),
        mini(lambda s: (s.box(0.25, 0.25, 0.75, 0.75, 30, 'stone'), s.pyramid(0.25, 0.25, 0.75, 0.75, 30, 30, 'slate')), 'box + jehlan'),
        mini(lambda s: (s.cylinder(0.5, 0.5, 0.25, 40, 'stone'), s.cone(0.5, 0.5, 0.3, 30, 'slate', z0=40)), 'válec + kužel'),
        mini(lambda s: s.plate(0.1, 0.1, 0.9, 0.9, 'ochre', h=4), 'deska'),
        mini(lambda s: s.ball_tree(0.5, 0.5, 1.2), 'koule (strom)'),
    ])
    t, l, r = K.M['stone']
    rule = (f'<svg width="300" height="220" viewBox="0 0 300 220" aria-hidden="true">'
            f'<g transform="translate(86 20)">{K.poly([(64, 40), (128, 72), (64, 104), (0, 72)], t)}{K.poly([(0, 72), (64, 104), (64, 170), (0, 138)], l)}{K.poly([(64, 104), (128, 72), (128, 138), (64, 170)], r)}'
            f'{K.poly([(64, 170), (128, 138), (176, 162), (112, 194)], K.SHADOW, K.SH_OP)}</g>'
            '<path d="M18 18L64 44" stroke="#2d2a24" stroke-width="2"/><path d="M64 44l-9-1l4-7Z" fill="#2d2a24"/>'
            '<text x="0" y="14" font-size="13" fill="#2d2a24">světlo</text>'
            '<text x="160" y="76" font-size="13" fill="#2d2a24">vrch, nejsvětlejší</text><text x="20" y="178" font-size="13" fill="#2d2a24">levá, střední</text><text x="226" y="150" font-size="13" fill="#2d2a24">pravá, tmavá</text>'
            '<text x="214" y="214" font-size="13" fill="#2d2a24">jeden plochý stín</text></svg>')

    def bset(names):
        out = ''
        for n in names:
            s = B[n]
            out += (f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="{s.W}" height="{s.H}" viewBox="0 0 {s.W} {s.H}" aria-hidden="true">'
                    f'{K.poly([s.P(0, 0), s.P(s.n, 0), s.P(s.n, s.n), s.P(0, s.n)], "#e7dfcc")}<use href="#j-{n}" width="{s.W}" height="{s.H}"/></svg>'
                    f'<span style="font-size: 15px; font-weight: 700">{n} · {s.n}×{s.n}</span></div>')
        return out

    tiles = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="128" height="64" viewBox="0 0 128 64" aria-hidden="true"><use href="#j-t-{t}"/></svg><span style="font-size: 14px; font-weight: 700">{t}</span></div>' for t in K.GROUND)
    decals = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center"><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" aria-hidden="true"><use href="#j-{k}"/></svg><span style="font-size: 13px; font-weight: 700">{k.replace("decal_", "")}</span></div>' for k, (w, h, a) in D.items())
    units = ''
    for kind in ('peasant', 'hunter', 'soldier'):
        for facing in ('SE', 'NE'):
            for fr in (0, 1):
                units += f'<div style="display: flex; flex-direction: column; gap: 4px; align-items: center"><svg width="64" height="96" viewBox="0 0 32 48" aria-hidden="true">{K.figure(kind, facing, fr)}</svg><span style="font-size: 13px; font-weight: 700">{kind} {facing} {fr}</span></div>'
    icons_row = ''.join(f'<div style="display: flex; flex-direction: column; gap: 6px; align-items: center">{icon(i, 32)}{icon(i, 64)}<span style="font-size: 14px; font-weight: 700">{i}</span></div>' for i in icons)

    H = 4200
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>{defs}</defs></svg>
<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: #a3b06a">
  <svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Klidná izometrická mapa: pevnost, sklad, kasárna, pole, les, skála a voda"><use href="#j-scene" width="1920" height="1080"/></svg>
  {hud(theme, icon)}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 52px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #3f63a0">Explorace E2 · zjednodušená E</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">Axonometrie jednoduchá</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Klidná izometrie jako stolní hra nebo dřevěné hračky. Všechno je z šesti tvarů. Každý materiál má přesně tři plochy: vrch, levou a pravou stěnu. Jeden plochý stín. Žádné obrysy, textury ani spáry.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6b6457">Dveře vždy na jihozápadní straně (levá spodní hrana kosočtverce), uprostřed. Postavy jen 2 směry kreslené, 2 zrcadlené, chůze 2 snímky.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta: 12 barev</h3>
      <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px">{swatches(K.PALETTE, '')}</div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Pravidlo tří tónů</h3>
      {rule}
      <p style="margin: 0; font-size: 15px; color: #6b6457">Tóny se odvozují z jedné barvy materiálu. Písmo Fraunces + Source Sans 3, světlý klidný HUD.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stavebnice: šest tvarů</h3>
    <div style="display: flex; gap: 28px; align-items: flex-end">{kit}</div>
    <p style="margin: 0; font-size: 17px; color: #6b6457">Budova = 2 až 5 tvarů a nejvýš 2 až 3 drobnosti. Generátor je pár funkcí: krabice, sedlová střecha, jehlan, kužel, válec, deska, koule.</p>
  </div>

  <div style="display: flex; flex-direction: column; gap: 16px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Všechny budovy (1:1, kosočtverec = půdorys)</h3>
    <div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: flex-end">{bset(['keep', 'stockpile', 'orchard', 'wheat_farm'])}</div>
    <div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: flex-end">{bset(['granary', 'quarry', 'mill', 'bakery', 'barracks'])}</div>
    <div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: flex-end">{bset(['woodcutter', 'hunter_lodge', 'hovel', 'campfire'])}</div>
  </div>

  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén a decaly</h3>
      <div style="display: flex; gap: 18px">{tiles}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end">{decals}</div>
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Dlaždice jsou jedna plná barva. Pestrost dělají volné decaly: stromy koule a kužel ve 3 velikostech, keř, balvany, trsy a ploché skvrny. Hranice oblastí změkčí pár keřů, stromů a balvanů položených přes hranu. Žádné autotile.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Postavy a ikony</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end">{units}</div>
      <p style="margin: 0; font-size: 16px; color: #6b6457">Tělo a hlava, roli řekne barva: poddaný okr, lovec zelený s lukem, voják modrý s kopím. Kreslené SE a NE, SW a NW jsou zrcadla. Chůze = 2 snímky (lehké poskočení).</p>
      <div style="display: flex; gap: 20px; align-items: flex-end">{icons_row}</div>
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5×</h3>
      <svg width="960" height="540" viewBox="0 0 1920 1080" role="img" aria-label="Mapa v polovičním měřítku" style="border-radius: 10px"><use href="#j-scene" width="1920" height="1080"/></svg>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Proti E vizuálně:</strong> klidnější. Pryč jsou spáry, šindele, světlé hrany a drobné příběhy. Zůstala hloubka a čisté siluety. Méně wow, ale oko si odpočine a hra je čitelná i v hustém městě.</p>
      <p style="margin: 0"><strong>Proti E ve výrobě:</strong> mnohem levnější. Nová budova je 5 až 10 řádků v generátoru. Postavy 2 směry a 2 snímky místo 4 a 4. Žádné textury, žádný ruční detail, konzistence plyne z kódu.</p>
      <p style="margin: 0"><strong>Implementace:</strong> renderer pořád izometrický (řazení podle hloubky, klik na kosočtverec), ale terén je plná barva a decaly, bez autotile a bez okrajových přechodů. Stín je zapečený, žádné filtry.</p>
      <p style="margin: 0"><strong>Proti F Papír:</strong> F jde rovnou do stávajícího enginu a má víc rukopisu. E2 chce izometrický pohled, ale assety jsou nejlevnější a nejkonzistentnější ze všech směrů.</p>
      <p style="margin: 0"><strong>Riziko:</strong> působit příliš sterilně. Pomůže pár drobností na budovu, kouř, pohyb lidí a jemná variace barvy zeleně.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {H}px; position: relative; overflow: hidden; background: #f4efe3; color: #2d2a24'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace E2: Axonometrie jednoduchá', root, body, H))
    print('board ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
