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
