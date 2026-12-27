# design: vizuální explorace (proud B)

Artefakt (Claude Design, soukromý): https://claude.ai/artifact/Xc2jgsRc5MJBkhb5KkbSY5

Zdroje artefaktu jsou v `canvas/project/` (jeden `.dc.html` na směr, sprity jako SVG symboly s id podle `PLAN.md`).

## Směry

| Slug | Název | V kostce |
|---|---|---|
| `pohadkovy` | A: Pohádkový | teplá knižní ilustrace, měkké tvary, hnědá kontura, pergamenový HUD |
| `flat` | B: Flat siluety (verze 2) | plochý vektor bez kontur, tři tóny, barva střechy podle typu; v2 má o 20 % víc detailu, siluety stejné |
| `rytina` | C: Rytina | dřevořez na pergamenu, inkoustová linka a šrafura, kronikový HUD (nahradil pixel art) |
| `kronika` | D: Kronika | pohádkový a herní: přerostlé střechy, tmavá kontura, tři tóny, barva pána na budovách, HUD z ořechu, mosazi a stuh |

Každý směr má: obrazovku 1920×1080 s HUDem, budovy (keep, stockpile, wheat_farm, mill, woodcutter, hovel, campfire, hunter_lodge) a terén (grass, forest, rock, fertile, water) ve spec rozměrech, paletu, písmo, ikony (wood, stone, apple, wheat, bread, flour, meat, gold), poddaného, lovce a vojáka ve 4 směrech, náhled 0,5× se siluetami a hodnocení.

`hunter_lodge`, `hunter` a `meat` jsou ve hře. `soldier` je jen návrh.

## Doporučení

**D: Kronika.** Má náladu a bohatost hradní budovatelské hry, siluety a čitelnost v 0,5× drží skoro jako flat a stojí na pravidlech, která jdou zapsat (kontura, tři tóny, poměr střecha ku zdi 60 ku 40, barva pána, katalog dílů). Záloha, pokud rozhodne rychlost výroby: B Flat v2.

Rešerše pro směr D (Settlers, AoE II DE, Northgard, Against the Storm, Anno, Foundation, Banished, Manor Lords) je shrnutá přímo v artefaktu, z paměti, bez nové webové rešerše.

## Výběr

Kuba vybral **D: Kronika** (29. 11. 2026).

- Pravidla: `STYLE_GUIDE.md` (paleta, tvary, světlo, písmo Fraunces + Source Sans 3, rozměry, prompt pro generátor).
- Sprity: `kronika/sprites/<id>.svg` (5 terénů, 12 budov, sheety peasant, hunter, soldier, 8 ikon).
- Kontrola: `kronika/preview.html` (otevřít přes Vite server, např. `http://localhost:5181/design/kronika/preview.html`).

## Explorace E a F (30. 11. 2026)

Kuba po hraní: Kronika 2 je slabá, chce posunout dál. Dva nové artboardy ve stejném artefaktu:

- **E: Axonometrie** (`axonometrie.dc.html`): skutečná izometrie 2:1, dlaždice 128×64, budovy se dvěma stěnami. Nejvíc wow, ale chce nový renderer.
- **F: Papírový řez** (`papir.dc.html`): vrstvy papíru se stínem, pohled 3/4 a mřížka 64 px jako teď. Doporučeno: velký skok za malou cenu, jde rovnou do enginu.

Generátory: `explorace/tools/gen_axo.py`, `explorace/tools/gen_papir.py` (zapisují rovnou do `canvas/project/`).

## E2, G, G2 a Srovnání (30. 11. 2026)

- **E2: Axonometrie jednoduchá** (`axonometrie_jednoducha.dc.html`): klidná izometrie ze stavebnice 6 tvarů, 3 tóny na materiál, dveře na jihozápadní straně. Generátor `iso/tools/gen_iso.py` (stavebnice) a `iso/tools/gen_board.py` (artboard). Jen návrh, sprity se neexportují.
- **G: Generativní pixel art** (`pixel.dc.html`): sprity skládané v kódu z pixelové stavebnice a seedů, 16 px na dlaždici ×4, pohled 3/4. Generátor `explorace/tools/gen_pixel.py`.
- **G2: Pixel art axonometrický** (`pixel_iso.dc.html`): stavebnice E2 převedená na izometrické pixely 32×16 ×4. Generátor `explorace/tools/gen_pixel_iso.py`.
- **Srovnání** (`srovnani.dc.html`): tabulka zásahu do enginu, výroby, odhadu práce, výkonu a rizik pro G, E, E2, F a G2 (odhad).

## F palety a G3 (30. 11. 2026)

- **F Papír: palety** (`papir_palety.dc.html`): stejná mapa F ve 4 paletách (současná, Ranní pastel, Večerní inkoust, Dvě rodiny), zrno a stíny beze změny, kontrast HUD spočítaný. Generátor `explorace/tools/gen_papir_palety.py`.
- **G3: Pixel art atmosférický** (`pixel_atmo.dc.html`): jemný generativní pixel (32 px na dlaždici ×2), dithering, květinový šum na loukách, stíny mraků. Obrázky z `explorace/tools/gen_pixel_atmo.py` (PNG jako assety artefaktu), artboard z `gen_pixel_atmo_board.py`. Přidán sloupec do Srovnání.

## Dvě rodiny + akcenty a G4 (30. 11. 2026)

- **F Papír: Dvě rodiny + akcenty** (`papir_akcenty.dc.html`): A + okr #d8a23e, B + modrozelená #3f8a9a, C obojí; vermilion #e0562b jen pro pána nebo rozhraní. Střechy o stupeň tmavší, zdi světlejší. Generátor `explorace/tools/gen_papir_akcenty.py`.
- **G4: Pixel art snový** (`pixel_dream.dc.html`): rampy 5 až 7 odstínů posunuté v tónu, světelné pruhy, stíny mraků, mlha, záře, denní doba (ráno, poledne, noc). Obrázky z `explorace/tools/gen_pixel_dream.py`, artboard z `gen_pixel_dream_board.py`. Přidán sloupec do Srovnání.

## G5 živá mapa (30. 11. 2026)

- **G5: Procedurální pixel art, živá mapa** (`pixel_live.dc.html`): stromy rostlé algoritmem podle ročního období, dlouhé stíny promítnuté ze siluet, cestičky z provozu (vznikají a zarůstají), stopy ve sněhu, částice počasí, rampy v OKLCH; 4 roční období + zimní noc. Obrázky z `explorace/tools/gen_pixel_live.py`, artboard z `gen_pixel_live_board.py`. Přidán sloupec do Srovnání.

Zkušební vzhledy D, E, F (`?play=vzhled:sen|robot|papir`): malované archy v `looks/src/`, `python3 design/looks/build.py` z nich složí `public/looks/` a `src/view/tactics/atlas/`; kreslení je v `src/view/tactics/looks.ts`.
