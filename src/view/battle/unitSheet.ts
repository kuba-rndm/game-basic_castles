// Unit sheet: every look and unit kind, enlarged, so the art can be judged without playing a battle.

import type { Look, UnitKind } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { SC } from '../../config/scenarios.cs';
import { bannerSprite, unitSprite } from './battleArt';

const LOOKS: Look[] = ['roman', 'gaul', 'greek', 'trojan', 'medieval', 'saxon', 'hussite', 'byzantine', 'ottoman', 'pikeshot'];
const FOOT: UnitKind[] = ['infantry', 'spearmen', 'swords', 'militia', 'archers', 'crossbows', 'gunners', 'ladders', 'knights'];
const ENGINES: UnitKind[] = ['ram', 'catapult', 'cannon'];

export function mountUnitSheet(root: HTMLElement): void {
  document.body.classList.add('sc-page');
  const U = BT.sheet;
  root.innerHTML = `<div class="sc-menu sc-sheet">
    <header class="sc-mhead"><a class="sc-btn" href="?">${SC.menu.menu}</a><h1>${U.title}</h1><p>${U.note}</p></header>
    <div data-k="rows"></div></div>`;
  const rows = root.querySelector('[data-k="rows"]')!;
  let tick = 0;
  const cells: { cv: HTMLCanvasElement; draw: (t: number) => void }[] = [];
  const cell = (label: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, t: number) => void): HTMLElement => {
    const box = document.createElement('div');
    box.className = 'sc-ucell';
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.style.width = `${w * 4}px`;
    cv.style.height = `${h * 4}px`;
    const ctx = cv.getContext('2d')!;
    cells.push({ cv, draw: (t) => { ctx.clearRect(0, 0, w, h); draw(ctx, t); } });
    const cap = document.createElement('small');
    cap.textContent = label;
    box.append(cv, cap);
    return box;
  };
  const section = (title: string, kids: HTMLElement[]) => {
    const sec = document.createElement('section');
    sec.className = 'sc-mode';
    sec.innerHTML = `<div class="sc-modehead"><h2>${title}</h2></div>`;
    const grid = document.createElement('div');
    grid.className = 'sc-ugrid';
    grid.append(...kids);
    sec.append(grid);
    rows.append(sec);
  };
  for (const look of LOOKS)
    section(U.looks[look], [
      ...FOOT.filter((k) => k !== 'gunners' || look === 'pikeshot' || look === 'hussite' || look === 'ottoman' || look === 'byzantine' || look === 'medieval').map((kind) =>
        cell(BT.kind[kind], kind === 'knights' ? 66 : 44, kind === 'knights' ? 34 : 28, (ctx, t) => {
          // Friend marching, foe striking, facing each other.
          const a = unitSprite(kind, look, true, Math.floor(t / 4) % 2, false, 0);
          const b = unitSprite(kind, look, false, 0, Math.floor(t / 6) % 2 === 0, 1, true);
          ctx.drawImage(a, 1, 1);
          ctx.drawImage(b, kind === 'knights' ? 34 : 24, 1);
        })),
      cell(U.banner, 34, 34, (ctx, t) => {
        ctx.drawImage(bannerSprite(look, true, Math.floor(t / 6) % 2, false), 2, 1);
        ctx.drawImage(bannerSprite(look, false, Math.floor(t / 6) % 2, true), 17, 1);
      }),
    ]);
  section(U.engines, ENGINES.map((kind) => cell(BT.kind[kind], 86, 38, (ctx, t) => {
    ctx.drawImage(unitSprite(kind, 'medieval', true, Math.floor(t / 5) % 2, false, 0), 1, 38 - unitSprite(kind, 'medieval', true, 0, false, 0).height);
    ctx.drawImage(unitSprite(kind, 'medieval', false, Math.floor(t / 5) % 2, true, 0, true), 44, 38 - unitSprite(kind, 'medieval', false, 0, true, 0).height);
  })));
  const loop = () => {
    if (!rows.isConnected) return;
    tick++;
    if (tick % 3 === 0) for (const c of cells) c.draw(tick / 3);
    requestAnimationFrame(loop);
  };
  loop();
}
