"""Builds the G4 artboard (design/canvas/project/pixel_dream.dc.html) around PNGs from gen_pixel_dream.py.
Usage: python3 design/explorace/tools/gen_pixel_dream_board.py
"""
import os
from common import hud, page
import gen_pixel_atmo_board as G3
from gen_pixel_dream import RAMP

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'pixel_dream.dc.html')
B = {'morning': '/_blob/fc315629b0c2dacc41b3303fe32d9a90', 'noon': '/_blob/79e736f6f198e2cf9e5c534813c64695', 'night': '/_blob/8b74a2d1032236101ac50c62b2b70f99',
     'half': '/_blob/89752d44dfa4ac857fa13ad0b03456c7', 'hovel': '/_blob/5bd80e4ae9367a4bb033e7a93f0db4db', 'tree': '/_blob/b072229408d0f6e48e032d38aa7836b0',
     'keep': '/_blob/a4e88adfd3d3598aacc096326ad0692f', 'light': '/_blob/c8895172d5903bb969099b6d94111f81', 'units': '/_blob/045a5828ecf2136287c27763c548398c'}
IMG = 'image-rendering: pixelated; display: block'
NAMES = {'grass': 'Louka', 'crown': 'Koruna', 'soil': 'Hlína', 'wheat': 'Obilí, sláma', 'wall': 'Omítka', 'wood': 'Dřevo', 'red': 'Červená střecha',
         'slate': 'Břidlice', 'moss': 'Mech', 'water': 'Voda', 'stone': 'Kámen', 'path': 'Cesta'}


def hexs(c):
    return '#%02x%02x%02x' % c


def theme(night=False):
    t = dict(G3.__dict__.get('_theme_cache', {}))
    base = dict(bar='#fbf6ea', bar_edge='border-bottom: 1px solid #e3dccb', bar_edge_b='border-top: 1px solid #e3dccb', chip='#efe8d8', chip2='#efe8d8',
                chip_border='', r=8, text='#3e3a44', muted='#625c68', title='#4f6fb8', good='#3f7a3a', accent='#4f6fb8', on_accent='#ffffff',
                btn_border='none', card='#ffffff', card_text='#3e3a44', card_border='1px solid #e6dfcf', card_sel='2px solid #4f6fb8',
                cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                thumb=G3.thumb, panel='#ffffff', panel_text='#3e3a44', panel_muted='#625c68', panel_border='box-shadow: 0 8px 24px rgba(60,60,80,0.18)',
                panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                thumb_bg='#83cd45', panel_thumb=G3.thumb('barracks', 84), track='#efe8d8', danger='#b5523f',
                panel_rows=[('people', 'Vojáci', 60, '#3f6fe0', '3 / 5'), ('bread', 'Chléb', 40, '#e6bd48', '4 / 10'), ('smile', 'Výcvik', 70, '#4fb04b', '70 %')])
    if night:
        base.update(bar='rgba(16,22,44,0.94)', bar_edge='border-bottom: 1px solid #2c3660', bar_edge_b='border-top: 1px solid #2c3660', chip='#1f2850', chip2='#e9e4f2',
                    text='#eef0fa', muted='#b2b8d6', title='#ffd27a', good='#b8f07a', accent='#ffd27a', on_accent='#1a2040', card='#e9e4f2', card_text='#1a2040',
                    card_border='1px solid #c9c2dc', card_sel='2px solid #ffd27a', panel='#e9e4f2', panel_text='#1a2040', panel_muted='#4a4f6a', thumb_bg='#2c3a6a')
    return base


def screen(src, night=False, label=''):
    return f'''<div style="position: relative; width: 1920px; height: 1080px; overflow: hidden">
  <img src="{src}" alt="{label}" style="width: 1920px; height: 1088px; {IMG}">
  {hud(theme(night), G3.icon)}
</div>'''


def main():
    ramps = ''.join(f'<div style="display: flex; align-items: center; gap: 10px"><span style="width: 130px; font-size: 15px; font-weight: 700">{NAMES[k]}</span>'
                    + ''.join(f'<span title="{hexs(c)}" style="width: 44px; height: 30px; background: {hexs(c)}"></span>' for c in v)
                    + f'<span style="font-size: 12px; font-family: monospace; color: #6a6470">{" ".join(hexs(c) for c in v)}</span></div>'
                    for k, v in RAMP.items() if k not in ('thatch',))
    Ht = 6300
    body = f'''<div style="position: absolute; left: 0; top: 0">{screen(B['morning'], False, 'Ráno: zlaté světlo, světelné pruhy a mlha')}</div>
<div style="position: absolute; left: 0; top: 1080px">{screen(B['noon'], False, 'Poledne: jasné barvy, světelné pruhy a stíny mraků')}</div>
<div style="position: absolute; left: 0; top: 2160px">{screen(B['night'], True, 'Noc: tmavě modrá, svítící okna a lucerny, louka v měsíčním světle, světlušky')}</div>
<div style="position: absolute; left: 0; top: 3240px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 48px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: 1fr 1.5fr; gap: 56px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #4f6fb8">Explorace G4 · slug pixel_dream</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">Pixel art snový</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Snovost dělá světlo a barva, ne detail. Stejná stavebnice jako G3, ale rampy o 5 až 7 odstínech posunuté v tónu: stíny do modré a fialové, světla do teplé žluté. Světlo je součást mapy: šikmé světelné pruhy, stíny mraků, mlha, záře kolem oken a luceren. Tři denní doby té samé mapy nahoře: ráno, poledne, noc.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6a6470">Čitelnost budov: kolem nich klidnější sešlapaná tráva (měkký přechod ditheringem, bez květů) a teplý okraj světla na střeše.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 8px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Rampy posunuté v tónu</h3>
      {ramps}
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Světelné vrstvy (stejný výřez: poledne, ráno, noc, bez vrstev)</h3>
    <img src="{B['light']}" alt="Stejný výřez mapy ve třech denních dobách a bez světelných vrstev" style="width: 1620px; height: auto; {IMG}">
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; font-size: 16px; line-height: 1.45">
      <p style="margin: 0"><strong>Světelné pruhy:</strong> šikmé pásy, které se pomalu posouvají. Teplé zesvětlení přes řídký dithering.</p>
      <p style="margin: 0"><strong>Stíny mraků:</strong> velký šum nad prahem, chladné ztmavení do modré, pluje přes mapu.</p>
      <p style="margin: 0"><strong>Ráno:</strong> teplý nádech, stíny do fialové, řídká mlha nad loukou a delší světelné pruhy.</p>
      <p style="margin: 0"><strong>Noc:</strong> tmavě modrý filtr, kužel měsíčního světla rozsvítí louku do žlutozelené, okna a dveře mají teplou záři, světlušky.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stejná budova, 8 seedů (poledne)</h3>
    <img src="{B['hovel']}" alt="Chatrč v osmi variantách" style="width: 894px; height: auto; {IMG}">
    <img src="{B['tree']}" alt="Strom v osmi variantách" style="width: 1086px; height: auto; {IMG}">
    <img src="{B['keep']}" alt="Pevnost v osmi variantách" style="width: 1620px; height: auto; {IMG}">
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5× (poledne)</h3>
      <img src="{B['half']}" alt="Mapa v polovičním měřítku" style="width: 960px; height: 544px; {IMG}">
      <h3 style="margin: 12px 0 0; font-family: Fraunces, serif; font-size: 24px">Postavy (4 směry, 2 snímky)</h3>
      <img src="{B['units']}" alt="Poddaný a voják ve čtyřech směrech" style="width: 768px; height: auto; {IMG}">
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> nejvyšší z pixelových směrů. Syté zelené, tyrkysová voda, světlo a denní doba dávají mapě náladu a život.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> ve dne dobrá díky klidné trávě kolem budov a okraji světla na střechách. V noci slabší: budovy drží hlavně svítící okna, terén mimo měsíční kužel splývá.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nízká, kód. Ladění ramp a vrstev chce cit, ale pravidla jsou krátká.</p>
      <p style="margin: 0"><strong>Implementace:</strong> střední: generátor, dithering, světelné vrstvy jako posunované textury nad mapou, denní doba jako barevný filtr a seznam zdrojů světla.</p>
      <p style="margin: 0"><strong>Riziko:</strong> čitelnost v noci a výkon světelných vrstev. Noc lze zkrátit nebo zesvětlit, vrstvy počítat v nižším rozlišení.</p>
      <p style="margin: 0; color: #6a6470">Obrázky vykreslil generátor v Pythonu (stejná pravidla a seedy, jaké by měl JS ve hře). HUD ikony a náhledy budov jsou z G3.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {Ht}px; position: relative; overflow: hidden; background: #f6f2e8; color: #3e3a44'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace G4: Pixel art snový', root, body, Ht))
    print('g4 board ok')


if __name__ == '__main__':
    main()
