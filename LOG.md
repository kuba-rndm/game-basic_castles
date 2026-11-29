# Log

Paměť projektu pro Clauda, když dojde kontext. Zásady: skill `running-projects`. Interní, nesdílet. Bez cen, hesel a osobních údajů.

## Stav teď
- Děláme: MVP hotové, běží grafická explorace v Claude Design (4 směry).
- Poslední hotové (a kde): milníky a až e + lovecká chata, `main` na GitHubu `kuba-rndm/game-basic_castles`.
- Rozpracované a necommitnuté: `design/` (explorace, píše subagent).
- Čeká na: Kubův výběr grafického směru v Design artefaktu https://claude.ai/artifact/Xc2jgsRc5MJBkhb5KkbSY5
- Další krok: po výběru STYLE_GUIDE.md, SVG sprity do `design/<směr>/sprites/`, zapojit přes `assets/manifest.json`.
- Nedělat: boj, pivo, víra, obchod, sezóny, události, hradby, ukládání, izometrie, zvuky (mimo MVP).

## Záznamy

### 2026-11-29 02:00, lovec do hry
- **Kontext:** Kuba při prohlížení explorace chtěl lovce a jednu vojenskou jednotku.
- **Rozhodnuto:** Kuba: lovce i do hry. Voják jen v designu, boj zůstává mimo MVP.
- **Uděláno:** `hunter_lodge` (1×1 u lesa, les neubývá), surovina `meat` jako třetí jídlo, sprite `hunter`. Rozmanitost teď počítá druhy jídla v sýpce. Testy 30/30.

### 2026-11-29 01:30, MVP
- **Rozhodnuto:** plán v `PLAN.md` schválen beze změn (stavba okamžitě po zaplacení, doručení rovnou do navazující budovy, přelidnění -1 za 2 lidi nad kapacitu).
- **Uděláno:** Phaser 4.2.1, Vite 8.4, TS 7 strict, Vitest 5.1. Simulace bez Phaseru, A* s cachí, HTML HUD. Vzdálenost reálně brzdí výkon (dřevorubec 112 / 64 / 40 dřeva za 10 min při 3 / 12 / 24 dlaždicích od skladu).
- **Plyne z toho:** hra je zatím lehká a zlato nemá moc využití; napětí přijde s daněmi. Ladit po výběru grafiky.
