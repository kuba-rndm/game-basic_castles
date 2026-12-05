// Battle mode screen: pixel map on a canvas, squad cards, real-time or turn-based play.
// Reads BattleState and sends orders through dispatchBattle; the AI side runs inside tickBattle.

import { BATTLE, TICKS_PER_SECOND } from '../../config/balance';
import { battleById } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { SC } from '../../config/scenarios.cs';
import {
  createBattle, dispatchBattle, insideMask, isBreakable, men, tickBattle, Tile, tileIndexAt, type BattleState, type Order, type Squad,
} from '../../sim/battle/battle';
import { drawFire, drawFlag, drawFx, drawSquad, renderMap, TS } from './battleArt';

const TICK_MS = 1000 / TICKS_PER_SECOND;

export function mountBattle(root: HTMLElement, id: string, seed: number): void {
  const sc = battleById(id)!;
  const T = BT.battles[id];
  const U = BT.ui;
  let s: BattleState = createBattle(id, seed);
  let selected: number | null = null;
  /** Orders go to every squad of the player's army (the "all" button). */
  let selectAll = false;
  let turnMode = matchMedia('(pointer: coarse)').matches;
  let speed = 0; // paused until the intro is closed
  let turnLeft = 0;
  let acc = 0;
  let prev = new Map<number, { x: number; y: number }>();
  let alpha = 0;
  let map = renderMap(s);
  let mapVersion = s.mapVersion;
  let hpKey = '';
  let notesSeen = 0;
  let marker: { x: number; y: number; t: number } | null = null;
  /** Last enemy squad the player tapped (shown in the hint line). */
  let inspect: number | null = null;
  let toastUntil = 0;
  (window as unknown as { battle: unknown }).battle = { get state() { return s; } };

  document.body.classList.add('sc-page', 'sc-battle-page');
  root.innerHTML = `
    <div class="sc-battle">
      <header class="sc-top">
        <a class="sc-btn" href="?">${U.menu}</a>
        <div class="sc-ttl"><b>${T.name}</b><span>${T.place}</span></div>
        <div class="sc-clock" data-k="clock"></div>
        <div class="sc-cap" data-k="cap"><span>${U.capture}</span><div class="sc-bar"><i></i></div></div>
        <div class="sc-modes">
          <button data-mode="rt">${U.realtime}</button><button data-mode="turn">${U.turns}</button>
        </div>
        <div class="sc-speed" data-k="speed"></div>
      </header>
      <div class="sc-field" data-k="field"><canvas data-k="cv"></canvas><div class="sc-toast" data-k="toast" hidden></div></div>
      <footer class="sc-units">
        <button class="sc-zoom" data-zoom="1" data-k="zoom" hidden></button>
        <div class="sc-cardsb" data-k="cards"></div>
        <div class="sc-hint" data-k="hint"></div>
      </footer>
      <div class="sc-modal" data-k="modal"></div>
    </div>`;
  const q = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
  const cv = q('cv') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  cv.width = s.w * TS;
  cv.height = s.h * TS;
  const field = q('field');

  // Fit the whole map; on a narrow portrait screen fill the height instead and let the map pan sideways.
  let fitted = false;
  /** Narrow screens: true = close-up that pans sideways, false = the whole map at once. */
  let closeUp = true;
  const fit = () => {
    const r = field.getBoundingClientRect();
    let k = Math.min(r.width / cv.width, r.height / cv.height);
    const canZoom = r.width / cv.width < 1.6 && r.height / cv.height > (r.width / cv.width) * 1.4;
    const narrow = canZoom && closeUp;
    if (narrow) k = Math.min(r.height / cv.height, 2.4);
    const zb = q('zoom');
    zb.hidden = !canZoom;
    zb.textContent = closeUp ? U.wholeMap : U.closeUp;
    const scale = k >= 2 && !narrow ? Math.floor(k) : k;
    cv.style.width = `${Math.floor(cv.width * scale)}px`;
    cv.style.height = `${Math.floor(cv.height * scale)}px`;
    field.classList.toggle('pan', narrow);
    if (narrow && !fitted) field.scrollLeft = (cv.width * scale - r.width) / 2;
    if (!narrow) field.scrollLeft = 0;
    fitted = true;
  };
  new ResizeObserver(fit).observe(field);

  const mine = () => Object.values(s.squads).filter((x) => x.side === sc.player);
  const isSiege = (x: Squad) => x.kind === 'ram' || x.kind === 'catapult' || x.kind === 'cannon';

  // ---------- input ----------
  // A tap gives orders; a drag pans the map on narrow screens, so act on release and only if the finger stayed put.
  let down: { x: number; y: number; scroll: number } | null = null;
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, scroll: field.scrollLeft }; });
  cv.addEventListener('pointerup', (e) => {
    const d0 = down;
    down = null;
    if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 8 || Math.abs(field.scrollLeft - d0.scroll) > 4) return;
    if (s.outcome) return;
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * s.w;
    const y = ((e.clientY - r.top) / r.height) * s.h;
    let hit: Squad | undefined;
    let bd = 0.9;
    for (const t of Object.values(s.squads)) {
      const d = Math.hypot(t.x - x, t.y - y + 0.2);
      if (d < bd) { bd = d; hit = t; }
    }
    if (hit && hit.side === sc.player) {
      selected = hit.id;
      selectAll = false;
      return renderUi();
    }
    if (hit) inspect = hit.id;
    const targets = selectAll ? mine().filter((m) => !m.routed) : selected !== null && s.squads[selected] ? [s.squads[selected]] : [];
    if (!targets.length) return renderUi();
    const tile = tileIndexAt(s, x, y);
    const tt = s.tiles[tile];
    let any = false;
    for (const sel of targets) {
      let order: Order;
      const ranged = sel.kind === 'archers' || sel.kind === 'gunners';
      if (sel.kind === 'ladders' && tt === Tile.Wall) order = { t: 'ladder', tile }; // a manned wall is still a wall to climb
      else if (hit && !isSiege(sel)) order = { t: 'attack', id: hit.id };
      else if (isSiege(sel) && isBreakable(tt) && (sel.kind !== 'ram' || tt === Tile.Gate)) order = { t: 'siege', tile };
      else if (tt === Tile.Gate && sel.side === 'atk' && !isSiege(sel) && !ranged && insideMask(s)[tileIndexAt(s, sel.x, sel.y)]) order = { t: 'open', tile };
      else if (selectAll && isSiege(sel)) continue; // engines stay where they are when the whole army moves
      else order = { t: 'move', x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
      if (dispatchBattle(s, { type: 'order', id: sel.id, order })) any = true;
    }
    if (any) marker = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, t: performance.now() };
    renderUi();
  });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.mode) {
      turnMode = b.dataset.mode === 'turn';
      if (turnMode) { speed = 0; turnLeft = 0; } else if (speed === 0 && !s.outcome && started) speed = 1;
    } else if (b.dataset.speed) speed = Number(b.dataset.speed);
    else if (b.dataset.turn) { if (turnLeft <= 0) { turnLeft = BATTLE.turnTicks; speed = 1; } }
    else if (b.dataset.hold) for (const m of selectAll ? mine() : selected !== null && s.squads[selected] ? [s.squads[selected]] : []) dispatchBattle(s, { type: 'order', id: m.id, order: { t: 'hold' } });
    else if (b.dataset.start) { started = true; q('modal').hidden = true; speed = turnMode ? 0 : 1; }
    else if (b.dataset.again) restart();
    else if (b.dataset.zoom) { closeUp = !closeUp; fitted = false; fit(); }
    renderUi();
  });
  // Cards are re-rendered while hp changes, so select on press, not on click (a click can straddle a re-render).
  q('cards').addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b) return;
    if (b.dataset.sel) { selected = Number(b.dataset.sel); selectAll = false; }
    else if (b.dataset.all) { selectAll = !selectAll; selected = null; }
    renderUi();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && started && !s.outcome) {
      e.preventDefault();
      if (!turnMode) speed = speed ? 0 : 1;
      else if (turnLeft <= 0) { turnLeft = BATTLE.turnTicks; speed = 1; }
      renderUi();
    }
  });

  let started = false;
  function restart(): void {
    s = createBattle(id, seed + 1);
    selected = null;
    selectAll = false;
    map = renderMap(s);
    mapVersion = s.mapVersion;
    notesSeen = 0;
    turnLeft = 0;
    acc = 0;
    inspect = null;
    marker = null;
    prev = new Map();
    started = true;
    q('modal').hidden = true;
    speed = turnMode ? 0 : 1;
  }

  // ---------- UI ----------
  function clockText(): string {
    const left = Math.max(0, sc.timeLimit - s.tick);
    if (sc.clock) {
      const [h0, h1] = sc.clock;
      const mins = h0 * 60 + ((h1 - h0) * 60 * s.tick) / sc.timeLimit;
      return U.clock(Math.floor(mins / 60), Math.floor(mins % 60));
    }
    const sec = Math.ceil(left / TICKS_PER_SECOND);
    return `${U.timeLeft} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  function renderUi(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.classList.toggle('on', (b.dataset.mode === 'turn') === turnMode));
    const sp = q('speed');
    const spHtml = turnMode
      ? `<button data-turn="1" class="sc-turn ${turnLeft > 0 ? 'dim' : ''}">${turnLeft > 0 ? U.turnRunning : U.nextTurn}</button>`
      : [[0, U.pause], [1, '1×'], [2, '2×']].map(([v, t]) => `<button data-speed="${v}" class="${speed === v ? 'on' : ''}">${t}</button>`).join('');
    if (sp.dataset.html !== spHtml) { sp.innerHTML = spHtml; sp.dataset.html = spHtml; }
    const cards = `<button class="sc-ucard sc-all ${selectAll ? 'on' : ''}" data-all="1"><b>${U.all}</b><small>${U.allHint}</small></button>` + mine()
      .map((x) => {
        const m = men(x);
        const pct = Math.round((x.hp / x.maxHp) * 100);
        const mor = Math.max(0, Math.round(Math.min(100, x.morale)));
        const status = x.routed ? U.routed : U.orders[x.kind === 'ram' && x.order.t === 'siege' ? 'ram' : x.order.t];
        return `<button class="sc-ucard ${x.id === selected || (selectAll && !x.routed) ? 'on' : ''} ${x.routed ? 'routed' : ''}" data-sel="${x.id}">
          <b>${T.units[x.name] ?? x.name}</b><small>${BT.kind[x.kind]} · ${(T.count?.[x.name] ?? U.men)(m)} · ${status}</small>
          <span class="sc-hp"><i style="width:${pct}%"></i></span><span class="sc-mor"><i style="width:${mor}%"></i></span></button>`;
      })
      .join('');
    const cardsEl = q('cards');
    if (cardsEl.dataset.html !== cards) { cardsEl.innerHTML = cards; cardsEl.dataset.html = cards; }
    const sel = selectAll || (selected !== null ? s.squads[selected] : undefined);
    const foe = inspect !== null ? s.squads[inspect] : undefined;
    const foeText = foe ? ` · ${U.enemy}: <b>${T.units[foe.name] ?? foe.name}</b> (${BT.kind[foe.kind]}, ${U.men(men(foe))}${foe.routed ? `, ${U.routed}` : ''})` : '';
    const hint = (sel ? `${U.helpShort} <button data-hold="1">${U.hold}</button>` : U.help) + foeText;
    if (q('hint').dataset.html !== hint) { q('hint').innerHTML = hint; q('hint').dataset.html = hint; }
  }

  function showIntro(): void {
    const m = q('modal');
    m.hidden = false;
    m.innerHTML = `<div class="sc-mcard"><div class="sc-plabel">${SC.menu.tag[T.tag]} · ${BT.ui[sc.player === 'atk' ? 'youAttack' : 'youDefend']}</div><h2>${T.name}</h2>
      <p>${T.intro}</p><p><b>${T.goal}</b></p><p class="sc-hist">${U.help}</p>
      <div class="sc-mbtns"><button data-start="1" class="sc-primary">${U.start}</button><a class="sc-btn" href="?">${U.menu}</a></div></div>`;
  }

  function showOutcome(): void {
    const o = s.outcome!;
    const won = o.winner === sc.player;
    const m = q('modal');
    m.hidden = false;
    m.innerHTML = `<div class="sc-mcard"><h2>${won ? U.won : U.lost}</h2><p><b>${won ? T.win : T.lose}</b> ${o.reason === 'routed' && !won ? U.reasonOwnRouted : U.reason[o.reason]}</p>
      <h3>${U.really}</h3><p class="sc-hist">${T.history}</p>
      <div class="sc-mbtns"><button data-again="1" class="sc-primary">${U.again}</button><a class="sc-btn" href="?">${U.menu}</a></div></div>`;
  }

  function toast(text: string): void {
    const t = q('toast');
    t.textContent = text;
    t.hidden = false;
    toastUntil = performance.now() + 6000;
  }

  // ---------- loop ----------
  let last = performance.now();
  let uiTimer = 0;
  function frame(now: number): void {
    if (!cv.isConnected) return;
    const dt = Math.min(250, now - last);
    last = now;
    if (speed > 0 && !s.outcome) {
      acc += dt * speed;
      let n = 0;
      while (acc >= TICK_MS && n < 8) {
        prev = new Map(Object.values(s.squads).map((x) => [x.id, { x: x.x, y: x.y }]));
        tickBattle(s);
        acc -= TICK_MS;
        n++;
        if (turnMode && --turnLeft <= 0) { turnLeft = 0; speed = 0; acc = 0; break; }
      }
      alpha = Math.min(1, acc / TICK_MS);
      if (s.outcome) showOutcome();
    } else alpha = 1;
    if (s.notes.length > notesSeen) {
      const texts = s.notes.slice(notesSeen).map((i) => T.events[i]).filter(Boolean);
      notesSeen = s.notes.length;
      if (texts.length) toast(texts.join(' '));
    }
    if (toastUntil && now > toastUntil) { q('toast').hidden = true; toastUntil = 0; }
    const key = s.hp.map((h) => Math.ceil(h / 100)).join();
    if (s.mapVersion !== mapVersion || key !== hpKey) {
      map = renderMap(s);
      mapVersion = s.mapVersion;
      hpKey = key;
    }
    draw(now);
    uiTimer += dt;
    if (uiTimer > 200) {
      uiTimer = 0;
      if (selected !== null && !s.squads[selected]) selected = null;
      q('clock').textContent = clockText();
      (q('cap').querySelector('i') as HTMLElement).style.width = `${Math.round((s.capture / BATTLE.captureTicks) * 100)}%`;
      renderUi();
    }
    requestAnimationFrame(frame);
  }

  function draw(now: number): void {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(map, 0, 0);
    for (const l of s.ladders) {
      const lx = (l % s.w) * TS;
      const ly = Math.floor(l / s.w) * TS;
      ctx.fillStyle = '#a7674b';
      for (let k = 0; k < 2; k++) ctx.fillRect(lx + 5 + k * 5, ly - 4, 1, TS + 6);
      for (let k = 0; k < 6; k++) ctx.fillRect(lx + 5, ly - 3 + k * 3, 6, 1);
    }
    for (const f of s.fires) drawFire(ctx, f.x + 0.5, f.y + 0.5, s.tick);
    drawFlag(ctx, s.flag.x, s.flag.y, s.tick, s.capture / BATTLE.captureTicks, sc.player === 'atk');
    const list = Object.values(s.squads).sort((a, b) => a.y - b.y);
    for (const x of list) {
      const p = prev.get(x.id) ?? x;
      const px = (p.x + (x.x - p.x) * alpha) * TS;
      const py = (p.y + (x.y - p.y) * alpha) * TS;
      const moving = Math.abs(p.x - x.x) + Math.abs(p.y - x.y) > 0.001;
      if (x.id === selected || (selectAll && x.side === sc.player && !x.routed)) {
        ctx.strokeStyle = '#ffd36b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(Math.round(px) + 0.5, Math.round(py) + 2.5, 11, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        const o = x.order;
        const goal = o.t === 'move' ? o : o.t === 'attack' && s.squads[o.id] ? s.squads[o.id] : o.t === 'siege' || o.t === 'ladder' || o.t === 'open' ? { x: (o.tile % s.w) + 0.5, y: Math.floor(o.tile / s.w) + 0.5 } : null;
        if (goal) {
          ctx.fillStyle = o.t === 'attack' ? '#ec6a45' : '#ffd36b';
          const steps = Math.floor(Math.hypot(goal.x - x.x, goal.y - x.y) * 2);
          for (let i = 1; i < steps; i++) ctx.fillRect(Math.round(px + ((goal.x * TS - px) * i) / steps), Math.round(py + ((goal.y * TS - py) * i) / steps), 1, 1);
        }
      }
      if (x.aura) {
        ctx.strokeStyle = `rgba(255, 211, 107, ${(0.25 + 0.15 * Math.sin(s.tick / 5)).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(Math.round(px) + 0.5, Math.round(py) + 2.5, 4 * TS - 8, 2 * TS, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawSquad(ctx, x, px, py, x.side === sc.player, moving, s.tick);
      // Strength bar above the squad.
      const w = 14;
      const bx = Math.round(px - w / 2);
      const by = Math.round(py - 13);
      ctx.fillStyle = 'rgba(20,16,30,0.7)';
      ctx.fillRect(bx - 1, by - 1, w + 2, 3);
      ctx.fillStyle = x.routed ? '#aaa6bc' : x.side === sc.player ? '#88a6d6' : '#ec6a45';
      ctx.fillRect(bx, by, Math.max(1, Math.round((w * x.hp) / x.maxHp)), 1);
      if ((x.order.t === 'ladder' || x.order.t === 'open') && x.busy > 0) {
        ctx.fillStyle = '#ffd36b';
        ctx.fillRect(bx, by + 2, Math.round((w * x.busy) / (x.order.t === 'open' ? BATTLE.openTicks : BATTLE.ladderTicks)), 1);
      }
    }
    for (const f of s.fx) drawFx(ctx, f, s.tick, alpha);
    if (sc.asleep || sc.night) {
      // Night fading into dawn toward the time limit; torches stay warm.
      const night = Math.max(0, 0.55 * (1 - s.tick / sc.timeLimit));
      ctx.fillStyle = `rgba(16, 20, 58, ${night.toFixed(3)})`;
      ctx.fillRect(0, 0, cv.width, cv.height);
      if (night > 0.1) for (const x of Object.values(s.squads)) {
        ctx.fillStyle = 'rgba(255, 190, 90, 0.18)';
        ctx.beginPath();
        ctx.arc(x.x * TS, x.y * TS - 2, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (marker && now - marker.t < 600) {
      const r = 2 + ((now - marker.t) / 600) * 5;
      ctx.strokeStyle = '#ffd36b';
      ctx.strokeRect(Math.round(marker.x * TS - r) + 0.5, Math.round(marker.y * TS - r) + 0.5, Math.round(r * 2), Math.round(r * 2));
    }
  }

  fit();
  renderUi();
  q('clock').textContent = clockText();
  showIntro();
  requestAnimationFrame(frame);
}
