# Hradní hra (pracovní název)

2D budovatelská hra v prohlížeči: středověká ekonomika, výrobní řetězce, poddaní fyzicky nosí zboží, oblíbenost pána. Jen ekonomika, bez boje. Originální názvy, grafika i UI. Plán a datový model: [PLAN.md](PLAN.md).

## Spuštění
```bash
npm install
npm run dev        # http://localhost:5181, mapa náhodná, pevná přes ?seed=1234
npm test           # testy simulace (Vitest)
npm run build      # typecheck + produkční build do dist/
```
Ovládání: WASD nebo tažení myší posouvá, kolečko zoomuje, klik na budovu otevře panel, pravé tlačítko nebo Esc ruší stavbu, mezerník pauza. Daně a příděly jsou v panelu pevnosti.

## Hratelná verze online
Soukromý Claude artefakt (sdílí se přes Share): https://claude.ai/artifact/B6V6ogMjKozHWBvZHcnhzK
Aktualizace: `npm run build`, pak publikovat `dist/index.html` se soubory z `dist/assets/` do stejného artefaktu (GitHub Pages pro soukromé repo tarif neumožňuje).

## Architektura
- `src/sim/` čistý TypeScript bez Phaseru. Tick 10/s, seedovaný RNG, celý stav je JSON (`Simulation.toJSON/fromJSON`).
- `src/view/` Phaser 4 scény a HTML HUD. Jen čte stav a posílá příkazy (`build`, `demolish`, `setTax`, `setRations`).
- `src/config/` data: budovy, suroviny, terén, **všechna balanční čísla v `balance.ts`**, texty ve hře v `strings.cs.ts`.

## Jak přidat budovu
1. `src/config/buildings.ts`: přidej id do `BUILDING_IDS` a záznam do `BUILDINGS` (rozměr, pravidla umístění, `job` nebo `storage`).
2. `src/config/balance.ts`: cena v `cost`, u výroby čísla v `jobs` (časy v ticích, výstup, vstup).
3. `src/config/strings.cs.ts`: název a popis.
4. `assets/manifest.json`: záznam se stejným id (`kind: "building"`, `w = dlaždice × 64`, `h = dlaždice × 64 + max 64`, `anchor [0.5, 1]`). Bez souboru se vygeneruje placeholder.

Výrobní budova typu `produce` s `input` si vstup nechá přivézt od výrobce, nebo si pro něj dojde do skladu. Typ `gather` chodí sbírat do terénu (dřevorubec).

## Jak vyměnit sprite
Celý grafický směr najednou: `node scripts/use-sprites.mjs kronika` (vezme `design/kronika/sprites/<id>.svg`, zkontroluje rozměry, chybějící nechá jako placeholder; `none` vrátí placeholdery). Aktuálně je zapojená Kronika 2 (`kronika2`), pravidla stylu v [design/STYLE_GUIDE.md](design/STYLE_GUIDE.md), písmo Fraunces a Source Sans 3 (balíčky `@fontsource-variable/*`).

Jeden sprite ručně: V `assets/manifest.json` nastav `file` na cestu od kořene projektu, např. `"design/flat/sprites/keep.svg"`. Bundluje se všechno SVG/PNG v `design/` a `assets/`. Rozměr a anchor bere hra z manifestu, kód se nemění. Poddaný je sheet 4 × 4 snímky (řádky s, w, e, n).

## Explorace grafiky
`design/`: vizuální směry z Claude Design, odkaz na artefakt a doporučení v [design/README.md](design/README.md).

## Mimo MVP
Pivo, víra, obchod, sezóny, události, hradby, boj, ukládání hry, izometrie, zvuky.
