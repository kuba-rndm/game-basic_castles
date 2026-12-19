// Crisis mode screen (HTML): city panorama, the mayor's weekly letter, petitions and the decree board.
// Reads CrisisState and sends commands through dispatchCrisis; no game logic here.

import { CRISIS } from '../../config/balance';
import { crisisById, type PetitionChoice } from '../../config/crisis';
import { SC } from '../../config/scenarios.cs';
import { FACTS } from '../../config/facts.cs';
import { PEOPLE, type Person } from '../../config/people.cs';
import { portrait } from '../procgen/portrait';
import { BT } from '../../config/battles.cs';
import { canEnact, choiceAllowed, combinedEffects, createCrisis, dispatchCrisis, fatigueOf, garrisonShare, housesSaved, upkeepOf, type CrisisState, type WeekLog } from '../../sim/crisis/crisis';
import { drawPanorama } from '../procgen/panorama';
import { drawCityMap } from '../procgen/citymap';
import { CITY_MAPS, MAP_H, MAP_W } from '../../config/citymap';
import { CM } from '../../config/citymap.cs';
import { districtLoad } from '../../sim/crisis/districts';

const fmt = (n: number) => Math.round(n).toLocaleString('cs-CZ');
/** Pixels a petition card must be dragged sideways to count as an answer. */
const SWIPE = 90;
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function mountCrisis(root: HTMLElement, id: string, seed: number): void {
  const sc = crisisById(id)!;
  const T = SC.crises[id];
  const C = SC.crisis;
  let s: CrisisState = createCrisis(id, seed);
  let lastResult = '';
  let flash = '';
  let person = '';
  const mapDef = CITY_MAPS[id];
  const kind = sc.siege ? 'siege' : sc.fire ? 'fire' : sc.frost ? 'frost' : sc.harvest ? 'famine' : 'plague';
  let view = localStorage.getItem('crisisView') === 'map' && mapDef ? 'map' : 'pano';
  let district = '';
  (window as unknown as { crisis: unknown }).crisis = { get state() { return s; } };

  document.body.classList.add('sc-page');
  root.innerHTML = `
    <div class="sc-crisis">
      <header class="sc-top">
        <a class="sc-btn" href="?">${SC.menu.menu}</a>
        <div class="sc-ttl"><b>${T.name}</b><span>${T.place}</span></div>
        <div class="sc-week" data-k="week"></div>
      </header>
      <div class="sc-cgrid">
        <section class="sc-city">
          <div class="sc-views" data-k="views" data-view="${view}">
            ${mapDef ? `<div class="sc-vtabs" role="group" aria-label="${CM.viewLabel}"><button data-view="pano">${CM.tabs.pano}</button><button data-view="map">${CM.tabs.map}</button></div>` : ''}
            <div class="sc-pano"><canvas data-k="pano"></canvas><canvas class="sc-snow" data-k="snow"></canvas></div>
            ${mapDef ? `<div class="sc-map"><div class="sc-mapbox" style="aspect-ratio:${MAP_W}/${MAP_H}"><canvas data-k="map"></canvas><div class="sc-mlabels" data-k="mlabels"></div></div><div class="sc-minfo" data-k="minfo"></div></div>` : ''}
          </div>
          <div class="sc-stats" data-k="stats"></div>
          <div class="sc-chart" data-k="chart"></div>
        </section>
        <section class="sc-mid">
          <div class="sc-petition" data-k="petition" hidden></div>
          <article class="sc-letter" data-k="letter"></article>
          <section class="sc-people" data-k="people"></section>
        </section>
        <section class="sc-decrees">
          <div class="sc-dhead"><h3>${C.decreesTitle}</h3><span data-k="slots"></span></div>
          <div class="sc-dlist" data-k="decrees"></div>
          <div class="sc-flash" data-k="flash"></div>
          <button class="sc-next" data-k="next">${sc.fire ? C.nextHour : C.nextWeek}</button>
        </section>
      </div>
      <div class="sc-modal" data-k="modal" hidden></div>
    </div>`;
  const q = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
  const pano = q('pano') as HTMLCanvasElement;

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    flash = '';
    if (b.dataset.numbers) {
      showNumbers = !showNumbers;
      localStorage.setItem('crisisNumbers', showNumbers ? '1' : '0');
      render();
      return;
    }
    if (b.dataset.view) {
      view = b.dataset.view;
      localStorage.setItem('crisisView', view);
      q('views').dataset.view = view;
      renderMapInfo();
      return;
    }
    if (b.dataset.district) {
      district = district === b.dataset.district ? '' : b.dataset.district;
      renderMapInfo();
      return;
    }
    if (b.dataset.person !== undefined) {
      person = person === b.dataset.person ? '' : b.dataset.person;
      q('people').innerHTML = renderPeople();
      return;
    }
    if (b.dataset.enact) {
      const r = dispatchCrisis(s, { type: 'enact', id: b.dataset.enact });
      if (!r.ok) flash = C.why[r.reason] ?? '';
    } else if (b.dataset.repeal) dispatchCrisis(s, { type: 'repeal', id: b.dataset.repeal });
    else if (b.dataset.choice) {
      const pid = s.pending!;
      if (dispatchCrisis(s, { type: 'answer', choice: b.dataset.choice }).ok) lastResult = T.petitions[pid].results[b.dataset.choice];
    } else if (b.dataset.k === 'next') {
      const r = dispatchCrisis(s, { type: 'endWeek' });
      if (!r.ok) {
        flash = r.reason === 'pending' ? C.answerFirst : '';
        if (r.reason === 'pending') q('petition').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        lastResult = '';
        // On a phone the button sits below the decrees: bring the new report back into view.
        if (window.innerWidth <= 720) window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (b.dataset.again) {
      s = createCrisis(id, seed + 1 + s.week);
      lastResult = '';
    }
    render();
  });

  function statTile(label: string, value: string, delta = '', cls = ''): string {
    return `<div class="sc-stat ${cls}"><span>${label}</span><b>${value}</b>${delta ? `<em>${delta}</em>` : ''}</div>`;
  }

  /** Order bar with a danger zone and one line saying what moved it this turn. */
  function orderTile(ord: number, prev: WeekLog | undefined): string {
    const w = prev?.why;
    let why = `<small class="sc-why">${sc.fire ? C.orderHintFire : sc.siege ? C.orderHintSiege : C.orderHint}</small>`;
    if (w) {
      const before = s.history.length > 1 ? s.history[s.history.length - 2].order : sc.start.order;
      const total = Math.round(prev!.order - before);
      const L = C.moved;
      const parts: [string, number][] = [
        [L.petition, prev!.petition ?? 0], [L.decrees, w.decrees], [L.deaths, w.deaths], [L.hunger, w.hunger],
        [sc.fire ? L.houses : sc.siege ? L.walls : L.cold, w.cold], [L.unpaid, w.unpaid], [sc.siege && prev!.assault !== undefined && prev!.assault <= 1 ? L.repelled : L.calm, w.calm],
      ];
      // Round each part, then put the rounding remainder into the last item so the line always adds up.
      const rounded = parts.map(([k, v]) => [k, Math.round(v)] as [string, number]);
      rounded[rounded.length - 1][1] += total - rounded.reduce((a, [, v]) => a + v, 0);
      const txt = rounded.filter(([, v]) => v !== 0).map(([k, v]) => `${k} ${v > 0 ? '+' : '−'}${Math.abs(v)}`).join(', ');
      if (txt) why = `<small class="sc-why"><b class="${total < 0 ? 'neg' : 'pos'}">${total > 0 ? '+' : total < 0 ? '−' : ''}${Math.abs(total)}</b> ${C.whyLast}: ${txt}</small>`;
    }
    return `<div class="sc-stat sc-order ${ord < 25 ? 'warn' : ''}"><span>${C.stats.order}</span><b>${ord}</b><div class="sc-bar danger"><i style="width:${ord}%"></i></div>${why}</div>`;
  }

  /** Effect chips of a decree, derived from its numbers (so the card says what it does, not only prose). */
  function chips(d: { effects: object }): string {
    const K = C.chip;
    return Object.entries(d.effects)
      .filter(([k, v]) => v && K[k])
      .map(([k, v]) => {
        const [label, moreIsGood] = K[k];
        const up = (v as number) > 0;
        return `<i class="sc-chip ${up === moreIsGood ? 'good' : 'bad'}">${label} ${up ? '↑' : '↓'}</i>`;
      })
      .join('');
  }

  /** Petition effects: arrows by default (how much, not how many), exact numbers when the player asks for them. */
  let showNumbers = localStorage.getItem('crisisNumbers') === '1';

  /** What a petition choice does, so no cost is hidden behind the wording: arrows, or numbers when switched on. */
  function effectNote(c: PetitionChoice, label: string): string {
    const E = C.effect;
    const sign = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
    // 1 to 3 arrows by size: [threshold for two, threshold for three].
    const arrows = (n: number, two: number, three: number) => (n > 0 ? '▲' : '▼').repeat(Math.abs(n) >= three ? 3 : Math.abs(n) >= two ? 2 : 1);
    const v = (name: string, n: number, two: number, three: number) => (showNumbers ? `${name} ${sign(n)}` : `${name} ${arrows(n, two, three)}`);
    const out: string[] = [];
    if (c.order) out.push(v(E.order, c.order, 5, 10));
    if (c.gold && (!showNumbers || !label.includes('kop'))) out.push(v(E.gold, c.gold, 80, 160));
    if (c.food) out.push(v(E.food, c.food, 6, 12));
    if (c.fuel) out.push(v(sc.siege ? E.powder : E.fuel, c.fuel, 12, 25));
    if (c.men) out.push(v(E.men, c.men, 40, 150));
    if (c.walls) out.push(v(E.walls, c.walls, 5, 10));
    if (c.enemy) out.push(v(E.enemy, c.enemy, 1500, 3500));
    if (c.sick) out.push(showNumbers ? `${E.sick} +${c.sick}` : `${E.sick} ${arrows(c.sick, 6, 12)}`);
    if (c.seedGrain) out.push(v(E.seed, c.seedGrain, 6, 12));
    if (c.leave) out.push(E.leave);
    if (c.needs && !s.decrees.includes(c.needs)) out.push(E.needs(T.decrees[c.needs]?.name ?? c.needs));
    if (c.mod) out.push(E.later(c.mod.weeks >= 90 ? 0 : c.mod.weeks, !!sc.fire));
    return out.length ? ` <small class="sc-eff">${out.join(' · ')}</small>` : '';
  }

  /** Choice label: without the numbers in brackets while the player plays by arrows. */
  function choiceLabel(label: string): string {
    return showNumbers ? label : label.replace(/ \([^)]*\d[^)]*\)/g, '');
  }

  /** The character who cares about this petition (their portrait goes on the card), if any. */
  function petitioner(pid: string): Person | undefined {
    return (PEOPLE[sc.id] ?? []).find((p) => p.likes[pid]);
  }

  function renderStats(prev: WeekLog | undefined): string {
    if (sc.siege) {
      const ord = Math.round(s.order);
      const nextAssault = sc.siege.assaults.find((w) => w >= s.week);
      const foodWeeks = s.food / Math.max(0.01, sc.siege.mouths * combinedEffects(s).eat);
      return [
        statTile(C.stats.defenders, fmt(s.pop), prev?.died ? `<i class="neg">−${fmt(prev.died)}</i>` : C.outOf(sc.start.pop)),
        statTile(C.stats.walls, `${Math.round(s.walls)} %`, C.wallState(s.walls), s.walls < 50 ? 'warn' : ''),
        statTile(C.stats.enemy, fmt(s.enemy), nextAssault !== undefined ? C.assaultSoon(nextAssault - s.week) : '', nextAssault !== undefined && nextAssault - s.week <= 1 ? 'warn' : ''),
        statTile(C.stats.powder, C.barrels(s.fuel), '', s.fuel < 8 ? 'warn' : ''),
        statTile(C.stats.food, C.amount.food(s.food), C.foodWeeks(foodWeeks), foodWeeks < 3 ? 'warn' : ''),
        statTile(C.stats.gold, C.amount.gold(s.gold), (() => { const inc = Math.round((s.pop / 1000) * CRISIS.incomePer1000 * combinedEffects(s).income); return C.goldNet(inc - upkeepOf(s), inc, upkeepOf(s)); })()),
        orderTile(ord, prev),
      ].join('');
    }
    if (sc.fire) {
      const standing = Math.max(0, sc.fire.houses - s.burned - s.burning);
      const wind = sc.fire.wind[Math.min(s.week, sc.fire.wind.length - 1)];
      const ord = Math.round(s.order);
      return [
        statTile(C.stats.standing, fmt(standing), `z ${sc.fire.houses}`),
        statTile(C.stats.burning, fmt(s.burning), prev ? (() => { const b0 = s.history.length > 1 ? s.history[s.history.length - 2].burning! : sc.fire!.burning; const dd = Math.round(s.burning - b0); return dd ? `<i class="${dd > 0 ? 'neg' : 'pos'}">${dd > 0 ? '+' : '−'}${Math.abs(dd)}</i>` : ''; })() : '', s.burning > 20 ? 'warn' : ''),
        statTile(C.stats.burned, fmt(s.burned)),
        statTile(C.stats.dead, fmt(s.dead), prev?.died ? `<i class="neg">+${fmt(prev.died)}</i>` : ''),
        statTile(C.stats.wind, C.wind(wind)),
        statTile(C.stats.gold, C.amount.gold(s.gold), upkeepOf(s) ? C.upkeepHour(upkeepOf(s)) : ''),
        orderTile(ord, prev),
      ].join('');
    }
    const k = s.pop / 1000;
    const foodWeeks = s.food / Math.max(0.01, k * CRISIS.eatPer1000);
    const d = (now: number, before: number | undefined, invert = false) => {
      if (before === undefined) return '';
      const diff = Math.round(now - before);
      if (!diff) return '';
      const good = invert ? diff < 0 : diff > 0;
      return `<i class="${good ? 'pos' : 'neg'}">${diff > 0 ? '+' : ''}${fmt(diff)}</i>`;
    };
    const eff = combinedEffects(s);
    const income = Math.round(k * CRISIS.incomePer1000 * eff.income);
    const net = income - upkeepOf(s);
    const inflow = sc.trade.food * eff.trade + eff.foodIn;
    const eaten = k * CRISIS.eatPer1000 * eff.eat;
    const drain = eaten - inflow;
    const foodLeft = drain <= 0.05 ? 99 : s.food / drain;
    const milledNow = prev && prev.milled < 0.95 ? Math.round(prev.milled * 100) : 100;
    const tiles = [
      statTile(C.stats.pop, fmt(s.pop), d(s.pop, prev && s.history.length > 1 ? s.history[s.history.length - 2].pop : sc.start.pop)),
      sc.plague ? statTile(C.stats.sick, fmt(s.sick), '', s.sick > s.pop * 0.03 ? 'warn' : '') : '',
      sc.frost ? statTile(C.stats.temp, `${sc.frost.temp[Math.min(s.week, sc.frost.temp.length - 1)]} °C`.replace('-', '−'), '', 'cold') : '',
      statTile(C.stats.dead, fmt(s.dead), prev?.died ? `<i class="neg">+${fmt(prev.died)}</i>` : ''),
      statTile(C.stats.food, C.amount.food(s.food), drain <= 0.05 ? C.foodGrowing : C.foodWeeks(foodLeft), foodLeft < 3 ? 'warn' : ''),
      sc.frost && milledNow < 100 ? statTile(C.stats.mills, `${milledNow} %`, C.millsFrozen, 'warn') : '',
      sc.harvest ? statTile(C.stats.seed, C.amount.food(s.seedGrain), s.week <= sc.harvest.week ? C.harvestIn(sc.harvest.yieldPerSeed, sc.harvest.week + 1) : '') : '',
      sc.frost ? statTile(C.stats.fuel, C.amount.fuel(s.fuel), '', s.fuel < 10 ? 'warn' : '') : '',
      statTile(C.stats.gold, C.amount.gold(s.gold), C.goldNet(net, income, upkeepOf(s)), net < 0 && s.gold < -net * 3 ? 'warn' : ''),
    ];
    const ord = Math.round(s.order);
    tiles.push(orderTile(ord, prev));
    return tiles.join('');
  }

  /** A week after a petition was answered, the people who cared about it speak up (a quote with their face). */
  function voices(): string {
    const h = s.history[s.history.length - 2];
    if (!h?.answer) return '';
    const [pid, cid] = h.answer;
    const V = C.voices;
    return (PEOPLE[sc.id] ?? [])
      .filter((p) => p.likes[pid])
      .map((p) => {
        const pleased = p.likes[pid].includes(cid);
        const pool = pleased ? V.up : V.down;
        const line = pool[(p.id.length + s.week) % pool.length];
        return `<p class="sc-voice ${pleased ? 'up' : 'down'}"><img src="${portrait(sc.id + p.id, p.look)}" alt=""><span><b>${esc(p.name)}:</b> ${line}</span></p>`;
      })
      .join('');
  }

  function renderLetter(prev: WeekLog | undefined): string {
    if (!prev) return `<h3>${T.name}</h3><p class="sc-intro">${T.intro}</p><p class="sc-goal">${sc.fire ? C.goalFire : sc.siege ? C.goalSiege : C.goal(sc.weeks)}</p><p class="sc-how">${C.how}</p><p class="sc-sign">${esc(T.mayor)}</p>`;
    const R = C.report;
    const lines: string[] = [];
    if (sc.siege) {
      if (prev.assault !== undefined) lines.push(prev.assault > 1 ? R.siegeBroken : prev.assault > 0.85 ? R.siegeClose : R.siegeRepelled);
      const shot = Math.round((s.history.length > 1 ? s.history[s.history.length - 2].walls! : sc.siege.walls) - prev.walls!);
      if (shot > 0) lines.push(R.siegeShot(shot));
      else if (shot < 0) lines.push(R.siegeFixed(-shot));
      if (prev.died) lines.push(R.siegeDied(prev.died));
      if (prev.enemyLost && prev.enemyLost >= 1) lines.push(R.siegeEnemy(Math.round(prev.enemyLost)));
      if (prev.cold > 0.05) lines.push(R.siegeNoPowder);
      if (prev.hunger > 0.02) lines.push(R.siegeHunger);
      if (s.walls < 35) lines.push(R.siegeWallsLow);
      if (prev.unpaid) lines.push(R.siegeUnpaid);
      const m = s.order >= 50 ? R.siegeMood.calm : s.order >= 25 ? R.siegeMood.uneasy : R.siegeMood.angry;
      lines.push(m[s.week % m.length]);
      return `<div class="sc-lhead">${C.reportSiege} · ${C.week(s.week, sc.weeks)}</div><p>${C.letterOpenSiege}</p>${lines.map((l) => `<p>${l}</p>`).join('')}${voices()}<p class="sc-sign">${R.sign(esc(T.mayor))}</p>`;
    }
    if (sc.fire) {
      lines.push(prev.lit && prev.lit >= 0.5 ? R.fireLit(Math.round(prev.lit)) : R.fireNoLit);
      if (prev.doused && prev.doused >= 0.5) lines.push(R.fireDoused(Math.round(prev.doused)));
      lines.push(R.fireBurning(Math.round(s.burning)));
      if (prev.died) lines.push(R.fireDied(prev.died));
      lines.push(R.fireWind(C.wind(sc.fire.wind[Math.min(s.week, sc.fire.wind.length - 1)])));
      if (prev.unpaid) lines.push(R.fireUnpaid);
      const m = s.order >= 50 ? R.fireMood.calm : s.order >= 25 ? R.fireMood.uneasy : R.fireMood.angry;
      lines.push(m[s.week % m.length]);
      return `<div class="sc-lhead">${C.reportHour} · ${C.hour(s.week, sc.weeks)}</div>${lines.map((l) => `<p>${l}</p>`).join('')}${voices()}<p class="sc-sign">${R.sign(esc(T.mayor))}</p>`;
    }
    if (prev.temp !== undefined) lines.push(R.temp(prev.temp));
    if (prev.harvested > 0) lines.push(R.harvest(Math.round(prev.harvested)));
    else if (sc.harvest && s.week <= sc.harvest.week) lines.push(R.seedLeft(Math.round(s.seedGrain), sc.harvest.week - s.week));
    if (sc.plague) lines.push(prev.sick < 1 ? R.sickNone : prev.sick < s.pop * 0.02 ? R.sickFew(prev.sick) : R.sickMany(prev.sick));
    lines.push(prev.died ? R.died(prev.died) : R.noneDied);
    if (prev.fled) lines.push(R.fled(prev.fled));
    if (prev.milled < 0.95) lines.push(R.mills);
    if (prev.hunger > 0.02) lines.push(R.hunger);
    else if (s.food < (s.pop / 1000) * 3) lines.push(R.foodLow);
    if (prev.cold > 0.05) lines.push(R.cold);
    if (prev.unpaid) lines.push(R.unpaid);
    const mood = s.order >= 50 ? R.calm : s.order >= 25 ? R.uneasy : R.angry;
    lines.push(mood[s.week % mood.length]);
    return `<div class="sc-lhead">${C.reportTitle} · ${C.week(s.week, sc.weeks)}</div>
      <p>${C.letterOpen}</p>${lines.map((l) => `<p>${l}</p>`).join('')}
      ${voices()}<p class="sc-sign">${R.sign(esc(T.mayor))}</p>`;
  }

  function renderPetition(): string {
    const p = sc.petitions.find((x) => x.id === s.pending)!;
    const t = T.petitions[p.id];
    const btns = p.choices
      .map((c) => `<button data-choice="${c.id}" ${choiceAllowed(s, c) ? '' : 'disabled'}>${choiceLabel(t.choices[c.id])}${effectNote(c, t.choices[c.id])}</button>`)
      .join('');
    const who = petitioner(p.id);
    const face = who ? `<img class="sc-pface" src="${portrait(sc.id + who.id, who.look)}" alt="">` : '';
    return `<div class="sc-phead">${face}<div><div class="sc-plabel">${C.petition} · ${t.who}</div><h3>${t.title}</h3></div></div><p>${t.body}</p>${factNote(FACTS[sc.id]?.petitions[p.id])}<div class="sc-choices">${btns}</div>
      ${p.choices.length === 2 && p.choices.every((c) => choiceAllowed(s, c)) && coarse ? `<p class="sc-swipe"><span>← ${choiceLabel(t.choices[p.choices[0].id])}</span><span>${choiceLabel(t.choices[p.choices[1].id])} →</span></p>` : ''}
      <button class="sc-numbers" data-numbers="1" aria-pressed="${showNumbers}">${showNumbers ? C.hideNumbers : C.showNumbers}</button>`;
  }

  /** "Věděli jste?" line: one sourced fact (docs/scenare-fakta.md), or nothing. */
  function factNote(fact: string | undefined): string {
    return fact ? `<p class="sc-fact"><b>${C.didYouKnow}</b> ${fact}</p>` : '';
  }

  /** How a character stands toward you: +1 for every answer they wanted, -1 for every other answer to their petitions. */
  function attitude(p: Person): number {
    let n = 0;
    for (const [pid, want] of Object.entries(p.likes)) if (s.answers[pid]) n += want.includes(s.answers[pid]) ? 1 : -1;
    return n;
  }

  function renderPeople(): string {
    const list = PEOPLE[sc.id] ?? [];
    if (!list.length) return '';
    const P = C.people;
    const chips = list
      .map((p) => `<button data-person="${p.id}" class="sc-pchip ${person === p.id ? 'on' : ''}" aria-expanded="${person === p.id}"><img src="${portrait(sc.id + p.id, p.look)}" alt=""><span><b>${esc(p.name)}</b><small>${esc(p.role)}</small></span></button>`)
      .join('');
    const p = list.find((x) => x.id === person);
    let detail = '';
    if (p) {
      const a = attitude(p);
      const mood = Object.keys(p.likes).length === 0 ? '' : `<p class="sc-pmood ${a > 0 ? 'up' : a < 0 ? 'down' : ''}">${P.mood(a)}</p>`;
      detail = `<div class="sc-pdetail"><img src="${portrait(sc.id + p.id, p.look)}" alt=""><div><h4>${esc(p.name)}</h4><p class="sc-prole">${esc(p.role)}</p>
        <p><b>${P.wants}</b> ${esc(p.wants)}</p><p class="sc-fact"><b>${P.real}</b> ${esc(p.real)}</p>${mood}</div></div>`;
    }
    return `<h3>${P.title}</h3><div class="sc-pchips">${chips}</div>${detail}`;
  }

  function renderDecrees(): string {
    return sc.decrees
      .map((d) => {
        const on = s.decrees.includes(d.id);
        const t = T.decrees[d.id];
        const r = canEnact(s, d.id);
        const price = [d.cost ? C.cost(d.cost) : '', d.upkeep ? (sc.fire ? C.upkeepPerHour : C.upkeep)(d.upkeep) : ''].filter(Boolean).join(' · ') || C.free;
        const btn = on
          ? `<button data-repeal="${d.id}">${C.repeal}</button>`
          : `<button data-enact="${d.id}" class="${r.ok ? '' : 'dim'}">${C.enact}</button>`;
        return `<div class="sc-decree ${on ? 'on' : ''}"><div><b>${t.name}</b>${on ? `<span class="sc-tag">${C.inForce}</span>` : ''}<p>${t.desc}</p>${factNote(FACTS[sc.id]?.decrees[d.id])}<div class="sc-chips">${chips(d)}</div><small>${price}</small></div>${btn}</div>`;
      })
      .join('');
  }

  function renderChart(): string {
    if (s.history.length < 2) return '';
    const W = 300;
    const H = 60;
    const n = sc.weeks;
    const pts = (vals: number[]) => vals.map((v, i) => `${((i / n) * W).toFixed(1)},${(H - v * H).toFixed(1)}`).join(' ');
    const pop = sc.siege ? [sc.siege.walls / 100, ...s.history.map((h) => (h.walls ?? 0) / 100)] : sc.fire ? [1, ...s.history.map((h) => 1 - ((h.burned ?? 0) + (h.burning ?? 0)) / sc.fire!.houses)] : [1, ...s.history.map((h) => h.pop / sc.start.pop)];
    const ord = [sc.start.order / 100, ...s.history.map((h) => h.order / 100)];
    return `<div class="sc-clabel">${C.chart}: <span class="l-pop">${sc.siege ? C.stats.walls : sc.fire ? C.stats.standing : C.stats.pop}</span> <span class="l-ord">${C.stats.order}</span></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline class="l-pop" points="${pts(pop)}"/><polyline class="l-ord" points="${pts(ord)}"/></svg>`;
  }

  /** Chronicle of your rule: one line per turn where something was decided or people died. */
  function renderChronicle(): string {
    const K = C.chronicle;
    const lines: string[] = [];
    let before: string[] = [];
    s.history.forEach((h, i) => {
      const on = h.on ?? before;
      const parts: string[] = [];
      const added = on.filter((d) => !before.includes(d)).map((d) => T.decrees[d]?.name ?? d);
      const dropped = before.filter((d) => !on.includes(d)).map((d) => T.decrees[d]?.name ?? d);
      if (added.length) parts.push(K.enacted(added.join(', ')));
      if (dropped.length) parts.push(K.repealed(dropped.join(', ')));
      if (h.answer) {
        const t = T.petitions[h.answer[0]];
        if (t) parts.push(`${t.title}: ${t.choices[h.answer[1]].replace(/ \([^)]*\)/g, '').toLowerCase()}`);
      }
      if (h.died >= 1) parts.push(K.died(Math.round(h.died)));
      if (sc.siege && h.assault !== undefined) parts.push(h.assault > 1 ? K.breached : K.repelled);
      before = on;
      if (parts.length) lines.push(`<li><b>${K.turn(i + 1, !!sc.fire)}</b> ${parts.join(' · ')}</li>`);
    });
    return lines.length ? `<h3>${K.title}</h3><ol class="sc-chron">${lines.join('')}</ol>` : '';
  }

  function renderModal(): string {
    const o = s.outcome!;
    const O = C.outcome;
    const pct = Math.round((s.pop / sc.start.pop) * 100);
    const head = o.kind === 'fallen' ? O.fallen : o.kind === 'won' ? (sc.siege ? O.siegeWon : O.won) : o.kind === 'revolt' ? O.revolt : O.empty;
    const mood = s.order < 20 ? ` ${O.hated}` : s.order >= 60 ? ` ${O.loved}` : '';
    if (sc.fire && o.kind === 'won') {
      const saved = Math.round(housesSaved(s) * 100);
      const tables = s.answers.tables === 'save' ? O.tablesSaved : O.tablesLost;
      return `<div class="sc-mcard"><h2>${s.week < sc.weeks ? O.fireOut : O.dawn}</h2><div class="sc-stars">${'★'.repeat(o.stars)}${'☆'.repeat(3 - o.stars)}</div><p class="sc-stitle">${O.fireStars[o.stars]}</p>
        <p>${O.fireBody(saved, C.houses(Math.round(s.burned)))} ${tables}</p>
        <p class="sc-msum">${C.stats.dead}: ${fmt(s.dead)} · ${C.hour(s.week, sc.weeks)}</p>
        ${renderChronicle()}<h3>${O.really}</h3><p class="sc-hist">${T.history}</p>
        <div class="sc-mbtns"><button data-again="1">${O.again}</button><a class="sc-btn" href="?">${SC.menu.menu}</a></div></div>`;
    }
    const body = o.kind === 'fallen' ? O.fallenBody : o.kind === 'won' ? (sc.siege ? O.siegeBody(BT.ui.men(s.pop), Math.round(garrisonShare(s) * 100)) : O.wonBody(pct) + mood) : o.kind === 'revolt' ? (sc.siege ? O.siegeRevolt : O.revoltBody) : O.emptyBody;
    const stars = o.kind === 'won' ? `<div class="sc-stars">${'★'.repeat(o.stars)}${'☆'.repeat(3 - o.stars)}</div><p class="sc-stitle">${(sc.siege ? O.siegeStars : O.stars)[o.stars]}</p>` : '';
    return `<div class="sc-mcard"><h2>${head}</h2>${stars}<p>${body}</p>
      <p class="sc-msum">${C.stats.dead}: ${fmt(s.dead)}${sc.siege || sc.fire ? '' : ` · ${C.stats.fled}: ${fmt(s.fled)}`} · ${(sc.fire ? C.hour : C.week)(s.week, sc.weeks)}</p>
      ${renderChronicle()}<h3>${O.really}</h3><p class="sc-hist">${T.history}</p>
      <div class="sc-mbtns"><button data-again="1">${O.again}</button><a class="sc-btn" href="?">${SC.menu.menu}</a></div></div>`;
  }

  /** One line about a quarter, from the same numbers the map is drawn from. */
  function districtStatus(d: string): string {
    const L = districtLoad(s)[d];
    const S = CM.status;
    if (sc.fire) {
      const all = Math.round(L.weight * sc.fire.houses);
      return S.fire(Math.round(L.hit * all), Math.round(L.lost * all), all);
    }
    if (sc.siege) return S.siege(L.hit);
    if (sc.plague) return S.plague(Math.round(L.hit * L.weight * s.pop));
    return sc.frost ? S.frost(L.hit) : S.famine(L.hit);
  }

  function renderMapInfo(): void {
    if (!mapDef) return;
    const load = districtLoad(s);
    const names = CM.districts[id];
    q('mlabels').innerHTML = mapDef.districts
      .map((d) => {
        const L = load[d.id];
        const lvl = L.hit + L.lost <= 0 ? '' : L.hit + L.lost < 0.34 ? 'some' : 'much';
        const style = `left:${(d.x / MAP_W) * 100}%;top:${(d.y / MAP_H) * 100}%;width:${(d.w / MAP_W) * 100}%;height:${(d.h / MAP_H) * 100}%`;
        return `<button data-district="${d.id}" class="${lvl} ${district === d.id ? 'on' : ''}" style="${style}" aria-pressed="${district === d.id}"><span>${names[d.id].name}</span></button>`;
      })
      .join('');
    const legend = CM.legend[kind].map(([k, t]) => `<span><i class="sc-lg ${k}"></i>${t}</span>`).join('');
    const info = district ? `<p class="sc-mdist"><b>${names[district].name}.</b> ${districtStatus(district)} <span>${names[district].note}</span></p>` : `<p class="sc-mdist dim">${CM.pick}</p>`;
    q('minfo').innerHTML = `${info}<p class="sc-mlegend">${legend}</p><p class="sc-mnote">${CM.schematic}</p>`;
  }

  let lastPanoKey = '';
  function render(): void {
    const prev = s.history[s.history.length - 1];
    q('week').textContent = (sc.fire ? C.hour : C.week)(Math.min(s.week + 1, sc.weeks), sc.weeks);
    q('stats').innerHTML = renderStats(prev);
    q('letter').innerHTML = (lastResult ? `<p class="sc-result">${lastResult}</p>` : '') + renderLetter(prev);
    const pet = q('petition');
    pet.hidden = !s.pending;
    if (s.pending) pet.innerHTML = renderPetition();
    q('slots').textContent = C.slots(s.decrees.length, sc.decrees.length, fatigueOf(s), !!sc.fire);
    q('decrees').innerHTML = renderDecrees();
    q('people').innerHTML = renderPeople();
    q('flash').textContent = flash;
    (q('next') as HTMLButtonElement).classList.toggle('dim', !!s.pending);
    q('chart').innerHTML = renderChart();
    const modal = q('modal');
    modal.hidden = !s.outcome;
    if (s.outcome) modal.innerHTML = renderModal();
    const key = `${s.week}|${s.decrees.join()}|${Math.round(s.order / 10)}|${s.outcome ? 1 : 0}`;
    if (key !== lastPanoKey) {
      lastPanoKey = key;
      const c = drawPanorama({
        kind,
        walls: sc.siege ? s.walls / 100 : 1,
        burning: sc.fire ? s.burning / sc.fire.houses : 0,
        burned: sc.fire ? s.burned / sc.fire.houses : 0,
        sick: s.sick / Math.max(1, s.pop),
        dead: s.dead / sc.start.pop,
        warmth: s.fuel / Math.max(1, sc.start.fuel),
        order: s.order,
        gatesClosed: s.decrees.includes('gates') || !!sc.siege,
        fires: s.decrees.includes('burnhouses'),
        pits: s.decrees.includes('burials'),
        week: s.week,
      });
      pano.width = c.width;
      pano.height = c.height;
      pano.getContext('2d')!.drawImage(c, 0, 0);
    }
    if (mapDef) {
      const last = s.history[s.history.length - 1];
      const m = drawCityMap(id, mapDef, {
        kind,
        load: districtLoad(s),
        dead: s.dead / sc.start.pop,
        order: s.order,
        enemy: sc.siege ? s.enemy / sc.siege.enemy : 0,
        harvested: !!sc.harvest && s.week > sc.harvest.week,
        milled: last?.milled ?? 1,
        decrees: s.decrees,
      });
      const cv = q('map') as HTMLCanvasElement;
      cv.width = m.width;
      cv.height = m.height;
      cv.getContext('2d')!.drawImage(m, 0, 0);
      renderMapInfo();
    }
  }

  // Swipe on a touch screen: a petition with two answers can be dragged left (first answer) or right (second).
  {
    const card = q('petition');
    let sx = 0, sy = 0, dx = 0, drag = false;
    const two = () => { const b = [...card.querySelectorAll<HTMLButtonElement>('button[data-choice]')]; return b.length === 2 && b.every((x) => !x.disabled) ? b : null; };
    const reset = () => { drag = false; dx = 0; card.style.transform = ''; card.style.transition = ''; card.classList.remove('left', 'right'); };
    card.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !two() || (e.target as HTMLElement).closest('button')) return;
      sx = e.clientX; sy = e.clientY; dx = 0; drag = true;
    });
    card.addEventListener('pointermove', (e) => {
      if (!drag) return;
      dx = e.clientX - sx;
      if (Math.abs(e.clientY - sy) > Math.abs(dx) + 12) return reset();
      card.style.transition = 'none';
      card.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
      card.classList.toggle('left', dx < -SWIPE / 2);
      card.classList.toggle('right', dx > SWIPE / 2);
    });
    const end = () => {
      if (!drag) return;
      const b = two();
      const pickBtn = b && Math.abs(dx) >= SWIPE ? b[dx < 0 ? 0 : 1] : null;
      reset();
      pickBtn?.click();
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', reset);
  }

  if (sc.frost) snowfall(q('snow') as HTMLCanvasElement);
  render();
}

/** Light snowfall over the panorama (pixel flakes on a 2x grid). */
function snowfall(cv: HTMLCanvasElement): void {
  cv.width = 256;
  cv.height = 120;
  const ctx = cv.getContext('2d')!;
  const flakes = Array.from({ length: 70 }, (_, i) => ({ x: (i * 37) % 256, y: (i * 53) % 120, v: 0.15 + ((i * 7) % 10) / 40 }));
  const step = () => {
    if (!cv.isConnected) return;
    ctx.clearRect(0, 0, 256, 120);
    ctx.fillStyle = '#fbfdff';
    for (const f of flakes) {
      f.y += f.v;
      f.x += Math.sin(f.y / 9) * 0.15;
      if (f.y > 120) f.y = 0;
      ctx.fillRect(Math.round(f.x) % 256, Math.round(f.y), 1, 1);
    }
    requestAnimationFrame(step);
  };
  step();
}
