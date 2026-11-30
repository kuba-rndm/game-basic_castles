"""F Papír: Dvě rodiny + akcenty. The F scene in the Dvě rodiny palette plus one warm, one cool, or both accents.
Accents only carry meaning (fields and bread, water and the lord's banners, UI states). Roofs get a darker value step
and walls a lighter one, so buildings separate from the grey-green ground.
Writes design/canvas/project/papir_akcenty.dc.html. Usage: python3 design/explorace/tools/gen_papir_akcenty.py
"""
import os
import gen_papir as F
from gen_papir_palety import recolor, ensure, contrast, ROLES, ROLE_CZ
from common import hud, page

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'papir_akcenty.dc.html')

BASE2 = {'CREAM': '#f2efe9', 'KRAFT': '#bab1a3', 'KRAFT_D': '#8d8579', 'SAGE': '#a8b78b', 'MOSS': '#7f9567', 'PINE': '#4e6449', 'TERRA': '#7b7166',
         'MUSTARD': '#cbc3aa', 'INDIGO': '#e0562b', 'SLATE': '#6c6e6a', 'STONE': '#eeeae3', 'STONE_D': '#c2bcb2', 'CHAR': '#2b2b28', 'TEAL': '#90a8a0',
         'TEAL_L': '#c4d2cd', 'FOREST_G': '#607654', 'ROCK_G': '#c5bfb3'}
VERMILION = '#e0562b'
OCHRE = '#d8a23e'
TEAL = '#3f8a9a'

VARIANTS = {
    'ka': ('A: + teplý okr', f'Okr {OCHRE} jen na polích, obilí, slámě a chlebu. Vermilion zůstává pro barvu pána a klikací věci.',
           dict(BASE2, MUSTARD=OCHRE, KRAFT='#c4ae8a'), VERMILION, [('Vermilion: pán a rozhraní', VERMILION), ('Okr: pole, obilí, chléb', OCHRE)]),
    'kb': ('B: + chladná modrozelená', f'Modrozelená {TEAL} na vodě a na korouhvích pána. Vermilion jen pro stavy rozhraní (výběr, tlačítko, varování).',
           dict(BASE2, TEAL=TEAL, TEAL_L='#8fc0c8', INDIGO=TEAL), VERMILION, [('Vermilion: jen rozhraní', VERMILION), ('Modrozelená: voda, pán', TEAL)]),
    'kc': ('C: + oba, vyvážené', 'Okr na polích a chlebu, modrozelená na vodě a korouhvích, vermilion jen v rozhraní. Akcenty dohromady pod 10 % plochy.',
           dict(BASE2, MUSTARD=OCHRE, KRAFT='#c4ae8a', TEAL=TEAL, TEAL_L='#8fc0c8', INDIGO=TEAL), VERMILION,
           [('Vermilion: jen rozhraní', VERMILION), ('Okr: pole, chléb', OCHRE), ('Modrozelená: voda, pán', TEAL)]),
}


def main():
    sizes, bdefs = {}, ''
    for n, fn in F.BUILD.items():
        w, h, body = fn()
        sizes[n] = (w, h)
        bdefs += f'<symbol id="f-{n}" viewBox="0 0 {w} {h}">{body}</symbol>'
    scene = F.scene(sizes)
    defs = (f'<filter id="p-s" x="-20%" y="-20%" width="150%" height="160%"><feDropShadow dx="1.6" dy="2.6" stdDeviation="1.2" flood-color="{F.SHADOW_C}" flood-opacity="0.45"/></filter>'
            f'<filter id="p-g" x="-5%" y="-5%" width="115%" height="120%"><feDropShadow dx="3" dy="4.2" stdDeviation="2.6" flood-color="{F.SHADOW_C}" flood-opacity="0.4"/></filter>'
            '<filter id="p-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/>'
            '<feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0 0.1  0 0 0 -1.6 1.1"/></filter>')
    sections = ''
    for key, (name, why, P, ui, accents) in VARIANTS.items():
        d = recolor(bdefs, P).replace('id="f-', f'id="{key}-')
        sc = recolor(scene, P).replace('href="#f-', f'href="#{key}-')
        defs += d + f'<symbol id="{key}-scene" viewBox="0 0 1920 1080">{sc}<rect width="1920" height="1080" filter="url(#p-grain)" opacity="0.35" style="mix-blend-mode: multiply"/></symbol>'

        def icon(i, size, P=P):
            return recolor(F.icon(i, size), P)

        def thumb(bid, key=key):
            w, h = sizes[bid]
            return f'<svg width="{round(80 * w / h)}" height="80" viewBox="0 0 {w} {h}" aria-hidden="true"><use href="#{key}-{bid}"/></svg>'
        on_ui = '#ffffff'
        ui_btn = ensure(ui, on_ui, 4.5, '#000000')
        muted = ensure(recolor('#6a5d4f', P), recolor('#fffaf0', P), 4.6, P['CHAR'])
        theme = dict(bar=P['CREAM'], bar_edge='box-shadow: 0 3px 6px rgba(42,31,23,0.28)', bar_edge_b='box-shadow: 0 -3px 6px rgba(42,31,23,0.22)',
                     chip=recolor('#e6d8b9', P), chip2=recolor('#e6d8b9', P), chip_border='', r=4, text=P['CHAR'], muted=ensure(recolor('#6a5d4f', P), P['CREAM'], 4.6, P['CHAR']),
                     title=P['CHAR'], good=recolor('#4e7a2e', P), accent=ui_btn, on_accent=on_ui, btn_border='none', card=recolor('#fffaf0', P), card_text=P['CHAR'],
                     card_border='none; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)', card_sel=f'2px solid {ui}; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)',
                     cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                     thumb=thumb, panel=recolor('#fffaf0', P), panel_text=P['CHAR'], panel_muted=muted, panel_border='box-shadow: 3px 5px 0 rgba(42,31,23,0.18), 1px 2px 6px rgba(42,31,23,0.3)',
                     panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                     thumb_bg=P['SAGE'], panel_thumb=thumb('barracks'), track=recolor('#ece0c6', P), danger=ensure(ui, '#fff8ec', 4.5, '#000000'),
                     panel_rows=[('people', 'Vojáci', 60, P['INDIGO'], '3 / 5'), ('bread', 'Chléb', 40, P['MUSTARD'], '4 / 10'), ('smile', 'Výcvik', 70, P['MOSS'], '70 %')])
        c_text = contrast(P['CHAR'], P['CREAM'])
        c_muted = contrast(muted, recolor('#fffaf0', P))
        c_btn = contrast(on_ui, ui_btn)
        acc = ''.join(f'<div style="display: flex; gap: 10px; align-items: center"><span style="width: 44px; height: 44px; border-radius: 4px; background: {h}; box-shadow: 1px 2px 3px rgba(0,0,0,0.3)"></span>'
                      f'<span style="font-size: 16px"><strong>{n}</strong><br><span style="font-family: monospace">{h}</span></span></div>' for n, h in accents)
        sw = ''.join(f'<div style="display: flex; gap: 8px; align-items: center"><span style="width: 22px; height: 22px; border-radius: 4px; background: {P[r]}; box-shadow: 1px 1px 2px rgba(0,0,0,0.25); flex-shrink: 0"></span>'
                     f'<span style="font-size: 12px; line-height: 1.2"><strong>{ROLE_CZ[r]}</strong><br><span style="font-family: monospace">{P[r]}</span></span></div>' for r in ROLES)
        brow = ''.join(f'<svg width="{round(sizes[b][0] * 0.6)}" height="{round(sizes[b][1] * 0.6)}" viewBox="0 0 {sizes[b][0]} {sizes[b][1]}" aria-hidden="true"><use href="#{key}-{b}"/></svg>'
                       for b in ('keep', 'stockpile', 'barracks', 'mill', 'woodcutter', 'hovel', 'hunter_lodge'))
        strip = ''.join(f'<span style="width: 52px; height: 52px; background: {P[r]}; box-shadow: 1px 2px 3px rgba(42,31,23,0.3)"></span>' for r in ('SAGE', 'FOREST_G', 'ROCK_G', 'MUSTARD', 'TEAL'))
        sections += f'''
  <div style="display: flex; gap: 36px; align-items: flex-start; padding: 28px 0; border-top: 2px solid #2d2a24">
    <div style="width: 960px; height: 540px; overflow: hidden; position: relative; flex-shrink: 0; border-radius: 4px; box-shadow: 0 4px 14px rgba(0,0,0,0.18)">
      <div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform: scale(0.5); transform-origin: 0 0; background: {P['SAGE']}">
        <svg width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="Mapa: {name}"><use href="#{key}-scene" width="1920" height="1080"/></svg>
        {hud(theme, icon)}
      </div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; min-width: 0">
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 38px; line-height: 1">{name}</h2>
      <p style="margin: 0; font-size: 17px; line-height: 1.4">{why}</p>
      <div style="display: flex; gap: 24px">{acc}</div>
      <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px 12px">{sw}</div>
      <div style="display: flex; gap: 10px; align-items: flex-end; background: {P['SAGE']}; padding: 10px; border-radius: 4px">{brow}</div>
      <div style="display: flex; gap: 12px; align-items: center">{strip}<span style="font-size: 14px; color: #6b6457">tráva, les, skála, pole, voda</span></div>
      <p style="margin: 0; font-size: 14px; color: #6b6457">Kontrast HUD: text {round(c_text, 1)}:1, popisky {round(c_muted, 1)}:1, tlačítko {round(c_btn, 1)}:1.</p>
    </div>
  </div>'''
        print(name, round(c_text, 1), round(c_muted, 1), round(c_btn, 1))
    H = 2500
    body = f'''<svg width="0" height="0" style="position: absolute" aria-hidden="true"><defs>{defs}</defs></svg>
<div style="width: 1920px; box-sizing: border-box; padding: 48px 64px; display: flex; flex-direction: column; font-family: 'Source Sans 3', sans-serif">
  <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 20px; gap: 40px">
    <h1 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 52px; line-height: 1">F Papír: Dvě rodiny + akcenty</h1>
    <p style="margin: 0; max-width: 820px; font-size: 17px; line-height: 1.4; color: #6b6457">Základ zůstává: zelené a teplé šedé. Akcent jen tam, kde nese význam. Slabé místo opraveno hodnotou: střechy o stupeň tmavší (#7b7166), zdi světlejší (#eeeae3), takže budova se od šedozelené země odliší i bez barvy.</p>
  </div>
  {sections}
</div>'''
    root = f'width: 1920px; height: {H}px; position: relative; overflow: hidden; background: #f4efe3; color: #2d2a24'
    open(OUT, 'w', encoding='utf-8').write(page('F Papír: Dvě rodiny + akcenty', root, body, H))
    print('akcenty ok', len(open(OUT).read()) // 1024, 'kB')


if __name__ == '__main__':
    main()
