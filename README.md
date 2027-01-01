# Hradní hra (pracovní název)

2D hra v prohlížeči se třemi módy: **kampaň** (budovatelská ekonomika, poddaní fyzicky nosí zboží), **krize** (vládneš městu jen vyhláškami, tahy po týdnech) a **bitvy** (obléhání s hotovým vojskem, reálný čas nebo tahy). Návrh módů a zdroje faktů: [docs/scenare.md](docs/scenare.md). Originální názvy, grafika i UI. Původní plán MVP (historie): [PLAN.md](PLAN.md).

## Spuštění
```bash
npm install
npm run dev        # http://localhost:5181 menu; ?play=campaign | crisis:plague | battle:brno, pevná mapa ?seed=1234
npm test           # testy simulace (Vitest)
npm run build      # typecheck + produkční build do dist/
```
Ovládání: WASD nebo tažení myší posouvá, kolečko zoomuje, klik na budovu otevře panel, pravé tlačítko nebo Esc ruší stavbu, mezerník pauza. Daně a příděly jsou v panelu pevnosti.

## Hratelná verze online
https://kuba-rndm.github.io/game-basic_castles/ (GitHub Pages, nasazuje se sama po každém pushi na `main`, pokud projdou testy). Pevná mapa: přidej `?seed=1234`.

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

## Grafika
Výchozí je procedurální pixel art (směr G5 Živá mapa): všechny textury generuje kód v `src/view/procgen/` při načtení, pro všechna 4 období (asi 60 ms), a při změně období je jen přepíše (asi 2 ms). Cestičky z provozu a částice počasí jsou v `src/view/render/Ambient.ts`. Starší SVG styl Kronika 2: přidej do adresy `?style=kronika2`.

## Jak vyměnit sprite
Celý grafický směr najednou: `node scripts/use-sprites.mjs kronika` (vezme `design/kronika/sprites/<id>.svg`, zkontroluje rozměry, chybějící nechá jako placeholder; `none` vrátí placeholdery). Aktuálně je zapojená Kronika 2 (`kronika2`), pravidla stylu v [design/STYLE_GUIDE.md](design/STYLE_GUIDE.md), písmo Fraunces a Source Sans 3 (balíčky `@fontsource-variable/*`).

Jeden sprite ručně: V `assets/manifest.json` nastav `file` na cestu od kořene projektu, např. `"design/flat/sprites/keep.svg"`. Bundluje se všechno SVG/PNG v `design/` a `assets/`. Rozměr a anchor bere hra z manifestu, kód se nemění. Poddaný je sheet 4 × 4 snímky (řádky s, w, e, n).

## Explorace grafiky
`design/`: vizuální směry z Claude Design, odkaz na artefakt a doporučení v [design/README.md](design/README.md).

## Tažení v jiných světech (`?play=tazeni:obed`, `tazeni:rukopis`, `tazeni:vitraz`)
Stejné tři mapy jako `?play=tazeni`, jiný vzhled, texty a jedno pravidlo navíc. Pravidla `src/sim/tactics/twist.ts`, čísla `TACTICS.twist` v `balance.ts`, texty `src/config/tazeni.cs.ts`, obrázky skládá `python3 design/looks/build_verze.py`.

## Bitvy a obléhání (`?play=boj:<id>`)
- Mapy a armády se berou z `BATTLES` v `src/config/battles.ts`, úpravy pro nový princip (zlato, nákup, síla nepřítele) jsou v `src/config/tacticsMaps.ts`. Čísla jednotek a strojů: `TACTICS` v `balance.ts`.
- Pravidla `src/sim/tactics/sim.ts`, hradby a cesty `map.ts`, AI `ai.ts`, obrazovka `src/view/tactics/view.ts`, texty `src/config/tactics.cs.ts` a `battles.cs.ts`.
- Po změně mapy nebo kresby přemaluj náhledy do menu: `node scripts/build-nahledy.mjs http://localhost:5181/`.

## Zkušební bitvy A, B, C
Tři samostatné prototypy nového jádra bitev, v menu nahoře. Zdroj `prototypes/bitvy/<jméno>/src`, po změně `node scripts/build-bitvy.mjs` (složí `public/bitvy/<jméno>/index.html`, tu needituj ručně).

## Scénáře (krize a bitvy)
- Krize: data `src/config/crisis.ts`, simulace týdne `src/sim/crisis/crisis.ts`, obrazovka `src/view/crisis/`, panorama města `src/view/procgen/panorama.ts`, mapka města `src/view/procgen/citymap.ts` (čtvrti v `src/config/citymap.ts`, jména v `citymap.cs.ts`, rozdělení čísel města do čtvrtí `src/sim/crisis/districts.ts`).
- Bitvy: mapy jako ASCII řádky a oddíly v `src/config/battles.ts`, simulace a AI `src/sim/battle/battle.ts`, kresba `src/view/battle/battleArt.ts`.
- Obranná výbava (kotel, palisáda, vlčí jámy, oprava): čísla `BATTLE.works` v `balance.ts`, pravidla `canBuild` a `runWorks` v `battle.ts`, kresba `drawWork` v `battleArt.ts`, testy `tests/battle/works.test.ts`.
- Texty: `src/config/scenarios.cs.ts` a `src/config/battles.cs.ts`. Čísla: `CRISIS` a `BATTLE` v `balance.ts`.
- Nová bitva: přidej záznam do `BATTLES` (mapa, oddíly, časový limit), texty se stejnými klíči, test `tests/battle` ověří, že texty sedí.

## Mimo rozsah
Ukládání hry, izometrie, zvuky.
