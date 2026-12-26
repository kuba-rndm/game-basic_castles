// Start menu: campaign, crisis scenarios and battles. Plain HTML over a procedural pixel backdrop.

import { CRISES } from '../config/crisis';
import { BATTLES } from '../config/battles';
import { SC, type ScenarioTag } from '../config/scenarios.cs';
import { BT } from '../config/battles.cs';
import { drawPanorama } from './procgen/panorama';
import { drawBattlePreview } from './battle/battleArt';

interface Entry {
  href: string;
  name: string;
  place: string;
  tag: ScenarioTag;
  meta: string;
  thumb: () => HTMLCanvasElement;
}

export function mountMenu(root: HTMLElement): void {
  document.body.classList.add('sc-page');
  const M = SC.menu;
  const crises: Entry[] = CRISES.map((c) => ({
    href: `?play=crisis:${c.id}`,
    name: SC.crises[c.id].name,
    place: SC.crises[c.id].place,
    tag: SC.crises[c.id].tag,
    meta: c.fire ? M.hours(c.weeks) : M.weeks(c.weeks),
    thumb: () => drawPanorama({ kind: c.siege ? 'siege' : c.fire ? 'fire' : c.frost ? 'frost' : c.harvest ? 'famine' : 'plague', sick: c.frost ? 0 : 0.05, dead: 0.03, warmth: 1, order: 60, gatesClosed: false, fires: false, pits: !c.frost, week: 3, burning: 0.3, burned: 0.15, walls: 0.6 }),
  }));
  const C = BT.ui.campaign;
  const tazeni: Entry = {
    href: '?play=tazeni',
    name: C.name,
    place: C.card,
    tag: 'field',
    meta: C.depth,
    thumb: () => drawBattlePreview('duke'),
  };
  const battles: Entry[] = [tazeni, ...BATTLES.map((b) => ({
    href: `?play=battle:${b.id}`,
    name: BT.battles[b.id].name,
    place: `${BT.battles[b.id].place} · ${b.player === 'atk' ? BT.ui.youAttack : BT.ui.youDefend}`,
    tag: BT.battles[b.id].tag,
    meta: M.minutes(Math.round(b.timeLimit / 600)),
    thumb: () => drawBattlePreview(b.id),
  }))];

  const T = M.trials;
  const trials = (['vpust', 'kapli', 'korouhev'] as const)
    .map((id) => `<a class="sc-card" href="bitvy/${id}/index.html">
        <div class="sc-thumb"><img src="bitvy/${id}/nahled.png" alt="" /></div>
        <div class="sc-cbody"><b>${T.title[id]}</b><span>${T.place[id]}</span><small>${T.meta}</small></div>
      </a>`)
    .join('');

  root.innerHTML = `
    <div class="sc-menu">
      <header class="sc-mhead"><h1>${M.title}</h1><p>${M.subtitle}</p></header>
      <section class="sc-mode" data-mode="trials">
        <div class="sc-modehead"><h2>${T.name}</h2><span>${T.depth}</span></div>
        <p>${T.desc}</p>
        <div class="sc-cards">${trials}</div>
      </section>
      <section class="sc-mode">
        <div class="sc-modehead"><h2>${M.campaign.name}</h2><span>${M.campaign.depth}</span></div>
        <p>${M.campaign.desc}</p>
        <a class="sc-play" href="?play=campaign">${M.play}</a>
      </section>
      ${modeHtml('crisis', M.crisis, crises)}
      ${modeHtml('battle', M.battle, battles)}
      <p class="sc-sheetlink"><a class="sc-btn" href="?play=units">${BT.sheet.link}</a></p>
    </div>`;
  // Thumbnails are canvases: insert after the markup exists.
  for (const e of [...crises, ...battles]) {
    const slot = root.querySelector(`[data-thumb="${e.href}"]`);
    if (slot) slot.appendChild(e.thumb());
  }
}

function modeHtml(id: string, m: { name: string; desc: string; depth: string }, list: Entry[]): string {
  const cards = list
    .map(
      (e) => `<a class="sc-card" href="${e.href}">
        <div class="sc-thumb" data-thumb="${e.href}"></div>
        <div class="sc-cbody"><b>${e.name}</b><span>${e.place}</span><small><i class="sc-tagx t-${e.tag}">${SC.menu.tag[e.tag]}</i> · ${e.meta}</small></div>
      </a>`,
    )
    .join('');
  return `<section class="sc-mode" data-mode="${id}">
    <div class="sc-modehead"><h2>${m.name}</h2><span>${m.depth}</span></div>
    <p>${m.desc}</p>
    <div class="sc-cards">${cards}</div>
  </section>`;
}
