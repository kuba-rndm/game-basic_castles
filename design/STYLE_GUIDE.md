# Style guide: Kronika

> **Starší styl.** Nová grafika je G5 a generuje ji kód v `src/view/procgen/`. Kronika 2 je starší styl jen pro `?style=kronika2`, tenhle dokument platí jen pro ni.

Vizuální jazyk Hradní hry. Hra je původní: nenapodobujeme žádnou existující hru, její assety, UI ani ikony.

Zdroj pravdy pro tvary: `design/kronika/sprites/*.svg`. Kontrola: `design/kronika/preview.html` (otevři přes běžící Vite server, třeba `http://localhost:5181/design/kronika/preview.html`). Artboard: https://claude.ai/artifact/Xc2jgsRc5MJBkhb5KkbSY5 (D: Kronika).

## Kronika 2 (platí jen pro `?style=kronika2`)

Verze 2 posouvá Kroniku blíž klasickým hradním budovatelským hrám: zemitější, těžší, víc zabydlená. Kde se tato sekce liší od zbytku dokumentu, platí tato sekce. Sprity: `kronika2/sprites/`, generátory: `kronika2/tools/` (`buildings.py`, `units.py`, `terrain.py`, `icons.py`, sdílené díly v `lib.py`), kontrola: `kronika2/preview.html` (přes Vite, např. `http://localhost:5181/design/kronika2/preview.html`). Přepnutí hry: `node scripts/use-sprites.mjs kronika2`.

Co se změnilo proti verzi 1:
- **Proporce:** střecha ku zdi asi 45 ku 55 (dřív 60 ku 40). Zdi vyšší a masivnější, kužely a jehlany nižší. Budova stojí na zemi: kamenný sokl, schody, práh.
- **Paleta:** zemitá a mírně tlumená. Barva pána jen jako akcent (korouhev, praporek, štít), nikdy velká plocha.
- **Kontura:** `#3a2a1e` (teplá tmavě hnědá, ne skoro černá). Silueta 1,8 až 2 px u budov 2×2 a 3×3, 1,6 až 1,8 px u 1×1, 0,9 px u postav, 1,3 až 1,4 px u ikon. Uvnitř tenké linky 0,7 až 0,9 px v tmavším odstínu materiálu, ne v barvě kontury.
- **Stín:** světlo zleva nahoře. Pod každou budovou a stromem měkký kontaktní stín (elipsa `#3a2a1e`, průhlednost 0,26) posunutý doprava, u budov navíc vržený klín doprava dolů (průhlednost 0,16). Pod okapem pruh stínu na zdi (0,22).
- **Detail:** asi o 30 % víc. Kamenné řady a spáry, řady šindelů, tašek a tahy slámy, prkna a trámy, a drobnosti: sudy, pytle, bedny, hranice dřeva, vozíky, ploty, nářadí, kouř. Pořád max 4 drobnosti na dlaždici navíc k materiálu a silueta musí projít testem v 0,5×.
- **Postavy:** poměr hlavy k tělu asi 1 ku 4 (hlava 6,6 px), tlumené oblečení, chůze: snímek 0 stoj, 1 krok, 2 přenos váhy (tělo o 0,5 px výš), 3 druhý krok; ruce se kývají proti nohám.
- **Terén:** malířštější v rámci plochého SVG. Tráva má 2 až 3 tóny skvrn, stébla a hlínu. Les je hustá koruna z rozházené mřížky 3×3 korun plus pár navíc nad tmavým podrostem. Skála jsou šedé balvany s lišejníkem. Úrodná půda má brázdy různé hloubky, ve všech variantách na stejných řádcích. Voda je hlubší modrozelená s měkkými odlesky, bez pruhů. Každý terén má základ a varianty `_v1` až `_v3`, nic nepřesahuje okraj dlaždice.

### Paleta Kronika 2

| Role | Hex |
|---|---|
| Kontura | `#3a2a1e` |
| Kámen: základ / světlo / stín / spára | `#b5a88f` / `#cbbfa6` / `#8e836e` / `#7f7462` |
| Tmavý kámen (sokl, rámy) | `#968b77` / `#ab9f89` / `#776d5c` |
| Trám, prkna: základ / světlo / stín / linka | `#7a5a3c` / `#94714d` / `#5a412b` / `#4c3725` |
| Omítka | `#d6c8a5` / `#e3d7b8` / `#b6a682` |
| Sláma | `#b28d4c` / `#c8a764` / `#8a6b35`, tahy `#7a5c2c` |
| Šindel | `#6d5038` / `#86654a` / `#4e3828` |
| Břidlice (pevnost) | `#58626b` / `#717c86` / `#3f474f` |
| Taška (pekárna) | `#97503a` / `#ae654d` / `#723a28` |
| Mech (lovecká chata) | `#5d6a3b` / `#72804a` / `#465030` |
| Barva pána / zlato (jen akcent) | `#2f4a7d` / `#c49a3e` |
| Světlo v okně / oheň | `#e9b25a` / `#d9692e`, `#f0c04f` |
| Tráva: základ / světlá / tmavá skvrna / stéblo / hlína | `#7f8f52` / `#8a9a5c` / `#72824a` / `#5f6e3c` / `#8b7652` |
| Les: podrost / koruna / světlo / stín | `#3d4f2e` / `#4a6236` / `#5f7843` / `#34472a` |
| Skála: zem / balvan / světlo / stín / lišejník | `#8a867a` / `#a29d91` / `#bbb6a9` / `#78746b` / `#8d9858` |
| Úrodná: půda / hřbet / světlo / brázda | `#73512f` / `#8b6440` / `#a07650` / `#553a22` |
| Voda: základ / hloubka / mělčina / odlesk | `#2e5f6a` / `#29545e` / `#346a75` / `#5f979b`, `#a9cfc8` |
| Poddaný / lovec / voják | `#8b5b3e` / `#56633a` / `#9a8b6b` s tabardem `#2f4a7d` |

Prompt pro generátor (sekce níže) platí s těmito úpravami: místo "oversized roof (about 60%)" piš "roof about 45% of the height, solid stone or timber walls", obrys "soft dark warm brown outline (#3a2a1e), heavier on the silhouette, thin or none inside", a přidej "cast shadow to the lower right, lived-in props (barrels, sacks, woodpiles, fences)".

## V kostce
- Hutná herní ilustrace, ne kostým a ne realismus.
- Velké střechy, krátké zdi.
- Tmavá hnědá kontura, tři tóny, světlo zleva nahoře.
- Syté budovy na tlumené zemi.
- Barva pána (modrá a zlatá) na každé budově hráče.

## Paleta

| Role | Hex |
|---|---|
| Kontura | `#2b1d14` |
| Tráva / světlá skvrna / stéblo | `#8fa257` / `#9db063` / `#6a7c38` |
| Les: koruna / světlo / stín / půda | `#3e6b35` / `#5f9142` / `#2c4f28` / `#5f7340` |
| Úrodná půda: hřbet / rýha / světlo | `#a07444` / `#6b4a27` / `#b98a55` |
| Skála: základ / světlo / stín / zem | `#9d978a` / `#c4bdaf` / `#6f6a60` / `#8d8a80` |
| Voda / pruh / odlesk | `#3f7f95` / `#4a8ea4` / `#cfe8ee` |
| Kamenná zeď: základ / světlo / stín / spáry | `#c9bca2` / `#ded3bd` / `#a89a80` / `#8f8068` |
| Dřevo, trám: základ / světlo / stín / tmavé | `#8f5f36` / `#b07a47` / `#6b4428` / `#4a2e1a` |
| Sláma: základ / světlo / stín | `#d8a948` / `#ecc466` / `#b5852f` |
| Břidlice (jen pevnost): základ / světlo / stín | `#3d4f7a` / `#5068a0` / `#2c3a5c` |
| Taška (mlýn, pekárna): základ / světlo / stín | `#a8412d` / `#c75a3f` / `#7f2f20` |
| Barva pána / zlato | `#2d4a8a` / `#e3b04b` |
| Světlo v okně / oheň | `#f2b84b` / `#e8702f`, `#f7d35a` |
| Poddaný / lovec / voják | `#b8562f` / `#4f6b34` / `#2d4a8a` |
| HUD: ořech / mosaz / pergamen / text na tmavé | `#3b2618` / `#c8963e` / `#ecdcb6` / `#f3e3c0` |

Nové barvy jen se zápisem sem.

## Tvary
- Střecha zabírá asi 60 % výšky budovy, zeď 40 %.
- Dveře vždy na jižní straně, dole uprostřed footprintu. Poddaní vcházejí z dlaždice pod budovou.
- Každá budova má jeden nápadný znak siluety: kužely pevnosti, kříž lopatek mlýna, komín a pec pekárny, nožičky sýpky, jeřáb lomu, kulaté koruny sadu, parohy lovce.
- Rohy: střechy ostré, zdi rovné, kulaté jen věže, kameny a koruny stromů.
- Detail roste jen tak velký, aby ho kontura udržela. Max 4 drobné detaily (okno, sud, pytel, korouhev) na dlaždici.
- Test: budova musí jít poznat jako jednobarevná silueta v 0,5×.

### Kontura
| Velikost | Vnější | Vnitřní |
|---|---|---|
| Budova 3×3 a 2×2 | 2,5 až 3 px | 1,2 až 1,6 px |
| Budova 1×1 | 2 až 2,6 px | 1,2 až 1,6 px |
| Postava 24×32 | 1,1 až 1,4 px | 0,8 až 1 px |
| Ikona 32×32 | 1,6 až 1,8 px | 1,2 px |

Kontura je vždy `#2b1d14`, nikdy čistá černá.

## Světlo a stín
- Světlo zleva nahoře.
- Tři tóny na plochu: světlý pruh vlevo, základ, stín vpravo.
- Stín pod budovou: elipsa `#2b1d14`, průhlednost 0,25 až 0,3, dole u paty.
- Bez přechodů, bez lesku, bez měkkých stínů.

## Barva pána
- Modrá `#2d4a8a` se zlatou `#e3b04b`.
- Na každé budově hráče jedna věc v barvě pána: korouhev, praporek, látka.
- Voják nosí barvu pána. Poddaný a lovec ne.
- V HUDu: stuha s názvem panelu, logo v liště.

## Terén
- Dlaždice 64×64, musí navazovat bez švu, bez rámečku.
- Nic nepřesahuje okraj dlaždice, nebo pokračuje přesně na protější straně.
- Tlumené barvy, nižší kontrast než budovy.
- Kontura jen na objektech (stromy, kameny), ne na ploše.
- Každý terén má 3 varianty (`<id>_v1..v3.svg`), hra je střídá podle pozice, aby nebyla vidět mřížka. Varianty generuje `kronika/tools/terrain_variants.py`: stejné díly, jiné rozmístění, nikdy zrcadlené (světlo zůstává zleva shora).
- Žádný pruh přes celou šířku dlaždice (kromě brázd na poli), jinak vzniknou pruhy po 64 px.
- Tráva, les a skála: dlaždice jsou jen skoro jednolitá půda. Stromy, keře, balvany, trsy a barevné skvrny jsou samostatné sprity `decal_*` (generuje `kronika2/tools/decals.py`) a hra je rozhazuje volně mimo mřížku, smí přesahovat okraje. Na loukách vedle lesa a skály přidává keře, stromky a kamení, aby hranice nebyly rovné.

## Postavy
- Rámeček 24×32, nohy kolem y = 29, kotva (0,5; 0,9).
- Velká hlava, krátké tělo, kontura, tři tóny na oblečení.
- Každá role má jednu barvu oděvu a jeden znak: lovec zelená kápě a luk, voják přilba, kopí a štít.
- Nesené zboží = ikona suroviny nad hlavou, žádné extra sprity.
- Západ je zrcadlo východu.

## Ikony
- 32×32, objekt vyplňuje asi 26×26 px.
- Kontura 1,6 až 1,8 px, tři tóny, světlo zleva nahoře.
- Bez podkladu. V HUDu leží na tmavé ploše, v panelu na pergamenu: musí fungovat na obou.

## Písmo

| Role | Písmo | Řez | Velikost |
|---|---|---|---|
| Nadpis panelu, stuha | Fraunces | 700 | 22 až 30 px |
| Čísla v horní liště | Source Sans 3, tabulkové číslice | 700 | 21 až 24 px |
| Popisky (tlačítka, názvy surovin) | Source Sans 3 | 600 | 15 až 17 px |
| Text v panelu | Source Sans 3 | 400 | 16 až 17 px, řádkování 1,35 |

- Čísla vždy `font-variant-numeric: tabular-nums`, ať neskáčou.
- Balíčky: `@fontsource-variable/fraunces`, `@fontsource-variable/source-sans-3`. Obě OFL, plná čeština.
- Alternativy, které neprošly: Young Serif + Inter (hravější, ale Inter je chladný), Newsreader + Figtree (knižní, nadpis v malé velikosti slábne).

## Rozměry a kotvy

| Druh | Plátno | Kotva |
|---|---|---|
| Terén | 64×64 | (0, 0) |
| Budova N×N | N×64 široká, N×64 + 64 vysoká | dole uprostřed (0,5; 1) |
| Postava | sheet 96×128: 4 snímky × řádky s, w, e, n; snímek 24×32 | (0,5; 0,9) |
| Ikona | 32×32 | střed |

Budovy: keep, stockpile, orchard, wheat_farm 3×3 (192×256); granary, quarry, mill, bakery 2×2 (128×192); woodcutter, hunter_lodge, hovel, campfire 1×1 (64×128).

SVG pravidla: `width`, `height` a `viewBox` přesně podle tabulky. Bez externích odkazů, bez písma, bez `<use>`, bez `url()`.

## Dělej a nedělej

Dělej:
- dveře dole uprostřed
- jednu barvu pána na budově
- světlo zleva, tři tóny, tmavou konturu
- kontrolu v `preview.html` v 1× a 0,5×

Nedělej:
- přechody, lesky, měkké stíny, fotorealistické textury
- čistou černou konturu
- nové barvy mimo paletu bez zápisu
- středověký kostým v písmu (gotika, ozdobné iniciály v UI)
- cokoliv, co připomíná konkrétní existující hru

## Prompt pro generátor obrázků

Výstup generátoru je jen podklad: finální sprite se vždy překreslí do SVG podle těchto pravidel.

```
Original 2D game asset for a medieval economy game, top-down view with a slight 3/4 tilt.
Subject: {SUBJECT}, sized for a {WIDTH}x{HEIGHT} px canvas, footprint {N}x{N} tiles of 64 px,
anchored at the bottom centre, door facing the viewer at the bottom centre.
Style: crafted storybook game illustration with clean vector shapes; oversized roof (about 60% of the height),
short walls; dark umber outline (#2b1d14), thicker outside than inside; flat cel shading with exactly three tones per surface,
light from the top left; small soft ellipse shadow under the base; saturated building colours on a muted olive ground.
Include one small pennant or cloth in deep blue #2d4a8a with gold #e3b04b.
Palette limited to: #2b1d14, #c9bca2, #8f5f36, #d8a948, #3d4f7a, #a8412d, #2d4a8a, #e3b04b, #8fa257, #3e6b35.
Readable as a single-colour silhouette at half size. Isolated on a transparent background, no text, no frame.
```

Negativní prompt:
```
photorealism, 3D render, gradients, glossy highlights, soft drop shadows, bloom, noise texture, painterly brush strokes,
pixel art, pure black outlines, isometric diamond grid, text, letters, logo, watermark, frame, UI elements,
gothic lettering, imitation of any existing game, its characters, buildings, icons or interface
```
