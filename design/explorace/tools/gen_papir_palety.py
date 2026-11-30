"""F Papír: palety. The F scene and buildings (same geometry, grain and shadows) recoloured into three new palettes.

Each source colour is matched to its nearest F role colour; the new palette's role colour gets the same lightness
and saturation offset, so shading variations inside a role survive. Shadows stay identical.
Writes design/canvas/project/papir_palety.dc.html. Usage: python3 design/explorace/tools/gen_papir_palety.py
"""
import colorsys
import os
import re
import gen_papir as F
from common import hud, page

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'papir_palety.dc.html')

ROLES = ['CREAM', 'KRAFT', 'KRAFT_D', 'SAGE', 'MOSS', 'PINE', 'TERRA', 'MUSTARD', 'INDIGO', 'SLATE', 'STONE', 'STONE_D', 'CHAR', 'TEAL', 'TEAL_L', 'FOREST_G', 'ROCK_G']
ROLE_CZ = {'CREAM': 'Krémový papír, HUD', 'KRAFT': 'Kraft, dřevo, pole', 'KRAFT_D': 'Tmavý kraft', 'SAGE': 'Tráva', 'MOSS': 'Mech, keře', 'PINE': 'Les tmavý',
           'TERRA': 'Střechy, akce', 'MUSTARD': 'Obilí, sláma', 'INDIGO': 'Barva pána', 'SLATE': 'Břidlice', 'STONE': 'Kámen', 'STONE_D': 'Kámen stín',
           'CHAR': 'Uhel, text', 'TEAL': 'Voda', 'TEAL_L': 'Vlnky', 'FOREST_G': 'Lesní půda', 'ROCK_G': 'Skála'}
BASE = {r: getattr(F, r) for r in ROLES if hasattr(F, r)}
BASE['FOREST_G'] = '#5b7843'
BASE['ROCK_G'] = '#bdb6a6'

PALETTES = {
    'f0': ('Současná F', 'Výchozí paleta F jako reference: kraft, šalvěj a terakota.', dict(BASE), 'TERRA'),
    'fa': ('Ranní pastel', 'Světlý a vzdušný papír: jemné zelené, krém, pudrová modř a tlumený korál. Klidné a svěží.', {
        'CREAM': '#fbf6ea', 'KRAFT': '#e6cda6', 'KRAFT_D': '#c7a67c', 'SAGE': '#c6dbab', 'MOSS': '#98bd84', 'PINE': '#6c9a7d', 'TERRA': '#e48c76',
        'MUSTARD': '#f1d07e', 'INDIGO': '#6f98cf', 'SLATE': '#a6b6c5', 'STONE': '#ede6d8', 'STONE_D': '#cec3af', 'CHAR': '#45414c', 'TEAL': '#9ccadb',
        'TEAL_L': '#d4edf2', 'FOREST_G': '#8db58e', 'ROCK_G': '#dad3c5'}, 'TERRA'),
    'fb': ('Večerní inkoust', 'Hluboké a syté: tmavá modrozelená a lesní zelená, okr, cihlová a teplé lucernové světlo. Bohatší, náladová mapa.', {
        'CREAM': '#ecdfc2', 'KRAFT': '#b27d43', 'KRAFT_D': '#7c532d', 'SAGE': '#557f55', 'MOSS': '#335f46', 'PINE': '#1f4136', 'TERRA': '#ab402b',
        'MUSTARD': '#e3a43a', 'INDIGO': '#2b4278', 'SLATE': '#52627a', 'STONE': '#c7b89c', 'STONE_D': '#91836a', 'CHAR': '#1d1a1f', 'TEAL': '#1f4e5c',
        'TEAL_L': '#56939a', 'FOREST_G': '#2c4c38', 'ROCK_G': '#857d6c'}, 'MUSTARD'),
    'fc': ('Dvě rodiny', 'Nejvíc designérsky střídmé: jen zelené a teplé šedé, jeden silný akcent pro barvu pána a vše klikací.', {
        'CREAM': '#f2efe9', 'KRAFT': '#bab1a3', 'KRAFT_D': '#8d8579', 'SAGE': '#a8b78b', 'MOSS': '#7f9567', 'PINE': '#4e6449', 'TERRA': '#9f9486',
        'MUSTARD': '#cbc3aa', 'INDIGO': '#e0562b', 'SLATE': '#7d7f7a', 'STONE': '#dfdbd3', 'STONE_D': '#b5afa5', 'CHAR': '#2b2b28', 'TEAL': '#90a8a0',
        'TEAL_L': '#c4d2cd', 'FOREST_G': '#607654', 'ROCK_G': '#c5bfb3'}, 'INDIGO'),
}


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexc(c):
    return '#' + ''.join(f'{max(0, min(255, round(v * 255))):02x}' for v in c)


def nearest(h):
    c = rgb(h)
    return min(BASE, key=lambda r: sum((a - b) ** 2 for a, b in zip(c, rgb(BASE[r]))))


def remap(h, pal):
    if h.lower() == F.SHADOW_C.lower():
        return h
    r = nearest(h)
    h0, l0, s0 = colorsys.rgb_to_hls(*rgb(BASE[r]))
    h1, l1, s1 = colorsys.rgb_to_hls(*rgb(h))
    th, tl, ts = colorsys.rgb_to_hls(*rgb(pal[r]))
    return hexc(colorsys.hls_to_rgb(th, min(1, max(0, tl + (l1 - l0))), min(1, max(0, ts + (s1 - s0) * 0.6))))


def recolor(s, pal):
    cache = {}

    def sub(m):
        h = m.group(0)
        if h not in cache:
            cache[h] = remap(h, pal)
        return cache[h]
    return re.sub(r'#[0-9a-fA-F]{6}\b', sub, s)


def lum(h):
    def ch(v):
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(v) for v in rgb(h))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def mix(a, b, t):
    return hexc(tuple(x + (y - x) * t for x, y in zip(rgb(a), rgb(b))))


def ensure(fg, bg, target=4.5, toward='#000000'):
    t = 0
    c = fg
    while contrast(c, bg) < target and t < 1:
        t += 0.05
        c = mix(fg, toward, t)
    return c


def main():
    sizes, bdefs = {}, ''
    for n, fn in F.BUILD.items():
        w, h, body = fn()
        sizes[n] = (w, h)
        bdefs += f'<symbol id="f-{n}" viewBox="0 0 {w} {h}">{body}</symbol>'
    scene = F.scene(sizes)
    filters = (f'<filter id="p-s" x="-20%" y="-20%" width="150%" height="160%"><feDropShadow dx="1.6" dy="2.6" stdDeviation="1.2" flood-color="{F.SHADOW_C}" flood-opacity="0.45"/></filter>'
               f'<filter id="p-g" x="-5%" y="-5%" width="115%" height="120%"><feDropShadow dx="3" dy="4.2" stdDeviation="2.6" flood-color="{F.SHADOW_C}" flood-opacity="0.4"/></filter>'
               '<filter id="p-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/>'
               '<feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0 0.1  0 0 0 -1.6 1.1"/></filter>')
    defs = filters
    sections = ''
    report = []
    for key, (name, why, pal, acc) in PALETTES.items():
        d = recolor(bdefs, pal).replace('id="f-', f'id="{key}-')
        sc = recolor(scene, pal).replace('href="#f-', f'href="#{key}-')
        defs += d + f'<symbol id="{key}-scene" viewBox="0 0 1920 1080">{sc}<rect width="1920" height="1080" filter="url(#p-grain)" opacity="0.35" style="mix-blend-mode: multiply"/></symbol>'
        P = pal
        A = P[acc]

        def icon(i, size, P=P):
            return recolor(F.icon(i, size), P)

        def thumb(bid, key=key):
            w, h = sizes[bid]
            return f'<svg width="{round(80 * w / h)}" height="80" viewBox="0 0 {w} {h}" aria-hidden="true"><use href="#{key}-{bid}"/></svg>'
        on_acc = '#ffffff' if contrast('#ffffff', A) >= contrast(P['CHAR'], A) else P['CHAR']
        A_btn = ensure(A, on_acc, 4.5, '#000000' if on_acc == '#ffffff' else '#ffffff')
        muted = ensure(recolor('#6a5d4f', P), recolor('#fffaf0', P), 4.6, P['CHAR'])
        theme = dict(bar=P['CREAM'], bar_edge='box-shadow: 0 3px 6px rgba(42,31,23,0.28)', bar_edge_b='box-shadow: 0 -3px 6px rgba(42,31,23,0.22)',
                     chip=recolor('#e6d8b9', P), chip2=recolor('#e6d8b9', P), chip_border='', r=4, text=P['CHAR'], muted=ensure(recolor('#6a5d4f', P), P['CREAM'], 4.6, P['CHAR']), title=A,
                     good=recolor('#4e7a2e', P), accent=A_btn, on_accent=on_acc, btn_border='none', card=recolor('#fffaf0', P), card_text=P['CHAR'],
                     card_border='none; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)', card_sel=f'2px solid {A}; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)',
                     cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                     thumb=thumb, panel=recolor('#fffaf0', P), panel_text=P['CHAR'], panel_muted=muted, panel_border='box-shadow: 3px 5px 0 rgba(42,31,23,0.18), 1px 2px 6px rgba(42,31,23,0.3)',
                     panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                     thumb_bg=P['SAGE'], panel_thumb=thumb('barracks'), track=recolor('#ece0c6', P), danger=ensure(P['TERRA'] if key != 'fc' else A, '#fff8ec', 4.5, '#000000'),
                     panel_rows=[('people', 'Vojáci', 60, P['INDIGO'], '3 / 5'), ('bread', 'Chléb', 40, recolor('#c98a4c', P), '4 / 10'), ('smile', 'Výcvik', 70, P['MOSS'], '70 %')])
        c_text = contrast(P['CHAR'], P['CREAM'])
        c_muted = contrast(muted, recolor('#fffaf0', P))
        c_acc = contrast(on_acc, A_btn)
        report.append((name, round(c_text, 1), round(c_muted, 1), round(c_acc, 1)))
        sw = ''.join(f'<div style="display: flex; gap: 8px; align-items: center"><span style="width: 26px; height: 26px; border-radius: 4px; background: {P[r]}; box-shadow: 1px 1px 2px rgba(0,0,0,0.25); flex-shrink: 0"></span>'
                     f'<span style="font-size: 13px; line-height: 1.2"><strong>{ROLE_CZ[r]}</strong><br><span style="font-family: monospace">{P[r]}</span></span></div>' for r in ROLES)
        brow = ''.join(f'<svg width="{round(sizes[b][0] * 0.62)}" height="{round(sizes[b][1] * 0.62)}" viewBox="0 0 {sizes[b][0]} {sizes[b][1]}" aria-hidden="true"><use href="#{key}-{b}"/></svg>'
                       for b in ('keep', 'stockpile', 'barracks', 'mill', 'woodcutter', 'hovel', 'hunter_lodge'))
        strip = ''.join(f'<span style="width: 56px; height: 56px; background: {P[r]}; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)"></span>' for r in ('SAGE', 'FOREST_G', 'ROCK_G', 'KRAFT', 'TEAL'))
        sections += f'''
  <div style="display: flex; gap: 36px; align-items: flex-start; padding: 28px 0; border-top: 2px solid #2d2a24">
    <div style="width: 960px; height: 540px; overflow: hidden; position: relative; flex-shrink: 0; border-radius: 4px; box-shadow: 0 4px 14px rgba(0,0,0,0.18)">
      <div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform: scale(0.5); transform-origin: 0 0; background: {P['SAGE']}">
        <svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Mapa v paletě {name}"><use href="#{key}-scene" width="1920" height="1080"/></svg>
        {hud(theme, icon)}
      </div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; min-width: 0">
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 40px; line-height: 1; color: {P['CHAR'] if key != 'fb' else '#2d2a24'}">{name}</h2>
      <p style="margin: 0; font-size: 18px; line-height: 1.4">{why}</p>
      <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 12px">{sw}</div>
      <div style="display: flex; gap: 10px; align-items: flex-end; background: {P['SAGE']}; padding: 10px; border-radius: 4px">{brow}</div>
      <div style="display: flex; gap: 12px; align-items: center">{strip}<span style="font-size: 14px; color: #6b6457">terén: tráva, les, skála, pole, voda</span></div>
      <p style="margin: 0; font-size: 14px; color: #6b6457">Kontrast HUD: text {round(c_text, 1)}:1, popisky {round(c_muted, 1)}:1, tlačítko {round(c_acc, 1)}:1.</p>
    </div>
  </div>'''
    H = 3100
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>{defs}</defs></svg>
<div style="width: 1920px; box-sizing: border-box; padding: 48px 64px; display: flex; flex-direction: column; font-family: 'Source Sans 3', sans-serif">
  <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 20px">
    <h1 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">F Papír: palety</h1>
    <p style="margin: 0; max-width: 760px; font-size: 18px; line-height: 1.4; color: #6b6457">Stejná mapa, budovy, zrno a stíny. Mění se jen barvy. Obrazovka je zmenšená na polovinu, takže je to zároveň test čitelnosti v 0,5×.</p>
  </div>
  {sections}
</div>'''
    root = f'width: 1920px; height: {H}px; position: relative; overflow: hidden; background: #f4efe3; color: #2d2a24'
    open(OUT, 'w', encoding='utf-8').write(page('F Papír: palety', root, body, H))
    for r in report:
        print(r)
    print('palety ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
