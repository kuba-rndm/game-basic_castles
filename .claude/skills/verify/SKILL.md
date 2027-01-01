---
name: verify
description: Checks a change to the castle game in a real browser, with fixed-seed addresses, the exact buttons to click and the debug variables that prove each mode runs. Use after any change that can be seen or played, before a push or a PR, or when asked whether the game works.
---

# Verify the game

1. `npm ci` if `node_modules` is missing. `npx vitest related --run <changed files>` and check that it lists tests (a wrong path exits 0 with none).
2. `npm run build`, then in the background `npx vite preview --port <free port> --strictPort`. Stop only that process when done.
3. Drive it with the preinstalled Playwright from a script outside the repo: `const { chromium } = require('playwright')`, `chromium.launch()` with no options. In the cloud never run `playwright install`.
4. Open the modes you touched (all of them after a shared change) at 1440 x 900 and 390 x 844. Collect `console` errors, `pageerror` and responses of 400 and up: there must be none. `document.documentElement.scrollWidth` must equal the viewport width.

| Address | Clicks | Proof |
|---|---|---|
| `/` | none | menu with cards, including trial battles A, B, C |
| `/?play=campaign&seed=1234` | none | `window.game.sim.state.tick` grows |
| `/?play=crisis:plague&seed=1234` | "Další týden" | `window.crisis.state.week` goes 0 to 1 |
| `/?play=battle:brno&seed=1234` | "Do boje", "Začít bitvu" | `window.battle.state.tick` grows from 0 |
| `/?play=boj:karlstejn&seed=1` (tactics) | "Prohlédnout mapu", "Do boje" | `window.tactics.state.tick` grows from 0; field maps need a hired squad first |
| `/?play=tazeni&seed=1234` | "Prohlédnout mapu", hire about 4 squads in the shop, "Do boje" | `window.tactics.state.tick` grows from 0; a won battle ends with "Pokračovat" and "Do další bitvy" |
| `/bitvy/vpust/index.html`, also `kapli`, `korouhev` | "Hrát" | no debug variable, look at the screenshot |

Other ids: `CRISES` in `src/config/crisis.ts`, `BATTLES` in `src/config/battles.ts`; `/?play=units` shows all units.

5. Take a screenshot of each and look at it.

## Traps
- Field battles (`tazeni`, `battle:field`, `mill`, `duke`) start with no army. Without hiring you lose at tick 1 and it looks like a frozen game.
- "Najmout" exists twice in the page, one set hidden: select by role (`getByRole('button', { name: 'Najmout' })`), not by `[data-recruit]`.
- "Začít bitvu" appears only where you defend. Attacking battles (`battle:troja`) run right after "Do boje".
- On a touch device (Playwright `hasTouch: true`) battles default to turns: the tick stops after each round (`BATTLE.turnTicks`, 40). That is correct.
- Headless can run slower than 10 ticks per second: check that the tick grows, not how fast.
- `/?seed=1234` without `play` opens the campaign, not the menu.
