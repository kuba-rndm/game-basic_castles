# Hradní hra (repo game-basic_castles)

General method and tone come from `kuba-claude`. This file only adds what is specific to this project.

- What and why: Kuba's own side project. An original 2D browser economy game in the castle-sim genre (medieval economy, production chains, peasants physically carry goods, lord's popularity). Economy only, no combat in the MVP.
- Done means (MVP): it is fun to watch and tune an economy with physical logistics.
- Decides: Kuba (any game-design change goes to him first).
- Constraints: fully original names, art and UI; never recreate a specific existing game's look, assets or text.

## Rules
- `src/sim/` never imports Phaser. Fixed 10 Hz tick, seeded RNG, state is plain JSON.
- `src/view/` only reads state and sends commands.
- All balancing numbers in `src/config/balance.ts`, all in-game text in `src/config/*.cs.ts` (Czech; scenarios in `scenarios.cs.ts`). Code and comments in English.
- Tests (`npm test`) cover the simulation, not rendering. Run them before every commit.
- Sprites only through `assets/manifest.json`; missing files fall back to generated placeholders.
- Visual style: default is the procedural pixel style (G5) generated in code, `src/view/procgen/` (palette, pixel toolkit, sprite generators, season swap); `?style=kronika2` switches to the SVG sprites. Living-map layers (desire paths, weather particles) in `src/view/render/Ambient.ts`.
- `design/` holds the art: `STYLE_GUIDE.md` is binding for new assets (active direction Kronika 2, section "Kronika 2" in the guide), sprites in `design/kronika2/sprites/`, generators in `design/kronika2/tools/`. Wire changes with `node scripts/use-sprites.mjs kronika2`.

## Start and end of a session
Read `LOG.md` first (Stav teď, then the newest entries). Write to it at each decision, not only at the end. Method: skill `running-projects`. Plan and ids: `PLAN.md`; how to run, add a building, swap a sprite: `README.md`.

## Files
- `LOG.md` memory of the project. Add `docs/decisions/`, `open-questions.md`, `LINKS.md` only when the first thing to put there exists.
