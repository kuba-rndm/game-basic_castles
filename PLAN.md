# Hradní hra: plán MVP (historie)

> **Historie MVP, podle tohohle už nestav.** Hra má dnes i krize, bitvy a tažení. Aktuální plány jsou v `docs/` (`plan-zpetna-vazba-2026-12-08.md`, `scenare.md`), stav v `LOG.md`.

Repo `kuba-rndm/game-basic_castles` (původně pracovně hradni-hra), název hry zatím žádný (rozhodneš později). Jen ekonomika, žádný boj.

## Stack (ověřeno 28. 11. 2026)
Phaser 4.2.1, Vite 8.4, TypeScript 7.0 strict, Vitest 5.1, Node 25.

## Souborová struktura
```
game-basic_castles/
  index.html, package.json, tsconfig.json, vite.config.ts, README.md, PLAN.md
  assets/manifest.json          id -> soubor, rozměr, anchor; bez souboru = placeholder
  src/config/
    terrain.ts  resources.ts  buildings.ts   data, žádná logika
    balance.ts                               VŠECHNA balanční čísla na jednom místě
    strings.cs.ts                            všechny texty ve hře česky
  src/sim/                     čistý TS, žádný import Phaseru
    sim.ts         Simulation: tick(), dispatch(cmd), toJSON()/fromJSON()
    state.ts       typy stavu   rng.ts  seedovaný RNG (mulberry32, stav v JSON)
    mapgen.ts      procedurální mapa 64×64 (value noise ze seedu)
    grid.ts        průchodnost, obsazenost, vchody budov
    pathfinding.ts A* 8 směrů bez řezání rohů, cache cest s verzí mapy
    commands.ts    build, demolish, setTax, setRations
    systems/       workers.ts production.ts logistics.ts food.ts popularity.ts population.ts
  src/view/                    Phaser, jen čte stav a posílá příkazy
    main.ts  scenes/BootScene.ts (manifest + generované placeholdery)  scenes/WorldScene.ts
    render/  terrain, budovy, poddaní (pool spritů)
    hud/     HTML/CSS vrstva nad canvasem: horní lišta, lišta budov, panely
  tests/sim/   výroba, logistika, pathfinding, jídlo, oblíbenost, populace, serializace
  design/      jen proud B (explorace, STYLE_GUIDE.md, <směr>/sprites/)
```
HUD dělám v HTML/CSS nad canvasem, ne v Phaseru: ostřejší čeština, rychlejší výroba, pořád jen view vrstva.

## Id (závazná pro kód i sprity)
- **Terén:** `grass`, `forest`, `rock`, `fertile`, `water`
- **Suroviny:** `wood`, `stone`, `apple`, `meat`, `wheat`, `flour`, `bread`, `gold` (ikony 32×32; jídlo = `apple`, `meat`, `bread`)
- **Budovy (velikost v dlaždicích):**
  | id | česky | rozměr | pravidlo umístění |
  |---|---|---|---|
  | `keep` | pevnost | 3×3 | jen startovní |
  | `stockpile` | sklad | 3×3 | kdekoli na souši |
  | `granary` | sýpka | 2×2 | kdekoli |
  | `campfire` | ohniště | 1×1 | jen startovní |
  | `woodcutter` | dřevorubec | 1×1 | les do 8 dlaždic |
  | `quarry` | kamenolom | 2×2 | aspoň 2 dlaždice kamene |
  | `hunter_lodge` | lovecká chata | 1×1 | les do 10 dlaždic (přidáno 29. 11., les neubývá) |
  | `orchard` | sad | 3×3 | tráva nebo úrodná |
  | `wheat_farm` | pole s obilím | 3×3 | jen úrodná |
  | `mill` | mlýn | 2×2 | kdekoli |
  | `bakery` | pekárna | 2×2 | kdekoli |
  | `hovel` | chatrč | 1×1 | kdekoli |
  | `barracks` | kasárna | 2×2 | kdekoli (přidáno 29. 11.: verbování vojáků) |
- **Postavy:** `peasant`, `hunter` (pracovník lovecké chaty; `soldier` jen v designu), animace `peasant_walk_{n,e,s,w}` 4 snímky + `peasant_idle`; nesené zboží = ikona suroviny nad hlavou (žádné extra sprity).

## Datový model simulace
- `GameState`: `tick`, `rng`, `map {w, h, terrain[], trees[] (zbývající dřevo na dlaždici), rock[]}`, `buildings{}`, `peasants{}`, `gold`, `tax`, `rations`, `popularity {value, factors{food, rations, variety, tax, overcrowding}, trend}`, `nextId`, `mapVersion`. Celé plain JSON.
- `Building`: `id, type, x, y, workerId, input{}, output{}, progress`.
- `Peasant`: `id, x, y` (desetinné souřadnice dlaždic), `path[]`, `jobId`, `task` (stavový automat), `carry {res, qty} | null`.
- Zásoby nejsou globální číslo: leží v konkrétních budovách (`stockpile` = dřevo, kámen, obilí, mouka; `granary` = jablka, chléb). Horní lišta je sečte.
- Tick 10/s fixní, view jede na 60 FPS a interpoluje pozice. Rychlost 1×/3× = víc ticků za snímek, pauza = 0.

## Herní smyčka (návrh, potvrď)
1. Nová budova se postaví okamžitě po zaplacení (bez stavitelů). Demolice vrátí 50 % materiálu.
2. Volný poddaný stojí u ohniště, nová budova si ho vezme (nejbližší volný), dojde tam pěšky.
3. **Dřevorubec:** dojde k nejbližšímu stromu, kácí, vrátí se do chaty, odnese dřevo do nejbližšího skladu. Strom ubývá, les mizí.
4. **Kamenolom:** těží na místě, nosí kámen do skladu.
5. **Sad:** sklízí na místě, nosí jablka do sýpky.
6. **Pole:** roste, sklidí obilí, nese ho do mlýna s volným místem, jinak do skladu.
7. **Mlýn:** mlynář si obilí vezme z bufferu, nebo ho dojde vyzvednout do skladu; mouku nese do pekárny, jinak do skladu.
8. **Pekárna:** stejně, chléb nese do sýpky.
9. Vzdálenost = čas chůze, takže budova daleko od skladu reálně vyrábí míň. Testy to ověří.
10. **Jídlo:** každých 30 s herního času se z sýpek odečtou příděly (žádné 0 / poloviční 0,5 / normální 1 / dvojité 2 na 10 lidí). Dojde-li jídlo, počítá se jako „žádné“. +1 bod oblíbenosti za každý další druh jídla.
11. **Daně:** posuvník -3 (úplatky, platíš zlato) až +5 (vysoké), každý stupeň má zlato na hlavu a vliv na oblíbenost.
12. **Oblíbenost 0 až 100:** součet vlivů = trend za periodu, hodnota se posouvá o trend. Nad 50 přichází 1 člověk za periodu (když je místo), pod 50 odchází. Strop: pevnost 8 + chatrč 6.
13. **Přelidnění:** zatím jen strop bydlení, žádný záporný vliv. Pokud chceš vliv přelidnění v rozpadu, navrhuju: víc lidí než míst v chatrčích (třeba po demolici) = -1 za každé 2 navíc.

Startovní suroviny (návrh): 100 dřeva, 40 kamene, 40 jablek, 500 zlata, 8 poddaných.

## Milníky a commity
(a) mapa + kamera, (b) stavění z konfigurace + ghost + demolice, (c) poddaní + A* + dřevo a kámen, (d) jídlo, daně, oblíbenost, populace, (e) HUD panely + balancing. Commit po každém. Lokální git, dokud nezaložíš repo na GitHubu (hotovo: `kuba-rndm/game-basic_castles`); pak push a registrace v `projekty.md`.

## Rozdělení práce
- **Proud A (já):** celé MVP v `src/`, `tests/`, `assets/`.
- **Proud B (subagent na pozadí):** Design artefakt v Claude Design (typ Design je v session dostupný, ověřeno), 3 směry podle zadání, bez Kubova výchozího design systému (ten je na dashboardy, hra má mít vlastní jazyk). Píše jen do `design/`. Odkaz ti pošlu, až bude hotový; sprity do `design/<směr>/sprites/` až po tvém výběru.
