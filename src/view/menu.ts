// Start menu: campaign, crisis scenarios and battles. Plain HTML over a procedural pixel backdrop.

import { CRISES } from '../config/crisis';
import { SC, type ScenarioTag } from '../config/scenarios.cs';
import { BT } from '../config/battles.cs';
import { TT } from '../config/tactics.cs';
import { STORIES, STORY, SX } from '../config/tazeni.cs';
import { bestOf } from './best';
import { TACTICS_MAPS } from '../config/tacticsMaps';
import { drawPanorama } from './procgen/panorama';

interface Entry {
  best?: string;
  href: string;
  name: string;
  place: string;
  tag: ScenarioTag;
  meta: string;
  thumb: () => HTMLElement;
}

/** Menu picture of a battle, painted by scripts/build-nahledy.mjs. */
function picture(id: string): HTMLImageElement {
  const img = new Image();
  img.src = `mapy/${id}.webp`;
  img.alt = '';
  return img;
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
  const battles: Entry[] = [...TACTICS_MAPS.map((b) => ({
    best: b.id,
    href: `?play=boj:${b.id}`,
    name: BT.battles[b.id].name,
    place: `${BT.battles[b.id].place} · ${b.player === 'atk' ? BT.ui.youAttack : BT.ui.youDefend}`,
    tag: BT.battles[b.id].tag,
    meta: M.minutes(Math.round(b.timeLimit / 600)),
    thumb: () => picture(b.id),
  }))];

  const T = M.trials;
  const trials = (['vpust', 'kapli', 'korouhev'] as const)
    .map((id) => `<a class="sc-card" href="bitvy/${id}/index.html">
        <div class="sc-thumb"><img src="bitvy/${id}/nahled.png" alt="" /></div>
        <div class="sc-cbody"><b>${T.title[id]}</b><span>${T.place[id]}</span><small>${T.meta}</small></div>
      </a>`)
    .join('');

  const L = M.looks;
  const looks = (['sen', 'robot', 'papir'] as const)
    .map((id) => `<a class="sc-card" href="?play=vzhled:${id}">
        <div class="sc-thumb"><img src="looks/${id}/nahled.webp" alt="" /></div>
        <div class="sc-cbody"><b>${L.title[id]}</b><span>${L.place[id]}</span><small>${L.meta}</small></div>
      </a>`)
    .join('');

  const stories = STORIES
    .map((id) => `<a class="sc-card" href="?play=tazeni:${id}">
        <div class="sc-thumb"><img src="looks/${id}/nahled.webp" alt="" /></div>
        <div class="sc-cbody"><b>${STORY[id].name}</b><span>${STORY[id].desc}</span><small>${SX.menu.rule}: ${STORY[id].rule.name.toLowerCase()} · ${SX.menu.meta}</small>${medal(`tazeni:${id}`)}</div>
      </a>`)
    .join('');

  root.innerHTML = `
    <div class="sc-menu">
      <header class="sc-mhead"><h1>${M.title}</h1><p>${M.subtitle}</p></header>
      <a class="sc-first" href="?play=tazeni"><img src="mapy/field.webp" alt="" /><div><small>${M.first.tag}</small><b>${C.name}</b><span>${TT.menu.tazeni.desc}</span><em>${M.first.go}</em>${medal('tazeni')}</div></a>
      <section class="sc-mode" data-mode="stories">
        <div class="sc-modehead"><h2>${SX.menu.name}</h2><span>${SX.menu.depth}</span></div>
        <p>${SX.menu.desc}</p>
        <div class="sc-cards">${stories}</div>
      </section>
      ${modeHtml('battle', TT.menu, battles)}
      <section class="sc-mode" data-mode="looks">
        <div class="sc-modehead"><h2>${L.name}</h2><span>${L.depth}</span></div>
        <p>${L.desc}</p>
        <div class="sc-cards">${looks}</div>
      </section>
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
      <p class="sc-sheetlink"><a class="sc-btn" href="?play=units">${BT.sheet.link}</a></p>
    </div>`;
  // Thumbnails are canvases painted one by one, so the menu shows and reacts at once.
  const todo = [...battles, ...crises];
  const next = () => {
    const e = todo.shift();
    const slot = e && root.querySelector(`[data-thumb="${e.href}"]`);
    if (!e || !slot) return;
    slot.appendChild(e.thumb());
    setTimeout(next, 0);
  };
  requestAnimationFrame(() => setTimeout(next, 0));
}

const medal = (id?: string): string => { const m = id && bestOf(id); return m ? `<span class="sc-medal ${m}"><i></i>${TT.medal[m]}</span>` : ''; };

function modeHtml(id: string, m: { name: string; desc: string; depth: string }, list: Entry[]): string {
  const cards = list
    .map(
      (e) => `<a class="sc-card" href="${e.href}">
        <div class="sc-thumb" data-thumb="${e.href}"></div>
        <div class="sc-cbody"><b>${e.name}</b><span>${e.place}</span><small><i class="sc-tagx t-${e.tag}">${SC.menu.tag[e.tag]}</i> · ${e.meta}</small>${medal(e.best)}</div>
      </a>`,
    )
    .join('');
  return `<section class="sc-mode" data-mode="${id}">
    <div class="sc-modehead"><h2>${m.name}</h2><span>${m.depth}</span></div>
    <p>${m.desc}</p>
    <div class="sc-cards">${cards}</div>
  </section>`;
}
