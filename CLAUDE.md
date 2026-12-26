# Hradní hra (repo game-basic_castles)

General method and tone come from `kuba-claude`. This file only adds what is specific to this project.

- What: Kuba's own side project, an original 2D browser game about running a castle and its town. Modes (router `src/view/main.ts`): **campaign** (city builder, peasants physically carry goods), **crises** (5, rule a town by decrees, week by week), **battles** (12 maps, real-time tactics with deployment, working walls and siege engines, `src/sim/tactics/`) and **tažení** (three field battles in a row, still on the old core `src/sim/battle/`).
- Three **trial battles A, B, C** (`prototypes/bitvy/`, plain JS, outside `src/`) are playable experiments; the battles Kuba chose on 26. 12. 2026 are the classic tactics above.
- Done means: it is fun to watch, tune and play.
- Decides: Kuba (any game-design change goes to him first).
- Constraints: fully original names, art and UI; never recreate a specific existing game's look, assets or text.

## Publishing
The repo and Pages are public: every push to `main` deploys (except pushes that touch only `*.md` or `runs/`). Code goes through a branch and a PR; a merge to main waits for Kuba's yes unless he already gave it for that piece. LOG and docs may go straight to main. Autosync on `main` commits and pushes everything, so never leave unfinished code there.

## Rules
- `src/sim/` never imports Phaser. Fixed 10 Hz tick, seeded RNG, state is plain JSON.
- `src/view/` only reads state and sends commands.
- All balancing numbers in `src/config/balance.ts`, all in-game text in `src/config/*.cs.ts` (Czech). Code and comments in English.
- Tests cover the simulation, not rendering. While working: `npx vitest related --run <changed files>` (check that it lists tests; a wrong path exits 0 with no tests). Full `npm test` before a push. Anything visible: skill `verify`.
- New art is G5, generated in `src/view/procgen/` (palette, pixel toolkit, sprites, seasons). Kronika 2 is the legacy style for `?style=kronika2` only; its SVG sprites load through `assets/manifest.json`, missing files fall back to placeholders, `design/STYLE_GUIDE.md` covers only that style.
- Trial battles: edit `prototypes/bitvy/<name>/src`, then `node scripts/build-bitvy.mjs`; never edit `public/bitvy/*/index.html` by hand.

## Start and end of a session
Read `LOG.md` first (Stav teď, then the newest entries). Write to it at each decision, not only at the end. Method: skill `running-projects`.

## Files
- `README.md` how to run, add a building, crisis or battle, swap a sprite. `LINKS.md` links.
- `docs/` current plans and design notes: `plan-zpetna-vazba-2026-12-08.md`, `scenare.md`, facts with sources in `scenare-fakta.md`. `PLAN.md` is the history of the MVP.
- Add `docs/decisions/` or `open-questions.md` only when the first thing to put there exists.
