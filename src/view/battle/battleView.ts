// Battle mode screen: pixel map on a canvas, squad cards, real-time or turn-based play.
// Reads BattleState and sends orders through dispatchBattle; the AI side runs inside tickBattle.

import { BATTLE, TICKS_PER_SECOND } from '../../config/balance';
import { battleById } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { SC } from '../../config/scenarios.cs';
import {
  canBuild, workFunds, workKinds,
  createBattle as createBattleRaw, dispatchBattle, hasEnemyWaves, vetLevel, insideMask, isBreakable, men, nextEnemyWave, skipToNextWave, tickBattle, Tile, tileIndexAt, type BattleMode, type BattleState, type Carry, type Order, type Squad, type Stance, type WorkKind,
} from '../../sim/battle/battle';
import { drawFire, drawFlag, drawFx, drawSquad, drawWork, fallenSprite, renderMap, TS } from './battleArt';

const TICK_MS = 1000 / TICKS_PER_SECOND;

/** A battle played as a step of the field campaign (src/view/battle/campaignView.ts). */
export interface CampaignHooks {
  /** Survivors and gold from the last battle (none for the first one: the scenario's own budget). */
  carry?: Carry;
  step: number;
  of: number;
  /** Won: the campaign takes the state and the titles of the squads lost in this battle. */
  onWin: (s: BattleState, title: (name: string) => string, fallen: string[]) => void;
  /** Lost: play the same battle again with the same army and gold. */
  onRetry: () => void;
}

export function mountBattle(root: HTMLElement, id: string, seed: number, camp?: CampaignHooks): void {
  const createBattle = (bid: string, sd: number, m: BattleMode) => createBattleRaw(bid, sd, m, camp?.carry);
  // Window listeners die with this screen (the campaign mounts the next battle into the same page).
  const ac = new AbortController();
  const wopt = { signal: ac.signal };
  const sc = battleById(id)!;
  const T = BT.battles[id];
  const U = BT.ui;
  /** Waves (default) or continuous attack, picked in the intro when the enemy has reinforcements. */
  let mode: BattleMode = 'waves';
  const modes = hasEnemyWaves(id);
  let s: BattleState = createBattle(id, seed, mode);
  let selected: number | null = null;
  /** Orders go to every squad of the player's army (the "all" button). */
  let selectAll = false;
  /** Several squads picked with a drawn box, shift-click or a group key (desktop). */
  const pick = new Set<number>();
  /** Control groups: Ctrl/Cmd + digit stores the selection, the digit recalls it. */
  const groups: Record<string, number[]> = {};
  /** Selection box being drawn with the left mouse button (canvas pixels). */
  let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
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
  /** Defence work being placed (the next taps on the map build it), and the tiles where it can stand. */
  let placing: WorkKind | null = null;
  let spots: number[] = [];
  let spotsKey = '';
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
        <div class="sc-cap" data-k="cap"><span data-k="caplabel">${U.capture}</span><div class="sc-bar"><i></i></div></div>
        <div class="sc-modes">
          <button data-mode="rt">${U.realtime}</button><button data-mode="turn">${U.turns}</button>
        </div>
        <div class="sc-speed" data-k="speed"></div>
      </header>
      <div class="sc-fieldwrap"><div class="sc-field" data-k="field"><canvas data-k="cv"></canvas></div><div class="sc-toast" data-k="toast" hidden></div></div>
      <footer class="sc-units">
        <button class="sc-skip" data-skip="1" data-k="skip" hidden></button>
        <button class="sc-zoom" data-zoom="1" data-k="zoom" hidden></button>
        <canvas class="sc-mini" data-k="mini" hidden></canvas>
        <div class="sc-ticker" data-k="ticker"></div>
        <div class="sc-cardsb" data-k="cards"></div>
        <button class="sc-bigturn" data-turn="1" data-k="bigturn" hidden></button>
        <button class="sc-skip" data-begin="1" data-k="begin" hidden></button>
        <div class="sc-recruit sc-works" data-k="works" hidden></div>
        <div class="sc-recruit" data-k="recruit" hidden></div>
        <div class="sc-hint" data-k="hint"></div>
      </footer>
      <div class="sc-modal" data-k="modal"></div>
      <div class="sc-tip" data-k="tip" hidden></div>
    </div>`;
  const q = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
  const cv = q('cv') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  cv.width = s.w * TS;
  cv.height = s.h * TS;
  const field = q('field');

  // Zoom: 0 shows the whole map; 1 and 2 are whole-pixel close-ups that pan (drag, wheel, arrow keys).
  // The default is the closest zoom that still shows a good part of the field.
  let zoom = -1;
  let lastZoom = -1;
  const fit = () => {
    const r = field.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const whole = Math.min(r.width / cv.width, r.height / cv.height);
    if (zoom < 0) zoom = whole >= 1.9 ? 0 : r.width >= cv.width * 2 * 0.55 && r.height >= cv.height * 2 * 0.5 ? 2 : whole >= 0.95 ? 0 : 1;
    const scale = zoom === 0 ? (whole >= 2 ? Math.floor(whole) : whole) : zoom;
    const cx = (field.scrollLeft + r.width / 2) / Math.max(1, cv.clientWidth);
    const cy = (field.scrollTop + r.height / 2) / Math.max(1, cv.clientHeight);
    cv.style.width = `${Math.floor(cv.width * scale)}px`;
    cv.style.height = `${Math.floor(cv.height * scale)}px`;
    const pans = cv.width * scale > r.width + 1 || cv.height * scale > r.height + 1;
    field.classList.toggle('pan', pans);
    if (pans && zoom !== lastZoom) {
      // Keep the same spot in the middle; the first time, start on the player's army.
      const mineNow = Object.values(s.squads).filter((x) => x.side === sc.player);
      const fx = lastZoom < 0 && mineNow.length ? mineNow.reduce((a, x) => a + x.x, 0) / mineNow.length / s.w : cx;
      const fy = lastZoom < 0 && mineNow.length ? mineNow.reduce((a, x) => a + x.y, 0) / mineNow.length / s.h : cy;
      field.scrollLeft = fx * cv.width * scale - r.width / 2;
      field.scrollTop = fy * cv.height * scale - r.height / 2;
    }
    lastZoom = zoom;
    const zb = q('zoom');
    zb.hidden = whole >= 1.9;
    zb.textContent = zoom === 0 ? U.closeUp : zoom === 1 && cv.width * 2 > r.width ? U.closer : U.wholeMap;
  };
  /** Scrolls so that map point (x, y in tiles) sits at the middle of the view (or at a given spot of it). */
  const centerOn = (x: number, y: number, atX = 0.5, atY = 0.5) => {
    const r = field.getBoundingClientRect();
    field.scrollLeft = (x / s.w) * cv.clientWidth - r.width * atX;
    field.scrollTop = (y / s.h) * cv.clientHeight - r.height * atY;
  };
  /** Where the player's attention is: the selected squad, else the middle of the player's army. */
  const focusPoint = (): { x: number; y: number } => {
    const sel = selected !== null ? s.squads[selected] : undefined;
    if (sel) return sel;
    const own = Object.values(s.squads).filter((x) => x.side === sc.player && !x.routed);
    if (!own.length) return s.flag;
    return { x: own.reduce((a, x) => a + x.x, 0) / own.length, y: own.reduce((a, x) => a + x.y, 0) / own.length };
  };
  const cycleZoom = (dir: number, anchor?: { x: number; y: number; atX: number; atY: number }) => {
    const r = field.getBoundingClientRect();
    const whole = Math.min(r.width / cv.width, r.height / cv.height);
    const steps = [0, ...(whole < 0.95 ? [1] : []), ...(whole < 1.9 ? [2] : [])];
    const i = steps.indexOf(zoom);
    const next = dir === 0 ? steps[(i + 1) % steps.length] : steps[Math.max(0, Math.min(steps.length - 1, i + dir))];
    if (next === zoom) return;
    zoom = next;
    lastZoom = zoom; // the anchor below decides where we look, not the generic re-centre
    fit();
    const f = anchor ?? { ...focusPoint(), atX: 0.5, atY: 0.5 };
    centerOn(f.x, f.y, f.atX, f.atY);
  };
  field.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 30) return; // small trackpad scrolls just pan
    e.preventDefault();
    // Keep the spot under the cursor where it is.
    const r = cv.getBoundingClientRect();
    const fr = field.getBoundingClientRect();
    cycleZoom(e.deltaY < 0 ? 1 : -1, { x: ((e.clientX - r.left) / r.width) * s.w, y: ((e.clientY - r.top) / r.height) * s.h, atX: (e.clientX - fr.left) / fr.width, atY: (e.clientY - fr.top) / fr.height });
  }, { passive: false });
  // Drag with the mouse to pan (touch pans natively).
  let drag: { x: number; y: number; sl: number; st: number } | null = null;
  // Mouse: the right or middle button drags the map, the left button picks and draws selection boxes.
  field.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) drag = { x: e.clientX, y: e.clientY, sl: field.scrollLeft, st: field.scrollTop }; });
  field.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('pointermove', (e) => { if (drag && e.buttons) { field.scrollLeft = drag.sl - (e.clientX - drag.x); field.scrollTop = drag.st - (e.clientY - drag.y); } }, wopt);
  window.addEventListener('pointerup', () => { drag = null; }, wopt);
  new ResizeObserver(fit).observe(field);

  const mine = () => Object.values(s.squads).filter((x) => x.side === sc.player);
  /** Squads that take the next order: the whole army, the picked set, or the one selected squad. */
  const targetsNow = (): Squad[] =>
    selectAll ? mine().filter((m) => !m.routed) : pick.size ? [...pick].map((id) => s.squads[id]).filter((x) => x && !x.routed) : selected !== null && s.squads[selected] ? [s.squads[selected]] : [];
  const isChosen = (x: Squad) => x.id === selected || pick.has(x.id) || (selectAll && x.side === sc.player && !x.routed);
  const toMap = (e: { clientX: number; clientY: number }) => {
    const r = cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * s.w, y: ((e.clientY - r.top) / r.height) * s.h, px: ((e.clientX - r.left) / r.width) * cv.width, py: ((e.clientY - r.top) / r.height) * cv.height };
  };
  const isSiege = (x: Squad) => x.kind === 'ram' || x.kind === 'catapult' || x.kind === 'cannon';

  /** Offset of one squad from the middle of a moving group, scaled so the group spans at most BATTLE.formationSpan tiles. */
  function formationOffset(q: Squad, group: Squad[]): [number, number] {
    const cx = group.reduce((a, g) => a + g.x, 0) / group.length;
    const cy = group.reduce((a, g) => a + g.y, 0) / group.length;
    const span = Math.max(1, ...group.map((g) => Math.hypot(g.x - cx, g.y - cy)));
    const k = Math.min(1, BATTLE.formationSpan / span);
    return [(q.x - cx) * k, (q.y - cy) * k];
  }

  // ---------- input ----------
  // A tap gives orders; a drag pans the map on narrow screens, so act on release and only if the finger stayed put.
  let down: { x: number; y: number; scroll: number } | null = null;
  cv.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, scroll: field.scrollLeft + field.scrollTop };
    if (e.pointerType === 'mouse' && e.button === 0 && !placing) { const m = toMap(e); box = { x0: m.px, y0: m.py, x1: m.px, y1: m.py }; }
  });
  window.addEventListener('pointermove', (e) => { if (box && e.buttons & 1) { const m = toMap(e); box.x1 = m.px; box.y1 = m.py; } }, wopt);
  cv.addEventListener('pointerup', (e) => {
    const d0 = down;
    down = null;
    const b0 = box;
    box = null;
    // A box drawn with the left mouse button picks every own squad inside it.
    if (b0 && d0 && Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 8) {
      const [x0, x1] = [Math.min(b0.x0, b0.x1) / TS, Math.max(b0.x0, b0.x1) / TS];
      const [y0, y1] = [Math.min(b0.y0, b0.y1) / TS, Math.max(b0.y0, b0.y1) / TS];
      if (!e.shiftKey) pick.clear();
      for (const x of mine()) if (!x.routed && x.x >= x0 && x.x <= x1 && x.y >= y0 - 0.5 && x.y <= y1 + 0.5) pick.add(x.id);
      selectAll = false;
      selected = pick.size ? [...pick][0] : null;
      if (pick.size === 1) pick.clear();
      return renderUi();
    }
    if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 8 || Math.abs(field.scrollLeft + field.scrollTop - d0.scroll) > 4) return;
    if (s.outcome) return;
    const orderOnly = e.pointerType === 'mouse' && e.button === 2; // right click: always an order, never a pick
    const { x, y } = toMap(e);
    if (placing) {
      if (orderOnly) placing = null; // right click: done building
      else placeWork(tileIndexAt(s, x, y));
      return renderUi();
    }
    let hit: Squad | undefined;
    let bd = 0.9;
    for (const t of Object.values(s.squads)) {
      const d = Math.hypot(t.x - x, t.y - y - 0.15);
      if (d < bd) { bd = d; hit = t; }
    }
    if (hit && hit.side === sc.player && !orderOnly) {
      if (e.shiftKey) {
        // Shift-click adds or removes a squad from the picked set.
        if (selected !== null && !pick.size) pick.add(selected);
        if (pick.has(hit.id)) pick.delete(hit.id);
        else pick.add(hit.id);
      } else pick.clear();
      selected = hit.id;
      selectAll = false;
      renderUi();
      root.querySelector(`[data-sel="${hit.id}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      return;
    }
    if (hit && hit.side === sc.player) return renderUi(); // right click on an own squad: nothing to order
    if (hit) inspect = hit.id;
    const targets = targetsNow();
    if (!targets.length) return renderUi();
    const tile = tileIndexAt(s, x, y);
    const tt = s.tiles[tile];
    let any = false;
    for (const sel of targets) {
      let order: Order;
      const ranged = BATTLE.units[sel.kind].ranged > 0;
      if (sel.kind === 'ladders' && tt === Tile.Wall) order = { t: 'ladder', tile }; // a manned wall is still a wall to climb
      else if (hit && !isSiege(sel)) order = { t: 'attack', id: hit.id };
      else if (isSiege(sel) && isBreakable(tt) && (sel.kind !== 'ram' || tt === Tile.Gate)) order = { t: 'siege', tile };
      else if (tt === Tile.Gate && sel.side === 'atk' && !isSiege(sel) && !ranged && insideMask(s)[tileIndexAt(s, sel.x, sel.y)]) order = { t: 'open', tile };
      else if (selectAll && isSiege(sel)) continue; // engines stay where they are when the whole army moves
      else {
        // Several squads keep their arrangement around the clicked spot (squeezed to at most a few tiles).
        const [ox, oy] = targets.length > 1 ? formationOffset(sel, targets) : [0, 0];
        const tx = Math.max(0, Math.min(s.w - 1, Math.floor(x + ox)));
        const ty = Math.max(0, Math.min(s.h - 1, Math.floor(y + oy)));
        order = { t: 'move', x: tx + 0.5, y: ty + 0.5 };
      }
      if (dispatchBattle(s, { type: 'order', id: sel.id, order })) any = true;
    }
    if (any) { marker = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, t: performance.now() }; ordersGiven++; }
    renderUi();
  });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.recruit) {
      dispatchBattle(s, { type: 'recruit', kind: b.dataset.recruit as Squad['kind'] });
      if (!started) { showIntro(); renderUi(); return; }
    } else if (b.dataset.dismiss) {
      const last = mine().filter((x) => x.kind === b.dataset.dismiss && !x.carried).pop();
      if (last) dispatchBattle(s, { type: 'dismiss', id: last.id });
      roster = roster.filter((r) => s.squads[r.id]);
      showIntro();
      renderUi();
      return;
    } else if (b.dataset.bmode) {
      mode = b.dataset.bmode as BattleMode;
      turnMode = mode === 'continuous' ? false : matchMedia('(pointer: coarse)').matches;
      s = createBattle(id, seed, mode);
      map = renderMap(s);
      mapVersion = s.mapVersion;
      showIntro();
    } else if (b.dataset.mode) {
      turnMode = b.dataset.mode === 'turn';
      if (turnMode) { speed = 0; turnLeft = 0; } else if (speed === 0 && !s.outcome && started) speed = 1;
    } else if (b.dataset.speed) speed = Number(b.dataset.speed);
    else if (b.dataset.turn) { if (turnLeft <= 0) { turnLeft = BATTLE.turnTicks; speed = 1; } }
    else if (b.dataset.hold) for (const m of targetsNow()) dispatchBattle(s, { type: 'order', id: m.id, order: { t: 'hold' } });
    else if (b.dataset.stance) for (const m of targetsNow()) dispatchBattle(s, { type: 'stance', id: m.id, stance: b.dataset.stance as Stance });
    else if (b.dataset.start) { started = true; q('modal').hidden = true; speed = turnMode || prep() ? 0 : 1; const f = focusPoint(); centerOn(f.x, f.y); if (prep()) toast(U.works.prep, 7000); }
    else if (b.dataset.begin) { placing = null; if (turnMode) turnLeft = BATTLE.turnTicks; speed = 1; q('toast').hidden = true; }
    else if (b.dataset.work) { placing = placing === b.dataset.work ? null : (b.dataset.work as WorkKind); if (placing) { q('toast').hidden = true; refreshSpots(); if (!spots.length) { toast(U.works.noRoom); placing = null; } } }
    else if (b.dataset.skip) skipWave();
    else if (b.dataset.help) { toast(U.help, 9000); }
    else if (b.dataset.again) restart();
    else if (b.dataset.cnext && camp && s.outcome) { camp.onWin(s, unitName, roster.filter((r) => !s.squads[r.id]).map((r) => unitName(r.name))); return; }
    else if (b.dataset.cretry && camp) { camp.onRetry(); return; }
    else if (b.dataset.zoom) cycleZoom(0);
    renderUi();
  });
  // Cards are re-rendered while hp changes, so select on press, not on click (a click can straddle a re-render).
  q('cards').addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
    if (!b) return;
    if (b.dataset.sel) {
      selected = Number(b.dataset.sel);
      selectAll = false;
      if (e.shiftKey) pick.add(selected);
      else pick.clear();
      const sq = s.squads[selected];
      if (sq && field.classList.contains('pan')) centerOn(sq.x, sq.y);
    } else if (b.dataset.all) { selectAll = !selectAll; selected = null; pick.clear(); }
    renderUi();
  });
  window.addEventListener('keydown', (e) => {
    const pan: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (digit && started) {
      if (e.ctrlKey || e.metaKey) groups[digit] = targetsNow().map((x) => x.id);
      else if (groups[digit]?.length) {
        pick.clear();
        for (const id of groups[digit]) if (s.squads[id] && !s.squads[id].routed) pick.add(id);
        selectAll = false;
        selected = pick.size ? [...pick][0] : null;
        if (pick.size === 1) pick.clear();
      }
      e.preventDefault();
      renderUi();
      return;
    }
    if (e.code === 'Escape' && placing) { placing = null; renderUi(); return; }
    if (e.code === 'Escape') { pick.clear(); selected = null; selectAll = false; renderUi(); return; }
    if (pan[e.code]) { field.scrollLeft += pan[e.code][0] * 96; field.scrollTop += pan[e.code][1] * 96; e.preventDefault(); return; }
    if (e.code === 'Space' && started && !s.outcome) {
      e.preventDefault();
      if (!turnMode) speed = speed ? 0 : 1;
      else if (turnLeft <= 0) { turnLeft = BATTLE.turnTicks; speed = 1; }
      renderUi();
    }
  }, wopt);

  let started = false;
  let ordersGiven = 0;
  /** Squads the player has commanded in this battle (cards stay in place when a squad is lost). */
  let roster: { id: number; name: string; kind: Squad['kind']; fate: '' | 'dead' }[] = [];
  let events: string[] = [];
  let known = new Map<number, { side: string; name: string; routed: boolean }>();
  let breaches = 0;
  let ladderCount = 0;
  function restart(): void {
    s = createBattle(id, seed + 1, mode);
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
    corpses = [];
    roster = [];
    events = [];
    known = new Map();
    breaches = 0;
    ladderCount = 0;
    ordersGiven = 0;
    lastMen.clear();
    facing.clear();
    placing = null;
    started = true;
    q('modal').hidden = true;
    speed = turnMode || prep() ? 0 : 1;
    const f = focusPoint();
    centerOn(f.x, f.y);
  }

  // ---------- defence works ----------
  /** Before the first tick a player who can build gets a pause to set the defence up. */
  function prep(): boolean {
    return started && s.tick === 0 && !s.outcome && workKinds(s).length > 0;
  }
  function refreshSpots(): void {
    spots = placing ? s.tiles.map((_, i) => i).filter((i) => canBuild(s, placing!, i)) : [];
    spotsKey = `${placing}:${s.tick}:${s.works?.length}`;
  }
  function placeWork(tile: number): void {
    const kind = placing!;
    if (workFunds(s) < BATTLE.works[kind].cost) { placing = null; return toast(U.works.poor); }
    if (!dispatchBattle(s, { type: 'work', kind, tile })) return toast(U.works.wrong);
    marker = { x: (tile % s.w) + 0.5, y: Math.floor(tile / s.w) + 0.5, t: performance.now() };
    if (workFunds(s) < BATTLE.works[kind].cost) placing = null;
    refreshSpots();
    if (!spots.length) placing = null;
  }
  function worksBar(): string {
    const W = U.works;
    const btns = workKinds(s)
      .map((k) => `<button data-work="${k}" class="${placing === k ? 'on' : ''}" aria-pressed="${placing === k}" ${workFunds(s) >= BATTLE.works[k].cost ? '' : 'disabled'} title="${W.kinds[k].desc}">${W.kinds[k].name} <small>${BATTLE.works[k].cost}</small></button>`)
      .join('');
    const funds = s.points !== undefined ? `<span class="sc-rgold">${W.points(s.points)} (${W.income(BATTLE.works.income)})</span> ` : '';
    return `${funds}<span class="sc-rlabel">${W.title}</span> ${btns}`;
  }

  // ---------- UI ----------
  function clockText(): string {
    const left = Math.max(0, sc.timeLimit - s.tick);
    const sec = Math.ceil(left / TICKS_PER_SECOND);
    const remain = `${U.timeLeft} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (sc.clock) {
      // Story clock (cosmetic) next to the real time left.
      const [h0, h1] = sc.clock;
      const mins = h0 * 60 + ((h1 - h0) * 60 * s.tick) / sc.timeLimit;
      return `${U.clock(Math.floor(mins / 60), Math.floor(mins % 60))} · ${remain}`;
    }
    return remain;
  }

  /** Jumps over the quiet stretch after a beaten wave; the next round starts paused in turn mode. */
  function skipWave(): void {
    prev = new Map();
    const n = skipToNextWave(s);
    if (!n) return;
    trackFallen();
    trackEvents();
    turnLeft = 0;
    acc = 0;
    if (turnMode) speed = 0;
    if (s.outcome) showOutcome();
  }

  function renderUi(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.classList.toggle('on', (b.dataset.mode === 'turn') === turnMode));
    const sp = q('speed');
    const spHtml = turnMode
      ? `<button data-turn="1" class="sc-turn ${turnLeft > 0 ? 'dim' : ''}">${turnLeft > 0 ? U.turnRunning : U.nextTurn}</button>`
      : [[0, U.pause], [1, '1×'], [2, '2×']].map(([v, t]) => `<button data-speed="${v}" class="${speed === v ? 'on' : ''}">${t}</button>`).join('');
    if (sp.dataset.html !== spHtml) { sp.innerHTML = spHtml; sp.dataset.html = spHtml; }
    for (const x of mine()) if (!roster.some((r) => r.id === x.id)) roster.push({ id: x.id, name: x.name, kind: x.kind, fate: '' });
    const cards = `<button class="sc-ucard sc-all ${selectAll ? 'on' : ''}" data-all="1"><b>${U.all}</b><small>${U.allHint}</small></button>` + roster
      .map((r) => {
        const x = s.squads[r.id];
        const title = unitName(r.name);
        if (!x) return `<button class="sc-ucard gone" disabled><b>${title}</b><small>${BT.kind[r.kind]} · ${U.fallen}</small><span class="sc-hp"><i style="width:0"></i></span><span class="sc-mor"><i style="width:0"></i></span></button>`;
        const m = men(x);
        const pct = Math.round((x.hp / x.maxHp) * 100);
        const mor = Math.max(0, Math.round(Math.min(100, x.morale)));
        const status = x.routed ? U.routed : U.orders[x.kind === 'ram' && x.order.t === 'siege' ? 'ram' : x.order.t];
        return `<button class="sc-ucard ${isChosen(x) ? 'on' : ''} ${x.routed ? 'routed' : ''} ${x.calm < 8 ? 'hit' : ''}" data-sel="${x.id}">
          <b>${title}</b><small>${BT.kind[x.kind]} · ${(T.count?.[x.name] ?? U.men)(m)} · ${status}</small>
          <span class="sc-hp" title="${U.barMen}"><i style="width:${pct}%"></i></span><span class="sc-mor" title="${U.morale}"><i style="width:${mor}%"></i></span></button>`;
      })
      .join('');
    if (workKinds(s).length) {
      const wb = q('works');
      wb.hidden = !started || !!s.outcome;
      const html = worksBar();
      if (wb.dataset.html !== html) { wb.innerHTML = html; wb.dataset.html = html; }
    }
    const bg = q('begin') as HTMLButtonElement;
    bg.hidden = !(prep() && speed === 0);
    if (bg.textContent !== U.works.begin) bg.textContent = U.works.begin;
    if (sc.muster) {
      const rb = q('recruit');
      rb.hidden = !started || !!s.outcome;
      const html = recruitBar();
      if (rb.dataset.html !== html) { rb.innerHTML = html; rb.dataset.html = html; }
    }
    const cardsEl = q('cards');
    if (cardsEl.dataset.html !== cards) { cardsEl.innerHTML = cards; cardsEl.dataset.html = cards; }
    const tk = events.slice(-3).join(' · ');
    if (q('ticker').textContent !== tk) q('ticker').textContent = tk;
    const wave = started ? nextEnemyWave(s) : null;
    const skip = q('skip') as HTMLButtonElement;
    skip.hidden = wave === null;
    if (wave !== null) {
      const sec = Math.max(0, Math.ceil((sc.events[wave].tick - s.tick) / TICKS_PER_SECOND));
      const label = U.skipWave(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
      if (skip.textContent !== label) skip.textContent = label;
    }
    const big = q('bigturn') as HTMLButtonElement;
    big.hidden = !(turnMode && started && !s.outcome) || !bg.hidden;
    big.textContent = turnLeft > 0 ? U.turnRunning : U.nextTurn;
    big.classList.toggle('dim', turnLeft > 0);
    q('caplabel').textContent = s.capture > 0 ? (sc.player === 'atk' ? U.capYou : U.capEnemy) : U.capture;
    const sel = targetsNow();
    const foe = inspect !== null ? s.squads[inspect] : undefined;
    const foeText = foe ? ` · ${U.enemy}: <b>${unitName(foe.name)}</b> (${BT.kind[foe.kind]}, ${U.men(men(foe))}${foe.routed ? `, ${U.routed}` : ''})` : '';
    const touch = matchMedia('(pointer: coarse)').matches;
    const stanceNow = sel.length && sel.every((x) => (x.stance ?? 'guard') === (sel[0].stance ?? 'guard')) ? sel[0].stance ?? 'guard' : '';
    const stances = (['hold', 'guard', 'charge'] as Stance[]).map((k) => `<button data-stance="${k}" class="${stanceNow === k ? 'on' : ''}" title="${U.stanceHint[k]}">${U.stance[k]}</button>`).join('');
    const count = sel.length > 1 ? `<b>${U.picked(sel.length)}</b> · ` : '';
    const helpBtn = ` <button data-help="1" aria-label="${U.helpTitle}">?</button>`;
    const hint = placing ? `<span class="sc-winfo"><b>${U.works.kinds[placing].place}</b> ${U.works.kinds[placing].desc}</span>` : (sel.length ? `${count}${touch ? U.helpShort : U.helpMouse} <button data-hold="1">${U.hold}</button> <span class="sc-stances">${U.stanceLabel} ${stances}</span>` : ordersGiven > 0 ? U.helpPick : touch ? U.helpTouch : U.helpMouseShort) + foeText + helpBtn;
    if (q('hint').dataset.html !== hint) { q('hint').innerHTML = hint; q('hint').dataset.html = hint; }
  }

  /** Squad title: from the scenario texts, or for recruits "Kopiníci 3". */
  function unitName(n: string): string {
    if (T.units[n]) return T.units[n];
    const m = /^r_(\w+)_(\d+)$/.exec(n);
    if (!m) return n;
    const k = BT.kind[m[1] as Squad['kind']] ?? m[1];
    return `${k[0].toUpperCase()}${k.slice(1)} ${m[2]}`;
  }

  /** One recruitable kind: stats, what it beats and what beats it. */
  function kindInfo(k: Squad['kind']): string {
    const M = U.muster;
    const st = BATTLE.units[k];
    const strong = Object.entries(BATTLE.vs[k] ?? {}).filter(([, v]) => v > 1).map(([t]) => BT.kindPl[t as Squad['kind']]);
    const weak = Object.entries(BATTLE.vs).filter(([, row]) => (row[k] ?? 1) > 1).map(([a]) => BT.kindPl[a as Squad['kind']]);
    if (st.ranged > 0) weak.push(BT.kindPl.knights);
    const extra = [M.armor(st.armor), 'pierce' in st ? M.pierce : ''].filter(Boolean).join(' · ');
    return `<small>${M.stats(st.men, st.hp * st.men, M.speed(st.speed), st.range)}${extra ? ` · ${extra}` : ''}</small>
      ${strong.length ? `<small class="pos">${M.strong} ${[...new Set(strong)].join(', ')}</small>` : ''}${weak.length ? `<small class="neg">${M.weak} ${[...new Set(weak)].join(', ')}</small>` : ''}`;
  }

  /** Before a field battle: buy the army with the budget. */
  function musterPanel(): string {
    const m = sc.muster!;
    const M = U.muster;
    const own = mine();
    const rows = m.kinds
      .map((k) => {
        const st = BATTLE.units[k];
        const n = own.filter((x) => x.kind === k).length;
        const sellable = own.some((x) => x.kind === k && !x.carried);
        return `<div class="sc-mrow"><div class="sc-mkind"><b>${BT.kind[k][0].toUpperCase()}${BT.kind[k].slice(1)}</b> <span class="sc-mcost">${st.cost} zl.</span>${kindInfo(k)}</div>
          <div class="sc-mctl"><button data-dismiss="${k}" ${sellable ? '' : 'disabled'} aria-label="${M.remove}">−</button><b>${n}</b><button data-recruit="${k}" ${(s.gold ?? 0) >= st.cost ? '' : 'disabled'} aria-label="${M.add}">+</button></div></div>`;
      })
      .join('');
    const carried = own.filter((x) => x.carried).length;
    const note = carried ? `<p class="sc-hist">${U.campaign.carried(carried)}</p>` : '';
    return `<div class="sc-muster"><div class="sc-mhead"><h3>${M.title}</h3><b>${M.gold(s.gold ?? 0)}</b></div>${note}${rows}${own.length ? '' : `<p class="sc-warn">${M.none}</p>`}</div>`;
  }

  /** During a field battle: recruit with the income; recruits train in the camp first. */
  function recruitBar(): string {
    const m = sc.muster!;
    const M = U.muster;
    const btns = m.kinds
      .map((k) => `<button data-recruit="${k}" ${(s.gold ?? 0) >= BATTLE.units[k].cost ? '' : 'disabled'} title="${BT.kind[k]}: ${M.train(BATTLE.units[k].train)}">${BT.kind[k]} <small>${BATTLE.units[k].cost}</small></button>`)
      .join('');
    const tr = s.training?.length ? ` · ${M.training(s.training.length)}` : '';
    return `<span class="sc-rgold">${M.gold(s.gold ?? 0)} (${M.income(m.income)})${tr}</span> <span class="sc-rlabel">${M.bar}</span> ${btns}`;
  }

  function modePicker(): string {
    const opt = (m: BattleMode, t: { name: string; desc: string }) =>
      `<button data-bmode="${m}" class="sc-bmode ${mode === m ? 'on' : ''}" aria-pressed="${mode === m}"><b>${t.name}</b><small>${t.desc}</small></button>`;
    return `<div class="sc-bmodes"><div class="sc-plabel">${U.modeTitle}</div>${opt('waves', U.modeWaves)}${opt('continuous', U.modeContinuous)}</div>`;
  }

  function showIntro(): void {
    const m = q('modal');
    m.hidden = false;
    const label = camp ? U.campaign.step(camp.step, camp.of) : SC.menu.tag[T.tag];
    m.innerHTML = `<div class="sc-mcard"><div class="sc-plabel">${label} · ${BT.ui[sc.player === 'atk' ? 'youAttack' : 'youDefend']}</div><h2>${T.name}</h2>
      <p>${T.intro}</p><p><b>${T.goal}</b></p>${modes ? modePicker() : ''}${sc.muster ? musterPanel() : ''}<p class="sc-hist">${U.help}</p>
      <div class="sc-mbtns"><button data-start="1" class="sc-primary">${U.start}</button><a class="sc-btn" href="?">${U.menu}</a></div></div>`;
  }

  function showOutcome(): void {
    const o = s.outcome!;
    const won = o.winner === sc.player;
    const btns = !camp ? `<button data-again="1" class="sc-primary">${U.again}</button>`
      : won ? `<button data-cnext="1" class="sc-primary">${U.campaign.next}</button>` : `<button data-cretry="1" class="sc-primary">${U.campaign.retry}</button>`;
    const m = q('modal');
    m.hidden = false;
    m.innerHTML = `<div class="sc-mcard"><h2>${won ? U.won : U.lost}</h2><p><b>${won ? T.win : T.lose}</b> ${o.reason === 'routed' && !won ? U.reasonOwnRouted : U.reason[o.reason]}</p>
      ${camp && !won ? `<p>${U.campaign.lostText}</p>` : ''}
      <h3>${U.really}</h3><p class="sc-hist">${T.history}</p>
      <div class="sc-mbtns">${btns}<a class="sc-btn" href="?">${U.menu}</a></div></div>`;
  }

  function toast(text: string, ms = 6000): void {
    const t = q('toast');
    t.textContent = text;
    t.hidden = false;
    toastUntil = performance.now() + ms;
  }

  // ---------- loop ----------
  let last = performance.now();
  let uiTimer = 0;
  // ---------- minimap and tooltip ----------
  const mini = q('mini') as HTMLCanvasElement;
  let miniFrame = 0;
  let miniGround: HTMLCanvasElement | null = null;
  let miniVersion = -1;
  const MINI = 3; // pixels per tile
  function drawMini(): void {
    const show = field.classList.contains('pan') && started;
    mini.hidden = !show;
    if (!show) return;
    if (!miniGround || miniVersion !== s.mapVersion) {
      // The battle map shrunk to a few pixels per tile (smooth scaling is fine here).
      miniGround = document.createElement('canvas');
      miniGround.width = s.w * MINI;
      miniGround.height = s.h * MINI;
      const g = miniGround.getContext('2d')!;
      g.imageSmoothingEnabled = true;
      g.drawImage(map, 0, 0, miniGround.width, miniGround.height);
      miniVersion = s.mapVersion;
      mini.width = miniGround.width;
      mini.height = miniGround.height;
    }
    const m = mini.getContext('2d')!;
    m.drawImage(miniGround, 0, 0);
    for (const x of Object.values(s.squads)) {
      m.fillStyle = x.routed ? '#aaa6bc' : x.side === sc.player ? (isChosen(x) ? '#ffe27a' : '#5d8ae0') : x.held ? 'rgba(236,106,69,0.5)' : '#ec4a35';
      m.fillRect(Math.round(x.x * MINI) - 2, Math.round(x.y * MINI) - 2, 4, 4);
    }
    m.fillStyle = '#fff3d6';
    m.fillRect(Math.round(s.flag.x * MINI) - 1, Math.round(s.flag.y * MINI) - 4, 2, 6);
    // The part of the field in view.
    const r = cv.getBoundingClientRect();
    const fr = field.getBoundingClientRect();
    const vx = ((fr.left - r.left) / r.width) * s.w * MINI;
    const vy = ((fr.top - r.top) / r.height) * s.h * MINI;
    m.strokeStyle = '#fff3d6';
    m.lineWidth = 1;
    m.strokeRect(Math.round(vx) + 0.5, Math.round(vy) + 0.5, Math.round((fr.width / r.width) * s.w * MINI), Math.round((fr.height / r.height) * s.h * MINI));
  }
  mini.addEventListener('pointerdown', (e) => {
    const r = mini.getBoundingClientRect();
    centerOn(((e.clientX - r.left) / r.width) * s.w, ((e.clientY - r.top) / r.height) * s.h);
    e.preventDefault();
  });

  // Hovering any squad with the mouse shows what it is and what it is good against.
  const tip = q('tip');
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || box) { tip.hidden = true; return; }
    const { x, y } = toMap(e);
    let hit: Squad | undefined;
    let bd = 0.9;
    for (const t of Object.values(s.squads)) {
      const d = Math.hypot(t.x - x, t.y - y - 0.15);
      if (d < bd) { bd = d; hit = t; }
    }
    const place = (html: string) => {
      if (tip.dataset.html !== html) { tip.innerHTML = html; tip.dataset.html = html; }
      tip.hidden = false;
      const fr = (root.firstElementChild as HTMLElement).getBoundingClientRect();
      tip.style.left = `${Math.min(fr.width - 270, e.clientX - fr.left + 14)}px`;
      tip.style.top = `${Math.max(4, e.clientY - fr.top - 90)}px`;
    };
    if (!hit) {
      // No squad here: what stands on the tile, or what the ground does.
      const ti = tileIndexAt(s, x, y);
      const w = s.works?.find((o) => o.tile === ti);
      const g = U.ground[Tile[s.tiles[ti]]];
      if (w) place(`<b>${U.works.kinds[w.kind].name}</b><small>${U.works.kinds[w.kind].desc}</small>`);
      else if (g) place(`<small>${g}</small>`);
      else tip.hidden = true;
      return;
    }
    const M = U.muster;
    const vet = vetLevel(hit);
    const stance = hit.side === sc.player ? ` · ${U.stanceLabel} ${U.stance[hit.stance ?? 'guard']}` : '';
    const html = `<b>${unitName(hit.name)}</b> <span>${hit.side === sc.player ? U.yours : U.enemy}</span>${vet ? ` <i>${'★'.repeat(vet)} ${U.veteran}</i>` : ''}
      <small>${BT.kind[hit.kind]} · ${U.men(men(hit))} · ${U.morale} ${Math.max(0, Math.round(hit.morale))}${hit.routed ? ` · ${U.routed}` : ''}${hit.held ? ` · ${U.inCamp}` : ''}${stance}</small>${kindInfo(hit.kind)}`;
    place(html);
  });
  cv.addEventListener('pointerleave', () => { tip.hidden = true; });

  function frame(now: number): void {
    if (!cv.isConnected) { ac.abort(); return; }
    const dt = Math.min(1000, now - last); // catch up after slow frames (background tab, weak phone)
    last = now;
    if (speed > 0 && !s.outcome) {
      acc += dt * speed;
      let n = 0;
      while (acc >= TICK_MS && n < 24) {
        prev = new Map(Object.values(s.squads).map((x) => [x.id, { x: x.x, y: x.y }]));
        tickBattle(s);
        trackFallen();
        trackEvents();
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
    if (++miniFrame % 4 === 0) drawMini();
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

  /** Which way each squad last faced (kept while it stands still) and men lying where they fell. */
  const facing = new Map<number, boolean>();
  const lastMen = new Map<number, number>();
  let corpses: { x: number; y: number; friend: boolean; v: number }[] = [];
  function trackFallen(): void {
    for (const x of Object.values(s.squads)) {
      const m = men(x);
      const before = lastMen.get(x.id);
      if (before !== undefined && m < before && x.kind !== 'ram' && x.kind !== 'catapult' && x.kind !== 'cannon') {
        const n = Math.min(3, Math.ceil((before - m) / 3));
        for (let i = 0; i < n; i++) corpses.push({ x: x.x * TS + (((x.id * 37 + s.tick * 13 + i * 29) % 41) - 20), y: x.y * TS + (((x.id * 17 + s.tick * 7 + i * 11) % 21) - 6), friend: x.side === sc.player, v: s.tick + i });
      }
      lastMen.set(x.id, m);
    }
    if (corpses.length > 140) corpses = corpses.slice(-140);
  }

  /** Turns what just happened in the simulation into short lines for the ticker (and red toasts for own losses). */
  function trackEvents(): void {
    const name = unitName;
    const seen = new Set<number>();
    for (const x of Object.values(s.squads)) {
      seen.add(x.id);
      const k = known.get(x.id);
      if (k && !k.routed && x.routed) events.push((x.side === sc.player ? U.evOwnRout : U.evFoeRout)(name(x.name)));
      known.set(x.id, { side: x.side, name: x.name, routed: x.routed });
    }
    for (const [id2, k] of known) {
      if (seen.has(id2)) continue;
      known.delete(id2);
      if (k.routed && k.side !== sc.player) continue; // fled off the field, already announced
      events.push((k.side === sc.player ? U.evOwnDead : U.evFoeDead)(name(k.name)));
      if (k.side === sc.player) toast(U.evOwnDead(name(k.name)));
      const r = roster.find((q2) => q2.id === id2);
      if (r) r.fate = 'dead';
    }
    const br = s.tiles.filter((t) => t === Tile.Rubble || t === Tile.BrokenGate).length;
    if (br > breaches) {
      const msg = s.opened.length && s.tiles.includes(Tile.BrokenGate) && breaches === 0 ? U.evGateOpen : U.evBreach;
      events.push(msg);
      toast(msg);
    }
    breaches = br;
    if (s.ladders.length > ladderCount) events.push(U.evLadder);
    ladderCount = s.ladders.length;
    if (events.length > 30) events = events.slice(-30);
  }

  // 7x7 pictograms of unit kinds, drawn next to the strength bar so the type reads at a glance.
  const ICON: Record<string, string[]> = {
    infantry: ['...#...', '..###..', '...#...', '...#...', '...#...', '.#####.', '...#...'],
    militia: ['.#.#.#.', '.#.#.#.', '.#####.', '...#...', '...#...', '...#...', '...#...'],
    knights: ['....##.', '...###.', '######.', '######.', '#.##.#.', '#....#.', '#....#.'],
    archers: ['.##....', '.#.#...', '.#..#..', '######.', '.#..#..', '.#.#...', '.##....'],
    gunners: ['.......', '.......', '######.', '###....', '.##....', '.#.....', '.......'],
    ladders: ['#...#..', '#####..', '#...#..', '#####..', '#...#..', '#####..', '#...#..'],
    ram: ['.......', '.#####.', '#######', '..###.#', '#######', '.#...#.', '.......'],
    catapult: ['.....#.', '....#..', '...#...', '..###..', '.#.#.#.', '#######', '.#...#.'],
    cannon: ['.......', '.......', '.#####.', '######.', '.##.##.', '.#...#.', '.......'],
    spearmen: ['...#...', '..###..', '...#...', '...#...', '...#...', '...#...', '...#...'],
    swords: ['....#..', '...#...', '..#....', '.##....', '#.#....', '.....#.', '.......'],
    crossbows: ['.#.....', '.#.....', '#######', '.#..#..', '.#.....', '.#.....', '.......'],
  };
  function drawIcon(kind: string, x: number, y: number, color: string): void {
    ctx.fillStyle = 'rgba(20,16,30,0.8)';
    ctx.fillRect(x - 2, y - 2, 18, 18);
    ctx.fillStyle = color;
    ICON[kind]?.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') ctx.fillRect(x + i * 2, y + j * 2, 2, 2); });
  }

  function draw(now: number): void {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(map, 0, 0);
    for (const c of corpses) ctx.drawImage(fallenSprite(c.friend, c.v), Math.round(c.x) - 6, Math.round(c.y));
    for (const l of s.ladders) {
      // Two ladders leaning on the wall piece.
      const lx = (l % s.w) * TS;
      const ly = Math.floor(l / s.w) * TS;
      for (const off of [8, 20]) {
        ctx.fillStyle = '#77484c';
        ctx.fillRect(lx + off, ly - 6, 1, TS + 10);
        ctx.fillRect(lx + off + 4, ly - 6, 1, TS + 10);
        ctx.fillStyle = '#d08f50';
        for (let k = 0; k < 10; k++) ctx.fillRect(lx + off + 1, ly - 4 + k * 4, 3, 1);
      }
    }
    for (const w of s.works ?? []) if (w.kind !== 'cauldron' || w.ready > s.tick) drawWork(ctx, s, w);
    if (placing) {
      if (spotsKey !== `${placing}:${s.tick}:${s.works?.length}`) refreshSpots();
      ctx.fillStyle = `rgba(255, 226, 122, ${(0.26 + 0.1 * Math.sin(now / 220)).toFixed(2)})`;
      for (const i of spots) ctx.fillRect((i % s.w) * TS + 1, Math.floor(i / s.w) * TS + 1, TS - 2, TS - 2);
    }
    for (const f of s.fires) drawFire(ctx, f.x + 0.5, f.y + 0.5, s.tick);
    if (sc.asleep || sc.night) {
      // Night fading into dawn toward the time limit. Only the ground is darkened: the men stay readable.
      const night = Math.max(0, 0.5 * (1 - s.tick / sc.timeLimit));
      ctx.fillStyle = `rgba(16, 20, 58, ${night.toFixed(3)})`;
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    drawFlag(ctx, s.flag.x, s.flag.y, s.tick, s.capture / BATTLE.captureTicks, sc.player === 'atk');
    const list = Object.values(s.squads).sort((a, b) => a.y - b.y);
    for (const x of list) {
      const p = prev.get(x.id) ?? x;
      const px = (p.x + (x.x - p.x) * alpha) * TS;
      const py = (p.y + (x.y - p.y) * alpha) * TS;
      const moving = Math.abs(p.x - x.x) + Math.abs(p.y - x.y) > 0.001;
      const acting = x.calm < 6 && !x.routed;
      // Face the way we walk; when fighting, face the nearest enemy.
      let left = facing.get(x.id) ?? x.side !== sc.player;
      if (moving && Math.abs(x.x - p.x) > 0.004) left = x.x < p.x;
      else if (acting || !facing.has(x.id)) {
        let best = Infinity;
        for (const e of list) if (e.side !== x.side) { const d = Math.hypot(e.x - x.x, e.y - x.y); if (d < best) { best = d; if (Math.abs(e.x - x.x) > 0.3) left = e.x < x.x; } }
      }
      facing.set(x.id, left);
      const chosen = isChosen(x);
      if (chosen) {
        const pulse = 1 + Math.sin(now / 160) * 0.06;
        ctx.strokeStyle = 'rgba(30, 24, 20, 0.9)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(Math.round(px), Math.round(py) + 5, 28 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 3;
        ctx.stroke();
        const o = x.order;
        const goal = o.t === 'move' ? o : o.t === 'attack' && s.squads[o.id] ? s.squads[o.id] : o.t === 'siege' || o.t === 'ladder' || o.t === 'open' ? { x: (o.tile % s.w) + 0.5, y: Math.floor(o.tile / s.w) + 0.5 } : null;
        if (goal) {
          ctx.fillStyle = o.t === 'attack' ? '#ec6a45' : '#ffd36b';
          const steps = Math.floor(Math.hypot(goal.x - x.x, goal.y - x.y) * 3);
          for (let i = 1; i < steps; i++) ctx.fillRect(Math.round(px + ((goal.x * TS - px) * i) / steps), Math.round(py + ((goal.y * TS - py) * i) / steps), 2, 2);
        }
      }
      if (x.aura) {
        ctx.strokeStyle = `rgba(255, 211, 107, ${(0.3 + 0.18 * Math.sin(s.tick / 5)).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(px), Math.round(py) + 5, 4 * TS - 10, 2 * TS, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (x.held) ctx.globalAlpha = 0.7; // waiting in the camp
      drawSquad(ctx, x, px, py, { friend: x.side === sc.player, look: sc.look?.[x.side] ?? 'medieval', moving, acting, left, tick: s.tick });
      ctx.globalAlpha = 1;
      // Strength bar above the squad.
      const w = 30;
      const bx = Math.round(px - w / 2);
      const by = Math.round(py - (x.kind === 'knights' ? 40 : x.kind === 'catapult' ? 34 : 32));
      ctx.fillStyle = 'rgba(20,16,30,0.75)';
      ctx.fillRect(bx - 1, by - 1, w + 2, 5);
      ctx.fillStyle = x.routed ? '#aaa6bc' : x.side === sc.player ? '#88a6d6' : '#ec6a45';
      ctx.fillRect(bx, by, Math.max(1, Math.round((w * x.hp) / x.maxHp)), 3);
      drawIcon(x.kind, bx - 19, by - 6, x.side === sc.player ? '#cfe0ff' : '#ffc9b0');
      const vet = vetLevel(x);
      if (vet) {
        // Veteran stars right of the strength bar.
        ctx.fillStyle = '#ffd36b';
        for (let k = 0; k < vet; k++) { const sx = bx + w + 4 + k * 6; ctx.fillRect(sx + 1, by - 2, 2, 6); ctx.fillRect(sx - 1, by, 6, 2); }
      }
      if (x.id === selected) {
        // Name of the selected squad right above it.
        const label = unitName(x.name);
        ctx.font = 'bold 11px sans-serif';
        const tw = Math.ceil(ctx.measureText(label).width);
        ctx.fillStyle = 'rgba(30, 24, 20, 0.85)';
        ctx.fillRect(Math.round(px - tw / 2) - 4, by - 18, tw + 8, 14);
        ctx.fillStyle = '#ffe27a';
        ctx.fillText(label, Math.round(px - tw / 2), by - 7);
      }
      if ((x.order.t === 'ladder' || x.order.t === 'open') && x.busy > 0) {
        ctx.fillStyle = '#ffd36b';
        ctx.fillRect(bx, by + 5, Math.round((w * x.busy) / (x.order.t === 'open' ? BATTLE.openTicks : BATTLE.ladderTicks)), 2);
      }
    }
    for (const w of s.works ?? []) if (w.kind === 'cauldron' && w.ready <= s.tick) drawWork(ctx, s, w);
    for (const f of s.fx) drawFx(ctx, f, s.tick, alpha);
    if (box && Math.hypot(box.x1 - box.x0, box.y1 - box.y0) > 6) {
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(255, 226, 122, 0.12)';
      const bx = Math.min(box.x0, box.x1);
      const by = Math.min(box.y0, box.y1);
      ctx.fillRect(bx, by, Math.abs(box.x1 - box.x0), Math.abs(box.y1 - box.y0));
      ctx.strokeRect(bx, by, Math.abs(box.x1 - box.x0), Math.abs(box.y1 - box.y0));
    }
    if (marker && now - marker.t < 600) {
      const r = 4 + ((now - marker.t) / 600) * 10;
      ctx.strokeStyle = '#ffd36b';
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(marker.x * TS - r), Math.round(marker.y * TS - r), Math.round(r * 2), Math.round(r * 2));
    }
  }

  fit();
  renderUi();
  q('clock').textContent = clockText();
  showIntro();
  requestAnimationFrame(frame);
}
