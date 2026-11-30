"""Builds the G3 artboard (design/canvas/project/pixel_atmo.dc.html) around the PNGs rendered by gen_pixel_atmo.py
and uploaded as artboard assets. Usage: python3 design/explorace/tools/gen_pixel_atmo_board.py
"""
import os
from common import hud, page, swatches
import gen_pixel as G
from gen_pixel_atmo import PAL

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'pixel_atmo.dc.html')
B = {
    'scene': '/_blob/5bfd575f0c6417db849fe3ad123fc7c8', 'half': '/_blob/801315ce5436c2f988f5857364d11a24',
    'hovel': '/_blob/8dcf6e78c5415c98409b0bbbf8e4e47f', 'tree': '/_blob/3f72989845707ccc9adc75b92236fda0', 'keep': '/_blob/abab2fdb6eacff4ee881e264e4ce3290',
    'kit': '/_blob/29b98899e508573fd926fec20a469dca', 'dither': '/_blob/17b9d44364cea87936c7cbcd255b723f', 'terrain': '/_blob/df10f9a0c1673c6b3f18e71353eee45f',
    'units': '/_blob/f3bfaefcbb2d321daa721e14369e1cbd', 'icons': '/_blob/e6ed04ef98e8e9ed57307fe51075cdc5',
    'woodcutter': '/_blob/2119f4b382b9a3de68703c7061f5f92e', 'hunter_lodge': '/_blob/b83045495bb569679dc22dafccb364b2', 'mill': '/_blob/edd7df3ec372fe6595bd965b7bcc03b0',
    'hovel_t': '/_blob/e81df2056fa94b504b18f2cc57222896', 'stockpile': '/_blob/b52632182f1f6948df62cca90b9514d9', 'barracks': '/_blob/68453be24bea018bf03ed7dc0ebb5da4',
}
IMG = 'image-rendering: pixelated; display: block'


def icon(i, size):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">{G.icon(i).svg()}</svg>'


def thumb(b, h=64):
    src = B['hovel_t'] if b == 'hovel' else B[b]
    return f'<img src="{src}" alt="" style="height: {h}px; width: auto; {IMG}">'


def main():
    theme = dict(bar='#fbf6ea', bar_edge='border-bottom: 1px solid #e3dccb', bar_edge_b='border-top: 1px solid #e3dccb', chip='#efe8d8', chip2='#efe8d8',
                 chip_border='', r=8, text='#3e3a44', muted='#6a6470', title='#4f6fb8', good='#3f7a3a', accent='#4f6fb8', on_accent='#ffffff',
                 btn_border='none', card='#ffffff', card_text='#3e3a44', card_border='1px solid #e6dfcf', card_sel='2px solid #4f6fb8',
                 cards=[('woodcutter', 'Dřevorubec', 3, True), ('hunter_lodge', 'Lovec', 5, False), ('mill', 'Mlýn', 20, False), ('hovel', 'Chatrč', 6, False), ('stockpile', 'Sklad', 10, False), ('barracks', 'Kasárna', 30, False)],
                 thumb=thumb, panel='#ffffff', panel_text='#3e3a44', panel_muted='#6a6470', panel_border='box-shadow: 0 8px 24px rgba(60,60,80,0.18)',
                 panel_kicker='Vojsko · 2×2', panel_title='Kasárna', panel_who='3 vojáci na stráži', panel_text_body='Cvičí domobranu z volných lidí. Stojí 2 chleby na vojáka za den.',
                 thumb_bg='#a9cf7b', panel_thumb=thumb('barracks', 84), track='#efe8d8', danger='#b5523f',
                 panel_rows=[('people', 'Vojáci', 60, '#5a7fd0', '3 / 5'), ('bread', 'Chléb', 40, '#e3be63', '4 / 10'), ('smile', 'Výcvik', 70, '#619a5f', '70 %')])
    pal = [(k, v) for k, v in PAL.items()]
    names = {'g0': 'louka 1', 'g1': 'louka 2', 'g2': 'louka 3', 'g3': 'louka 4', 'f0': 'koruna 1', 'f1': 'koruna 2', 'f2': 'koruna 3', 'f3': 'koruna 4',
             'fl_y': 'květ žlutý', 'fl_p': 'květ růžový', 'fl_v': 'květ fialový', 'fl_w': 'květ bílý', 'fl_o': 'květ oranžový', 'fl_b': 'květ modrý',
             's0': 'hlína 1', 's1': 'hlína 2', 'w0': 'obilí 1', 'w1': 'obilí 2', 'st0': 'kámen 1', 'st1': 'kámen 2', 'st2': 'kámen 3', 'wd0': 'dřevo 1', 'wd1': 'dřevo 2',
             'r0': 'korál 1', 'r1': 'korál 2', 'r2': 'korál 3', 'b0': 'břidlice 1', 'b1': 'břidlice 2', 'pl': 'omítka', 'pl0': 'omítka stín',
             'wa0': 'voda 1', 'wa1': 'voda 2', 'wa2': 'voda 3', 'lord': 'barva pána', 'gold': 'zlato', 'skin': 'kůže', 'hair': 'vlasy', 'dark': 'otvory'}
    pal = [(names[k], v) for k, v in PAL.items()]
    Ht = 4000
    body = f'''<div style="position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; background: #a9cf7b">
  <img src="{B['scene']}" alt="Atmosférická pixelová mapa: louky s květy, pevnost, pole, les, skála a voda, přes ni stíny mraků" style="width: 1920px; height: 1088px; {IMG}">
  {hud(theme, icon)}
</div>
<div style="position: absolute; left: 0; top: 1080px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 52px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: 1fr 1.4fr; gap: 56px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #4f6fb8">Explorace G3 · slug pixel_atmo</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 56px; line-height: 1">Pixel art atmosférický</h2>
      <p style="margin: 0; font-size: 19px; line-height: 1.45">Jemný pixel: 32 px na dlaždici, zvětšení ×2 na naši mřížku 64 px, pohled 3/4. Žádné obrysy. Stínování jen uspořádaným ditheringem, louky jako barevný šum s květy, přes mapu plují stíny mraků. Světlá vzdušná paleta s mnoha odstíny, ale pevnými rolemi.</p>
      <p style="margin: 0; font-size: 17px; line-height: 1.45; color: #6a6470">Generativní jako G: stejná stavebnice a seedy, varianty zdarma. Inspirace jen v kvalitách (vzduch, světlo, dithering, květinový šum), žádné převzaté motivy.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 10px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 28px">Paleta: 38 odstínů v 12 rolích</h3>
      <div style="display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px">{swatches(pal, '')}</div>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Pravidla generátoru</h3>
    <div style="display: flex; gap: 40px; align-items: flex-start">
      <img src="{B['kit']}" alt="Díly: zdi z omítky, kamene a dřeva, střechy korál, břidlice, sláma a mech, dveře, okno, kouř, truhlík s květy" style="width: 900px; height: auto; {IMG}">
      <div style="display: flex; flex-direction: column; gap: 10px; font-size: 17px; line-height: 1.45">
        <img src="{B['dither']}" alt="Uspořádaný dithering mezi dvěma tóny" style="width: 384px; height: 96px; {IMG}">
        <p style="margin: 0">Stín = Bayerova matice 4×4: přechod mezi tóny jako mřížka bodů, ne plná plocha. Světlo zleva nahoře, tmavne doprava dolů.</p>
        <p style="margin: 0">Budova = zeď (3 tóny) + střecha (4 typy) + dveře dole uprostřed + okno + 0 až 3 drobnosti (komín s kouřem, truhlík s květy, dříví). Velikosti ±2 px podle seedu.</p>
        <p style="margin: 0">Stín u země je ditherovaný a jen ztmaví to, co leží pod ním, takže sedí na louce i na hlíně.</p>
      </div>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Stejná budova, 8 seedů</h3>
    <img src="{B['hovel']}" alt="Chatrč v osmi variantách" style="width: 894px; height: auto; {IMG}">
    <img src="{B['tree']}" alt="Strom v osmi variantách" style="width: 1086px; height: auto; {IMG}">
    <img src="{B['keep']}" alt="Pevnost v osmi variantách" style="width: 1620px; height: auto; {IMG}">
  </div>

  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Terén bez mřížky</h3>
      <img src="{B['terrain']}" alt="Louka s květy, hranice lesa a stromy" style="width: 800px; height: auto; {IMG}">
      <p style="margin: 0; font-size: 17px; line-height: 1.45">Louka: dva šumy (velké skvrny a jemná zrnitost) převedené ditheringem na 4 zelené, k tomu 1 až 4 % květů v šesti barvách, hustší ve shlucích. Hranice terénů se posouvá podle šumu, takže dlaždice nejsou vidět. Mraky: velký šum nad prahem ztmaví mapu přes řídký dithering.</p>
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Postavy a ikony</h3>
      <img src="{B['units']}" alt="Poddaný a voják ve čtyřech směrech, dva snímky chůze" style="width: 768px; height: auto; {IMG}">
      <p style="margin: 0; font-size: 15px; color: #6a6470">Poddaný (oranžový) a voják (modrý s kopím), směry s, e, n, w, snímek 0 a 1. 16×16 pixelů, ve hře 32×32.</p>
      <img src="{B['icons']}" alt="Ikony dřevo, kámen, jablko, zvěřina, chléb, zlato" style="width: 464px; height: auto; {IMG}">
    </div>
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5× (zvětšení ×1)</h3>
      <img src="{B['half']}" alt="Mapa v polovičním měřítku" style="width: 960px; height: 544px; {IMG}">
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> vysoké. Nejvzdušnější a nejvíc "malebná" ze všech, krajina dýchá a stíny mraků mapu oživí.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> budovy na pestré louce splývají víc než jinde, hlavně malé chatrče. Pomáhá světlá omítka a sytá střecha; v 0,5× jsou budovy malé.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nízká, vše generuje kód. Ladění pravidel ditheringu chce cit.</p>
      <p style="margin: 0"><strong>Implementace:</strong> malý až střední zásah: generátor do textur, dithering, překryv mraků jako jedna pomalu posouvaná textura.</p>
      <p style="margin: 0"><strong>Riziko:</strong> čitelnost budov na pestré louce. Řešení: kolem budov louku zklidnit (méně květů, sešlapaná tráva).</p>
      <p style="margin: 0; color: #6a6470">Obrázky vykreslil generátor v Pythonu (stejná pravidla a seedy jako by měl JS ve hře).</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {Ht}px; position: relative; overflow: hidden; background: #f6f2e8; color: #3e3a44'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace G3: Pixel art atmosférický', root, body, Ht))
    print('g3 board ok')


if __name__ == '__main__':
    main()
