// HTML/CSS HUD over the canvas. Reads simulation state, sends commands through the controller.

import { BALANCE } from '../../config/balance';
import { BUILDING_IDS, BUILDINGS, type BuildingId } from '../../config/buildings';
import { FOOD_IDS, type ResourceBag, type ResourceId } from '../../config/resources';
import { eventText, S } from '../../config/strings.cs';
import { MISSIONS, type Objective } from '../../config/missions';
import { objectiveProgress } from '../../sim/systems/missions';
import { canChoose, eventById } from '../../sim/systems/events';
import { calendar } from '../../sim/systems/seasons';
import { capacityOf, canAfford, inputBufferMax, storedTotal, totals } from '../../sim/logistics';
import type { FactorId } from '../../sim/state';
import { drawPlaceholder, fileUrl, MANIFEST } from '../assets';
import type { Controller } from '../controller';

const iconCache = new Map<string, string>();
function icon(id: string): string {
  let url = iconCache.get(id);
  if (!url) {
    const e = MANIFEST.sprites[id];
    url = (e.file && fileUrl(e.file)) || drawPlaceholder(id, e).toDataURL();
    iconCache.set(id, url);
  }
  return url;
}

/** Writes innerHTML only when it changed, so images do not reload every refresh. */
const htmlCache = new WeakMap<Element, string>();
function setHTML(node: Element, html: string): void {
  if (htmlCache.get(node) === html) return;
  htmlCache.set(node, html);
  node.innerHTML = html;
}

const img = (id: string, cls = 'ico') => `<img class="${cls}" src="${icon(id)}" alt="">`;
const fmt = (n: number) => Math.floor(n).toLocaleString('cs-CZ');
const num = (n: number) => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
const signed = (n: number) => (n > 0 ? `+${num(n)}` : num(n));

function costHtml(cost: ResourceBag): string {
  const parts = Object.entries(cost).map(([r, v]) => `<span class="cost">${img(r, 'ico sm')}${v}</span>`);
  return parts.length ? parts.join('') : `<span class="cost">${S.ui.free}</span>`;
}

function objectiveLabel(o: Objective): string {
  switch (o.kind) {
    case 'build': return S.objective.build(S.building[o.building], o.count);
    case 'produce': return S.objective.produce(S.resourceGen[o.res], o.qty);
    case 'population': return S.objective.population(o.count);
    case 'popularity': return S.objective.popularity(o.value);
    case 'gold': return S.objective.gold(o.qty);
    case 'soldiers': return S.objective.soldiers(o.count);
    case 'stock': return S.objective.stock(S.resourceGen[o.res], o.qty);
    case 'foodStock': return S.objective.foodStock(o.qty);
    case 'reachSeason': return S.objective.reachSeason(S.season[o.season], o.year);
    case 'fallowFields': return S.objective.fallowFields(o.count);
    case 'tithePaid': return S.objective.tithePaid;
    case 'eventDone': return S.objective.eventDone(S.event[o.id]?.title ?? o.id);
    case 'foodTypes': return S.objective.foodTypes(o.count);
    case 'firesOut': return S.objective.firesOut(o.count);
  }
}

/** "2/5" within the current chapter. */
function chapterPos(index: number): string {
  const ch = MISSIONS[index].chapter;
  const inCh = MISSIONS.filter((m) => m.chapter === ch);
  return `${inCh.indexOf(MISSIONS[index]) + 1}/${inCh.length}`;
}

function rewardText(bag: ResourceBag): string {
  return `${S.rewardLabel}: ` + Object.entries(bag).map(([r, v]) => `${v} ${S.resourceGen[r as ResourceId]}`).join(', ');
}

const TOP_RES: ResourceId[] = ['wood', 'stone', 'apple', 'meat', 'bread', 'wheat', 'flour'];

export function mountHud(root: HTMLElement, ctrl: Controller, seed: number): void {
  root.innerHTML = `
    <div class="top">
      <div class="stat" data-k="gold"></div>
      <div class="stat" data-k="pop"></div>
      <div class="stat pop" data-k="popularity"></div>
      <div class="res" data-k="res"></div>
      <div class="season" data-k="season"><b></b><i><span></span></i></div>
      <div class="speed" data-k="speed"></div>
    </div>
    <div class="mission" data-k="mission"></div>
    <div class="panel" data-k="panel" hidden></div>
    <div class="toast" data-k="toast" hidden></div>
    <div class="event" data-k="event" hidden></div>
    <div class="bottom">
      <div class="builds" data-k="builds"></div>
      <div class="hint">${S.ui.hint} · ${S.ui.seed} ${seed}</div>
    </div>`;
  const q = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
  const el = {
    gold: q('gold'), pop: q('pop'), popularity: q('popularity'), res: q('res'), speed: q('speed'),
    panel: q('panel'), toast: q('toast'), builds: q('builds'), mission: q('mission'),
    season: q('season'), event: q('event'),
  };

  // Top bar: structure built once, render() only swaps text so icons never reload or flicker.
  el.gold.innerHTML = `${img('gold')}<b></b>`;
  el.pop.innerHTML = `<span>${S.ui.population}</span><b></b>`;
  el.popularity.innerHTML = `<span>${S.ui.popularity}</span><b></b><em></em>`;
  el.res.innerHTML = TOP_RES.map((r) => `<span title="${S.resource[r]}">${img(r)}<b data-r="${r}"></b></span>`).join('');
  const setText = (node: Element | null, text: string) => {
    if (node && node.textContent !== text) node.textContent = text;
  };

  // Speed buttons.
  const speeds: [number, string][] = [[0, S.ui.pause], [1, '1×'], [3, '3×']];
  el.speed.innerHTML = speeds.map(([v, t]) => `<button data-speed="${v}">${t}</button>`).join('');
  el.speed.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) ctrl.setSpeed(Number(b.dataset.speed));
  });
  let lastSpeed = 1;
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      // Space pauses and resumes at the previous speed (1x or 3x).
      if (ctrl.speed === 0) ctrl.setSpeed(lastSpeed);
      else {
        lastSpeed = ctrl.speed;
        ctrl.setSpeed(0);
      }
    }
  });

  // Build bar.
  const buildable = BUILDING_IDS.filter((id) => BUILDINGS[id].buildable);
  el.builds.innerHTML =
    buildable
      .map((id) => `<button class="bld" data-b="${id}" title="${S.buildingInfo[id]}">${img(id, 'thumb')}<span class="name">${S.building[id]}</span><span class="costs">${costHtml(BALANCE.cost[id])}</span></button>`)
      .join('') + `<button class="bld demolish" data-b="demolish" title="${S.ui.demolishHint}"><span class="thumb x">✕</span><span class="name">${S.ui.demolish}</span></button>`;
  el.builds.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b) return;
    const id = b.dataset.b!;
    const m = ctrl.mode;
    if (id === 'demolish') ctrl.setMode(m.kind === 'demolish' ? { kind: 'select' } : { kind: 'demolish' });
    else ctrl.setMode(m.kind === 'build' && m.building === id ? { kind: 'select' } : { kind: 'build', building: id as BuildingId });
  });

  // Panel: rebuilt when the selection changes, live values refreshed in place.
  let panelFor: number | null | undefined;
  el.panel.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'tax') ctrl.dispatch({ type: 'setTax', level: Number(t.value) });
  });
  el.panel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b) return;
    if (b.dataset.rations) ctrl.dispatch({ type: 'setRations', level: Number(b.dataset.rations) });
    if (b.dataset.demolish) ctrl.dispatch({ type: 'demolish', id: Number(b.dataset.demolish) });
    if (b.dataset.fallow) ctrl.dispatch({ type: 'setFallow', id: Number(b.dataset.fallow), fallow: b.dataset.on === '1' });
    if (b.dataset.tithe) ctrl.dispatch({ type: 'setTithe', pay: b.dataset.tithe === '1' });
    if (b.dataset.recruit) {
      const r = ctrl.dispatch({ type: 'recruit', barracksId: Number(b.dataset.recruit) });
      if (!r.ok) ctrl.flash(r.reason);
    }
    if (b.dataset.close) ctrl.select(null);
  });

  let toastTimer = 0;
  let lastMsg = '';
  let missionsSeen = ctrl.sim.state.missions.completed.length;
  let allDoneDismissed = false;
  el.mission.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-dismiss]')) {
      allDoneDismissed = true;
      el.mission.hidden = true;
    }
  });
  const showToast = (text: string, ok = false) => {
    el.toast.textContent = text;
    el.toast.classList.toggle('ok', ok);
    el.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.toast.hidden = true;
      ctrl.lastMessage = '';
      lastMsg = '';
    }, ok ? Math.max(3500, text.length * 55) : 1800);
  };
  ctrl.on(() => {
    if (ctrl.lastMessage && ctrl.lastMessage !== lastMsg) {
      const m = ctrl.mode;
      const reason = ctrl.lastMessage;
      const specific = reason === 'needsTerrain' && m.kind === 'build' ? S.needsTerrain[m.building] : undefined;
      showToast(specific ?? S.error[reason] ?? reason);
    }
    lastMsg = ctrl.lastMessage;
    render();
  });

  function renderPanelShell(): void {
    const id = ctrl.selected;
    panelFor = id;
    const b = id === null ? undefined : ctrl.sim.state.buildings[id];
    if (!b) {
      el.panel.hidden = true;
      return;
    }
    el.panel.hidden = false;
    const def = BUILDINGS[b.type];
    let body = `<div class="live"></div>`;
    if (b.type === 'keep') {
      body = `
        <h3>${S.ui.taxes}</h3>
        <input type="range" name="tax" min="${BALANCE.tax.min}" max="${BALANCE.tax.max}" step="1" value="${ctrl.sim.state.tax}">
        <div class="taxlabel"></div>
        <h3>${S.ui.rations}</h3>
        <div class="rations">${S.rations.map((t, i) => `<button data-rations="${i}">${t}</button>`).join('')}</div>
        <div class="live"></div>`;
    }
    el.panel.innerHTML = `
      <div class="phead">${img(b.type, 'thumb')}<div><h2>${S.building[b.type]}</h2><p>${S.buildingInfo[b.type]}</p></div><button class="close" data-close="1">✕</button></div>
      ${body}
      ${def.buildable ? `<button class="danger" data-demolish="${b.id}">${S.ui.demolish}</button>` : ''}`;
  }

  function renderPanelLive(): void {
    const id = ctrl.selected;
    const b = id === null ? undefined : ctrl.sim.state.buildings[id];
    if (!b) return;
    const live = el.panel.querySelector('.live') as HTMLElement;
    const def = BUILDINGS[b.type];
    const sim = ctrl.sim;
    const rows: string[] = [];
    if (def.job) {
      const w = b.workerId !== null ? sim.state.peasants[b.workerId] : undefined;
      rows.push(`<div class="row"><span>${S.ui.worker}</span><b>${w ? (S.taskAt[b.type]?.[w.task] ?? S.task[w.task]) : S.ui.noWorker}</b></div>`);
      const jb = (BALANCE.jobs as Record<string, { workTicks?: number; processTicks?: number }>)[b.type];
      const total = jb.workTicks ?? jb.processTicks ?? 1;
      const pct = w?.task === 'work' ? Math.min(100, (b.progress / total) * 100) : 0;
      rows.push(`<div class="row"><span>${S.ui.progress}</span><div class="bar"><i style="width:${pct}%"></i></div></div>`);
      if (def.job.kind === 'produce' && def.job.input) {
        const r = def.job.input;
        rows.push(`<div class="row"><span>${S.ui.input}</span><b>${img(r, 'ico sm')}${b.store[r] ?? 0} / ${inputBufferMax(b)}</b></div>`);
      }
      if (w?.carry) rows.push(`<div class="row"><span>${S.task.toDeliver}</span><b>${img(w.carry.res, 'ico sm')}${w.carry.qty}</b></div>`);
    }
    if (b.fire !== undefined) {
      rows.push(`<div class="row"><span class="neg">${S.health.burning}</span><div class="bar fire"><i style="width:${Math.round(b.fire)}%"></i></div></div>`);
    }
    if (b.type === 'wheat_farm') {
      const f = Math.round((b.fertility ?? 1) * 100);
      rows.push(`<div class="row"><span>${S.fields.fertility}</span><div class="bar"><i style="width:${f}%"></i></div><b>${f} %</b></div>`);
      if (b.fallow) rows.push(`<p class="note">${S.fields.fallowNote}</p>`);
      rows.push(`<button class="recruit" data-fallow="${b.id}" data-on="${b.fallow ? 0 : 1}">${b.fallow ? S.fields.sow : S.fields.fallow}</button>`);
      rows.push(`<p class="note">${S.fields.hint}</p>`);
    }
    if (b.type === 'barracks') {
      const mine = Object.values(sim.state.peasants).filter((p) => p.soldier && p.jobId === b.id).length;
      rows.push(`<div class="row"><span>${S.ui.soldiers}</span><b>${mine} / ${BALANCE.military.soldiersPerBarracks}</b></div>`);
      rows.push(`<div class="row"><span>${S.ui.upkeep}</span><b>${num(BALANCE.military.upkeep)} ${S.resourceGen.gold} / 10 s</b></div>`);
      rows.push(`<button class="recruit" data-recruit="${b.id}">${S.ui.recruit} · ${costHtml(BALANCE.military.recruitCost)}</button>`);
    }
    if (def.storage) {
      const items = Object.entries(b.store).filter(([, v]) => (v ?? 0) > 0);
      rows.push(`<div class="row"><span>${S.ui.capacity}</span><b>${storedTotal(b)} / ${capacityOf(b)}</b></div>`);
      rows.push(`<div class="grid">${items.map(([r, v]) => `<span>${img(r)}${v}</span>`).join('') || S.ui.empty}</div>`);
    }
    if (b.type === 'keep') {
      const s = sim.state;
      const taxIdx = s.tax - BALANCE.tax.min;
      const gpp = BALANCE.tax.goldPerPerson[taxIdx];
      (el.panel.querySelector('.taxlabel') as HTMLElement).textContent =
        `${S.tax[taxIdx]} · ${signed(Math.round(gpp * sim.population() * 10) / 10)} ${S.resource.gold.toLowerCase()} / 10 s`;
      const slider = el.panel.querySelector('input[name=tax]') as HTMLInputElement;
      if (document.activeElement !== slider) slider.value = String(s.tax);
      el.panel.querySelectorAll<HTMLElement>('[data-rations]').forEach((btn) => btn.classList.toggle('on', Number(btn.dataset.rations) === s.rations));
      const f = s.popularity.factors;
      const fRows = (Object.keys(f) as FactorId[])
        .map((k) => `<div class="row"><span>${S.factor[k]}</span><b class="${f[k] > 0 ? 'pos' : f[k] < 0 ? 'neg' : ''}">${signed(f[k])}</b></div>`)
        .join('');
      const t = totals(s);
      const food = FOOD_IDS.reduce((n, r) => n + (t[r] ?? 0), 0);
      const perPeriod = sim.population() * BALANCE.food.perPerson[s.rations];
      const periods = perPeriod > 0 ? Math.floor(food / perPeriod) : Infinity;
      const foodSecs = periods === Infinity ? '∞' : `${Math.round((periods * BALANCE.food.periodTicks) / 10)} s`;
      rows.push(`<h3>${S.ui.breakdown}</h3>${fRows}<div class="row sum"><span>${S.ui.popularity}</span><b>${fmt(s.popularity.value)} (${signed(s.popularity.trend)})</b></div>`);
      rows.push(`<div class="row"><span>${S.ui.housing}</span><b>${sim.population()} / ${sim.housing()}</b></div>`);
      rows.push(`<div class="row"><span>${S.ui.foodLeft}</span><b>${foodSecs}</b></div>`);
      rows.push(`<p class="note">${S.ui.arrive}</p>`);
      const sick = Object.values(s.peasants).filter((p) => p.sickUntil !== undefined).length;
      rows.push(`<h3>${S.health.title}</h3><div class="row"><span>${S.health.water}</span><b>${Math.round(s.water * 100)} %</b></div><div class="row"><span>${S.health.sick}</span><b>${sick}</b></div>`);
      rows.push(`<h3>${S.dues.title}</h3><div class="row"><span>${S.dues.tithe}</span><div class="rations"><button data-tithe="1" class="${s.dues.tithe ? 'on' : ''}">${S.dues.pay}</button><button data-tithe="0" class="${s.dues.tithe ? '' : 'on'}">${S.dues.refuse}</button></div></div><p class="note">${S.dues.titheNote}</p>`);
    }
    setHTML(live, rows.join(''));
  }

  function renderMission(): void {
    const ms = ctrl.sim.state.missions;
    if (ms.completed.length > missionsSeen) {
      const id = ms.completed[ms.completed.length - 1];
      const done = MISSIONS.find((x) => x.id === id)!;
      const fact = S.mission[id].fact;
      showToast(`${S.missionDone}: ${S.mission[id].title}. ${rewardText(done.reward)}${fact ? ` Věděl jsi? ${fact}` : ''}`, true);
      missionsSeen = ms.completed.length;
    }
    const m = MISSIONS[ms.index];
    if (!m) {
      el.mission.hidden = allDoneDismissed;
      setHTML(el.mission, `<div class="mtitle">${S.missionsAllDone}</div><button class="close" data-dismiss="1">✕</button>`);
      return;
    }
    const t = S.mission[m.id];
    const rows = m.objectives.map((o) => {
      const p = objectiveProgress(ctrl.sim, o);
      const ok = p.have >= p.need;
      const label = objectiveLabel(o);
      const count = p.need > 1 && o.kind !== 'reachSeason' ? `<em>${Math.min(p.have, p.need)}/${p.need}</em>` : '';
      return `<li class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i><span>${label}</span>${count}</li>`;
    });
    setHTML(el.mission, `
      <div class="mlabel">${S.chapter[m.chapter] ?? ''} · ${S.missionLabel} ${chapterPos(ms.index)}</div>
      <div class="mtitle">${t.title}</div>
      <p>${t.intro}</p>
      <ul>${rows.join('')}</ul>
      <div class="mreward">${rewardText(m.reward)}</div>`);
  }

  // Events: the card pauses the game until the player chooses; the speed before it comes back afterwards.
  let shownEvent: string | null = null;
  let shownCount = 0;
  let speedBeforeEvent = 1;
  el.event.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b?.dataset.choice || !shownEvent) return;
    const id = shownEvent;
    const r = ctrl.dispatch({ type: 'chooseEvent', choice: b.dataset.choice });
    if (!r.ok) return;
    const t = eventText(id, shownCount);
    const line = t?.result[b.dataset.choice] ?? '';
    showToast(t?.fact ? `${line} Věděl jsi? ${t.fact}` : line, true);
    shownEvent = null;
    el.event.hidden = true;
    ctrl.setSpeed(speedBeforeEvent || 1);
  });

  function renderEvent(): void {
    const active = ctrl.sim.state.events.active;
    if (!active || active === shownEvent) return;
    const def = eventById(active);
    shownCount = ctrl.sim.state.events.history.filter((h) => h.id === active).length;
    const t = eventText(active, shownCount);
    if (!def || !t) return;
    shownEvent = active;
    speedBeforeEvent = ctrl.speed;
    ctrl.setSpeed(0);
    el.event.innerHTML = `
      <div class="elabel">${S.eventLabel} · ${t.who}</div>
      <h2>${t.title}</h2>
      <p>${t.body}</p>
      <div class="echoices">${def.choices
        .map((c) => `<button data-choice="${c.id}" ${canChoose(ctrl.sim, c) ? '' : 'disabled'}>${t.choices[c.id]}</button>`)
        .join('')}</div>
      <div class="enote">${S.eventPaused}</div>`;
    el.event.hidden = false;
  }

  // Notices from the simulation (fire, robbery, sickness) as toasts, newest first.
  let noticesSeen = ctrl.sim.state.notices.length ? ctrl.sim.state.notices[ctrl.sim.state.notices.length - 1].tick : -1;
  function renderNotices(): void {
    const fresh = ctrl.sim.state.notices.filter((n) => n.tick > noticesSeen);
    if (!fresh.length) return;
    noticesSeen = fresh[fresh.length - 1].tick;
    const n = fresh[fresh.length - 1];
    const name = n.building ? S.building[n.building as BuildingId] ?? n.building : '';
    const text = n.kind === 'fire' ? S.notice.fire(name) : n.kind === 'fireOut' ? S.notice.fireOut(name) : n.kind === 'burned' ? S.notice.burned(name) : S.notice[n.kind];
    showToast(text, n.kind === 'fireOut');
  }

  function renderSeason(): void {
    const c = calendar(ctrl.sim.state.tick);
    setText(el.season.querySelector('b'), `${S.season[c.season]} · ${S.year} ${c.year}`);
    (el.season.querySelector('span') as HTMLElement).style.width = `${Math.round(c.progress * 100)}%`;
    el.season.dataset.s = String(c.season);
  }

  function render(): void {
    const sim = ctrl.sim;
    const s = sim.state;
    renderMission();
    renderSeason();
    renderEvent();
    renderNotices();
    const t = totals(s);
    setText(el.gold.querySelector('b'), fmt(s.gold));
    setText(el.pop.querySelector('b'), `${sim.population()} / ${sim.housing()}`);
    const tr = s.popularity.trend;
    setText(el.popularity.querySelector('b'), fmt(s.popularity.value));
    const em = el.popularity.querySelector('em')!;
    em.className = tr > 0 ? 'pos' : tr < 0 ? 'neg' : '';
    em.title = tr > 0 ? S.ui.trendUp : tr < 0 ? S.ui.trendDown : '';
    setText(em, `${tr > 0 ? '▲' : tr < 0 ? '▼' : '•'} ${signed(tr)}`);
    for (const r of TOP_RES) setText(el.res.querySelector(`[data-r="${r}"]`), String(t[r] ?? 0));
    el.speed.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === ctrl.speed));
    const m = ctrl.mode;
    el.builds.querySelectorAll<HTMLElement>('.bld').forEach((b) => {
      const id = b.dataset.b!;
      b.classList.toggle('on', (m.kind === 'build' && m.building === id) || (m.kind === 'demolish' && id === 'demolish'));
      if (id !== 'demolish') b.classList.toggle('poor', !canAfford(s, BALANCE.cost[id as BuildingId]));
    });
    if (panelFor !== ctrl.selected || (ctrl.selected !== null && !s.buildings[ctrl.selected])) renderPanelShell();
    renderPanelLive();
  }

  render();
  window.setInterval(render, 250);
}
