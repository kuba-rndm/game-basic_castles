"""Builds the G5 artboard (design/canvas/project/pixel_live.dc.html) around PNGs from gen_pixel_live.py.
Usage: python3 design/explorace/tools/gen_pixel_live_board.py
"""
import os
from common import page
import gen_pixel_dream_board as G4
from gen_pixel_live import R

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'pixel_live.dc.html')
B = {'spring': '/_blob/d69c312af042626b6072b6f7ac5a201f', 'summer': '/_blob/6a0a7183e56720ded3096b2bfc97d2e1', 'autumn': '/_blob/6ca4d59ad63b45113e0818557917e2c8',
     'winter': '/_blob/deb88445ef7873d6d90d1385299b3c3b', 'night': '/_blob/866fc8490b1525d319285bef7fc27153', 'half': '/_blob/e089b9d00eb4795c31785ae01c9cc74f',
     't_spring': '/_blob/18c5b67a3760e6971155343d911ce65c', 't_summer': '/_blob/6ebaf36536c3d9bc0b88bf1ccece5e38', 't_autumn': '/_blob/cc28e6d2438520416847de3c411adca9',
     't_winter': '/_blob/44bb26d00504440b8961f1c270158d02', 'hovel': '/_blob/921228ceb007985867a1dab4bd38aaf7', 'keep': '/_blob/1c97bea8ffeec20baa1cc325b34642ff',
     'path': '/_blob/a1b7242fdaef5692452971b1b44d2788', 'systems': '/_blob/28db932280e92ca6026d081d3d67bad9', 'units': '/_blob/966ae354102a1a0ff92dbb56e379d00b'}
IMG = 'image-rendering: pixelated; display: block'
NAMES = {'grass_spring': 'Tráva jaro', 'grass_summer': 'Tráva léto', 'grass_autumn': 'Tráva podzim', 'snow': 'Sníh', 'leaf_spring': 'Listí jaro', 'blossom': 'Květy',
         'leaf_summer': 'Listí léto', 'leaf_autumn': 'Listí podzim', 'conifer': 'Jehličí', 'bark': 'Kůra', 'water': 'Voda', 'ice': 'Led', 'path': 'Cestička',
         'path_snow': 'Ušlapaný sníh', 'stone': 'Kámen'}
LINKS = [('TU Delft: procedurální texturování pro pixel art (diplomová práce)', 'https://repository.tudelft.nl/file/File_08448c65-f780-421c-8c7b-f2d9a64b6631'),
         ('Procedurální pixel art tilemapy', 'https://dev.to/jhmciberman/procedural-pixel-art-tilemaps-57e2'),
         ('Slynyrd: palety a posun odstínu', 'https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes'),
         ('Slime Rancher 2: buffer interakcí pro stopy ve sněhu', 'https://gamedeveloper.com/design/slime-rancher-2-snow-particle-effects'),
         ('Dynamická 2D tráva se šlapáním', 'https://jomoho.itch.io/dynamic-2d-grass')]


def hexs(c):
    return '#%02x%02x%02x' % c


def main():
    shots = [('spring', 'Jaro: rozkvetlé stromy, pyl ve vzduchu, ranní dlouhé stíny', False), ('summer', 'Léto: plné koruny, krátké polední stíny, světelné tečky', False),
             ('autumn', 'Podzim: oranžové koruny, padající listí, stíny odpoledne', False), ('winter', 'Zima: holé větve se sněhem, velmi dlouhé stíny, stopy ve sněhu, sněžení', False),
             ('night', 'Zimní noc: teplá okna a lucerny, sníh, tmavě modrá', True)]
    screens = ''.join(f'<div style="position: absolute; left: 0; top: {i * 1080}px">{G4.screen(B[k], night, label)}</div>' for i, (k, label, night) in enumerate(shots))
    ramps = ''.join(f'<div style="display: flex; align-items: center; gap: 8px"><span style="width: 130px; font-size: 14px; font-weight: 700">{NAMES[k]}</span>'
                    + ''.join(f'<span style="width: 36px; height: 24px; background: {hexs(c)}"></span>' for c in v)
                    + f'<span style="font-size: 11px; font-family: monospace; color: #6a6470">{" ".join(hexs(c) for c in v)}</span></div>' for k, v in R.items())
    links = ''.join(f'<li><a href="{u}">{t}</a></li>' for t, u in LINKS)
    top = 5 * 1080
    Ht = top + 4500
    body = f'''{screens}
<div style="position: absolute; left: 0; top: {top}px; width: 1920px; box-sizing: border-box; padding: 64px 80px; display: flex; flex-direction: column; gap: 48px; font-family: 'Source Sans 3', sans-serif">
  <div style="display: grid; grid-template-columns: 1fr 1.6fr; gap: 56px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <p style="margin: 0; font-weight: 700; font-size: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: #4f6fb8">Explorace G5 · slug pixel_live</p>
      <h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 52px; line-height: 1">Procedurální pixel art: živá mapa</h2>
      <p style="margin: 0; font-size: 18px; line-height: 1.45">Všechno je kód. Stromy rostou algoritmem a mění se s ročním obdobím. Stíny od nízkého slunce se promítají ze skutečné siluety stromů a budov a jejich délka a směr sledují denní dobu. Cestičky vznikají tam, kudy lidé chodí, a když se nepoužívají, zarostou. Ve sněhu zůstávají stopy, které se zase zasypou. Počasí jsou částice.</p>
      <p style="margin: 0; font-size: 16px; line-height: 1.45; color: #6a6470">Rampy v OKLCH: rovnoměrné kroky světlosti, stíny chladné, světla teplá. 32 px na dlaždici ×2, bez obrysů. Ušlapaná zem kolem budov není ručně: dělá ji systém cestiček, a tím budovy oddělí od živé louky.</p>
      <div style="display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; background: #ffffff; border-radius: 10px; border: 1px solid #e6dfcf">
        <strong style="font-size: 16px">Rešerše</strong>
        <ul style="margin: 0; padding-left: 18px; font-size: 15px; line-height: 1.6">{links}</ul>
      </div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 6px">
      <h3 style="margin: 0 0 6px; font-family: Fraunces, serif; font-size: 26px">Rampy (OKLCH, posun odstínu)</h3>
      {ramps}
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Generativní systémy</h3>
    <img src="{B['systems']}" alt="Růst stromu po úrovních větvení a stín promítnutý ze siluety stromu" style="width: 1638px; height: auto; {IMG}">
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; font-size: 16px; line-height: 1.45">
      <p style="margin: 0"><strong>Růst stromů:</strong> kmen, z každého uzlu 2 až 3 větve, úhel ±20 až 37°, délka ×0,66 až 0,78, 4 úrovně. Na koncích větví roční období: jaro květy a světlé listí, léto plné koruny, podzim řídké oranžové koruny a listí pod stromem, zima holé větve se sněhem na horní straně. Jehličnany vrstvené, v zimě pruhy sněhu.</p>
      <p style="margin: 0"><strong>Stíny:</strong> každý pixel nad patou objektu se posune po vektoru slunce o svou výšku. Ráno a večer dlouhé, v poledne krátké, v zimě nejdelší. Stín je chladný odstín přimíchaný do země, takže sedí na trávě i na sněhu.</p>
      <p style="margin: 0"><strong>Cestičky:</strong> každý průchod přidá opotřebení v pásu kolem trasy (s náhodným rozptylem), zem se mění na ušlapanou hlínu nebo sníh. Bez provozu opotřebení klesá o 20 % za krok a tráva se vrací. Stopy ve sněhu blednou podle stáří.</p>
      <p style="margin: 0"><strong>Částice:</strong> jaro pyl, léto světelné tečky (a déšť při deštivém létě), podzim padající listí, zima sněžení. Noc: tmavě modrý filtr a teplá záře kolem oken a dveří.</p>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Cestička vzniká a zarůstá</h3>
    <img src="{B['path']}" alt="Šest snímků: tráva, první průchody, vyšlapaná cesta, plná cesta, pak zarůstání zpět" style="width: 1616px; height: auto; {IMG}">
    <p style="margin: 0; font-size: 15px; color: #6a6470">0, 8, 24 a 60 průchodů, potom bez provozu 6 a 14 kroků.</p>
  </div>

  <div style="display: flex; flex-direction: column; gap: 12px">
    <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Seedy: strom ve 4 obdobích, chatrč, pevnost</h3>
    <img src="{B['t_spring']}" alt="Stromy na jaře, 8 seedů" style="width: 1278px; height: auto; {IMG}">
    <img src="{B['t_summer']}" alt="Stromy v létě, 8 seedů" style="width: 1278px; height: auto; {IMG}">
    <img src="{B['t_autumn']}" alt="Stromy na podzim, 8 seedů" style="width: 1278px; height: auto; {IMG}">
    <img src="{B['t_winter']}" alt="Stromy v zimě, 8 seedů" style="width: 1278px; height: auto; {IMG}">
    <img src="{B['hovel']}" alt="Chatrč, 8 seedů ve střídajících se obdobích" style="width: 894px; height: auto; {IMG}">
    <img src="{B['keep']}" alt="Pevnost, 8 seedů ve střídajících se obdobích" style="width: 1620px; height: auto; {IMG}">
  </div>

  <div style="display: flex; gap: 48px">
    <div style="display: flex; flex-direction: column; gap: 12px">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Oddálení 0,5× (léto)</h3>
      <img src="{B['half']}" alt="Mapa v polovičním měřítku" style="width: 960px; height: 544px; {IMG}">
      <h3 style="margin: 12px 0 0; font-family: Fraunces, serif; font-size: 24px">Postavy (4 směry, 2 snímky)</h3>
      <img src="{B['units']}" alt="Poddaný a voják" style="width: 768px; height: auto; {IMG}">
    </div>
    <div style="display: flex; flex-direction: column; gap: 14px; flex-grow: 1; font-size: 18px; line-height: 1.45">
      <h3 style="margin: 0; font-family: Fraunces, serif; font-size: 30px">Hodnocení</h3>
      <p style="margin: 0"><strong>Wow:</strong> nejvyšší. Mapa se mění s hrou: roční období, cesty podle provozu, stopy, stíny podle slunce. Každá hra vypadá jinak.</p>
      <p style="margin: 0"><strong>Čitelnost:</strong> dobrá. Ušlapaná zem z cestiček budovy přirozeně orámuje. Slabší místa: zasněžená pole a sklad v zimě splývají se sněhem, v noci drží budovy hlavně okna.</p>
      <p style="margin: 0"><strong>Cena assetů:</strong> nízká, vše je pravidlo. Nejvíc ladění chtějí růst stromů a rampy.</p>
      <p style="margin: 0"><strong>Implementace:</strong> střední až velká: generátor stromů a budov, mapa opotřebení (cestičky), částice počasí, stíny od nízkého slunce (přepočet při změně denní doby, ne každý snímek).</p>
      <p style="margin: 0"><strong>Riziko:</strong> výkon a čitelnost budov na živé mapě. Stíny a opotřebení počítat v nízkém rozlišení a jen při změně.</p>
      <p style="margin: 0; color: #6a6470">Obrázky vykreslil generátor v Pythonu (stejná pravidla jako by měl JS ve hře). Budovy a postavy převzaty z G4 a obarveny podle období. Inspirace z procedurálních zimních scén jen v principech, nic převzatého.</p>
    </div>
  </div>
</div>'''
    root = f'width: 1920px; height: {Ht}px; position: relative; overflow: hidden; background: #f6f2e8; color: #3e3a44'
    open(OUT, 'w', encoding='utf-8').write(page('Explorace G5: Procedurální pixel art, živá mapa', root, body, Ht))
    print('g5 board ok', Ht)


if __name__ == '__main__':
    main()
