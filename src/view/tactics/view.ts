// Tactics mode screen: draws the state, turns clicks into orders. The simulation lives in src/sim/tactics.
import { TACTICS as K, TICKS_PER_SECOND } from '../../config/balance';
import { BT } from '../../config/battles.cs';
import { TT } from '../../config/tactics.cs';
import { SX, storyKind, type Story } from '../../config/tazeni.cs';
import { tacticsById } from '../../config/tacticsMaps';
import { canStand, isGate, isUp, gateGone, gateOpen, tileAt } from '../../sim/tactics/map';
import { atFlag, createTactics, defaultWidth, deployTiles, dispatchTactics, hasEngine, isGun, isHeavy, isShooter, isWaiting, makeOrder, rangeOf, tickTactics } from '../../sim/tactics/sim';
import type { Carry, Level, Man, Order, Squad, TacKind, TacScenario, TacState, WorkName } from '../../sim/tactics/types';
import { icon } from './icons';
import { LOOK_OF, loadLook, put, type Look } from './looks';
import { FR } from './people';
import { C, css, hash2, mkCanvas } from './pix';
import { medalOf } from '../../sim/tactics/campaign';
import { adviseArmy } from '../../sim/tactics/advice';
import { saveBest, setTaught, taught } from '../best';
import { makeSound } from './sound';
import { type Item, PAD, T, type World } from './world';
import './tactics.css';

const TICK_MS = 1000 / TICKS_PER_SECOND;
interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; c: string; g: number; dust?: boolean }
interface Label { x: number; y: number; text: string; t: number; c: string }
interface Pick { q?: Squad; x: number; y: number; l: Level; tile: number }

const clockText = (ticks: number): string => { const v = Math.max(0, Math.ceil(ticks / TICKS_PER_SECOND)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

/** A battle inside the campaign: its own version of the map, the army that comes along, and what follows. */
export interface March {
  sc: TacScenario;
  /** Another telling of the campaign: names, texts and the extra rule. */
  story?: Story;
  carry?: Carry;
  label: string;
  note: string;
  lost: string;
  /** A hint before the battle, where players lose the most. */
  advice?: string;
  next: string;
  retry: string;
  onWin(s: TacState, modal: HTMLElement): void;
}

/** Opens a battle; `look` other than classic loads its pictures first. */
export async function openTactics(root: HTMLElement, id: string, seed: number, look: string = LOOK_OF[id] ?? 'classic', march?: March): Promise<void> {
  mountTactics(root, id, seed, await loadLook(look), march);
}

function mountTactics(root: HTMLElement, id: string, seed0: number, art: Look, march?: March): void {
  const U = art.ui;
  const [OWN, FOE] = [U.own, U.foe];
  const { wallH, wall: wallItem, link: linkSprite } = art;
  const UP = wallH('#'); // height of a plain wall, for marks and arrows
  const sc = march?.sc ?? tacticsById(id)!;
  const story = march?.story;
  const B = { ...BT.battles[id], ...(story ? { ...story.battles[id as 'field'], history: story.history } : {}) };
  const kindName = (k: TacKind, mine: boolean) => (story && storyKind(story, k, mine)) ?? TT.kind[k].name;
  const touch = matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ac = new AbortController();
  const opt = { signal: ac.signal };
  const snd = makeSound();
  let seed = seed0;
  let s: TacState = createTactics(sc, seed, march?.carry);
  let world: World;
  let decals: HTMLCanvasElement;
  let dg: CanvasRenderingContext2D;
  let links: Item[] = [];
  let version = -1;
  let wallHp: number[] = [];
  const hitAt = new Map<number, number>();
  let selected = new Set<number>();
  let paused = false;
  let speed = 1;
  let started = false;
  let clock = 0;
  let acc = 0;
  let alpha = 0;
  let prev = new Map<number, [number, number, number]>();
  let parts: Part[] = [];
  let labels: Label[] = [];
  let shake = 0;
  let zone: boolean[] | null = null;
  let building: WorkName | null = null;
  let placed = false;
  let pen = false; // the button of the extra rule is on: the pointer draws or aims the light
  let penAt: [number, number] | null = null;
  let byHelp = false;
  let peek = -1; // squad whose card is under the mouse
  let endAt = 0;
  let auto = false; // tests: the computer plays both sides
  let mark: { x: number; y: number; t: number; c: string } | null = null;
  const groups: Record<string, number[]> = {};
  let losses = 0; // campaign: every lost try brings a bit more gold
  let rush = false; // nobody is near anybody: the approach runs faster
  let ownPace = false; // the player set the speed by hand
  const waver = new Set<number>();
  type Step = 'hire' | 'place' | 'pick' | 'send' | 'waver' | '';
  let coach: Step = march && sc.field && !march.carry && !taught() ? 'hire' : '';

  document.body.classList.add('sc-page', 'tac-page');
  root.innerHTML = `
    <div class="tac" data-look="${art.id}">
      <canvas data-k="cv"></canvas>
      <header>
        <a class="tac-b" href="?">${TT.back}</a>
        <div class="tac-top"><b data-k="time"></b><div class="tac-flag" data-k="flag" hidden><span></span><i></i></div></div>
        <div class="tac-r">
          <button class="tac-b" data-a="help" aria-label="${TT.helpTitle}">?</button>
          <button class="tac-b" data-a="sound" aria-label="${TT.sound}">♪</button>
          <button class="tac-b" data-a="speed" aria-label="${TT.faster}">1×</button>
          <button class="tac-b" data-a="pause">${TT.pause}</button>
        </div>
      </header>
      <div class="tac-say" data-k="say" data-a="jump" aria-live="polite"></div>
      <canvas class="tac-mini" data-k="mini"></canvas>
      <footer>
        <div class="tac-coach" data-k="coach" aria-live="polite" hidden><span></span><button data-a="skip">${TT.coach.skip}</button></div>
        <div class="tac-info" data-k="info"></div>
        <div class="tac-shop" data-k="shop"></div>
        <div class="tac-row"><div class="tac-cards" data-k="cards"></div><button class="tac-go" data-a="start" data-k="go">${TT.start}</button>${story?.rule.button ? `<button class="tac-tw" data-a="twist" data-k="tw" hidden><b>${story.rule.button}</b><u><s></s></u></button>` : ''}</div>
      </footer>
      <div class="tac-modal" data-k="modal"></div>
    </div>`;
  const el = (k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement;
  const cv = el('cv') as HTMLCanvasElement;
  const ctx = cv.getContext('2d', { alpha: false })!;
  const mini = el('mini') as HTMLCanvasElement;
  const nameOf = (q: Squad) => (story ? kindName(q.kind, q.side === s.player) : B.units[q.name] ?? TT.kind[q.kind].name) + (q.vet ? ` ${'★'.repeat(q.vet)}` : '');
  const dockedTowers = (): Item[] => s.links.filter((k) => k.on && k.kind === 'tower').map((k) => {
    const p = art.engine('tower', 1, s.player === 'atk');
    const y = Math.floor(k.g / s.w) * T + T / 2;
    return { ...p, x: (k.g % s.w) * T + T / 2, y: y + 6, z: y + 4, tile: k.w };
  });
  const own = () => s.squads.filter((q) => q.side === s.player && q.state !== 'gone');
  const picked = () => own().filter((q) => selected.has(q.id) && q.state === 'ok');

  // ---------- camera ----------
  let dpr = 1;
  let z = 2; // device pixels per map pixel
  let cam = { x: 0, y: 0 };
  let vw = 0;
  let vh = 0;
  const mapW = s.w * T;
  const mapH = s.h * T;
  const TOP = 54;
  // The tallest the bottom panel has been, so the map does not jump when the shop closes.
  let foot = 80;
  const bottom = () => (foot = Math.max(foot, (root.querySelector('footer') as HTMLElement).offsetHeight));
  const zooms = () => {
    const fit = Math.max(vw / (mapW + PAD * T), vh / (mapH + PAD * T));
    const out: number[] = [];
    if (art.id !== 'classic') { // never past the edge of the painted ground; pixels stay square at whole steps
      const full = Math.max(vw / (mapW + 2 * PAD * T), vh / (mapH + 2 * PAD * T));
      const list = (!art.smooth && dpr === 1 ? [1, 1.5, 2, 4] : Array.from({ length: 8 * dpr }, (_, i) => (i + 1) / 2)).filter((v) => v >= full && v <= 4 * dpr);
      return list.length ? list : [4 * dpr];
    }
    for (let v = 0.5; v <= 4 * dpr; v += 0.5) if (v >= Math.min(fit, dpr)) out.push(v);
    return out;
  };
  function resize(first = false): void {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    vw = Math.round(root.clientWidth * dpr) || Math.round(innerWidth * dpr);
    vh = Math.round(innerHeight * dpr);
    cv.width = vw;
    cv.height = vh;
    if (first) {
      const free = vh - (TOP + bottom()) * dpr;
      const whole = Math.min(vw / mapW, free / mapH);
      const list = zooms();
      const near = art.id === 'classic' ? 1.4 : 2;
      const want = innerWidth < 700 ? 1.6 * dpr : Math.max(whole, near * dpr);
      z = list.reduce((a, v) => (Math.abs(v - want) < Math.abs(a - want) ? v : a), list[0]);
      const qs = own();
      const m = qs.length ? [qs.reduce((a, q) => a + q.x, 0) / qs.length, qs.reduce((a, q) => a + q.y, 0) / qs.length] : [s.player === 'def' || !sc.field ? (s.flag % s.w) * T : 0, Math.floor(s.flag / s.w) * T];
      look(m[0], m[1]);
    }
    clampCam();
  }
  const look = (x: number, y: number) => {
    cam.x = x - vw / z / 2;
    cam.y = y - (vh / dpr + TOP - bottom()) / 2 / (z / dpr);
    clampCam();
  };
  function clampCam(): void {
    const w = vw / z;
    const h = vh / z;
    const t = (TOP * dpr) / z;
    const b = (bottom() * dpr) / z;
    const lim = (v: number, a: number, c: number) => (a > c ? (a + c) / 2 : Math.max(a, Math.min(c, v)));
    cam.x = lim(cam.x, -T, mapW + T - w);
    cam.y = lim(cam.y, -t - T * 0.5, mapH + b + T * 0.5 - h);
    const e = PAD * T;
    cam.x = Math.max(-e, Math.min(cam.x, mapW + e - w));
    cam.y = Math.max(-e, Math.min(cam.y, mapH + e - h));
  }
  function zoomAt(sx: number, sy: number, dir: number): void {
    const l = zooms();
    const i = l.indexOf(z) < 0 ? 0 : l.indexOf(z);
    const nz = l[Math.max(0, Math.min(l.length - 1, i + dir))];
    if (nz === z) return;
    const wx = cam.x + (sx * dpr) / z;
    const wy = cam.y + (sy * dpr) / z;
    z = nz;
    cam.x = wx - (sx * dpr) / z;
    cam.y = wy - (sy * dpr) / z;
    clampCam();
  }
  const toMap = (e: { clientX: number; clientY: number }): [number, number] => [cam.x + (e.clientX * dpr) / z, cam.y + (e.clientY * dpr) / z];

  // ---------- start and restart ----------
  const helpGold = () => K.help.gold * Math.min(K.help.most, losses);
  function begin(): void {
    s = createTactics(sc, seed, march?.carry);
    if (march) s.gold += helpGold();
    waver.clear();
    rush = false;
    world = art.paintWorld(s, { season: sc.season, wood: !!sc.wood, tents: !!sc.tents });
    decals = mkCanvas(mapW * art.r, mapH * art.r);
    dg = decals.getContext('2d')!;
    dg.scale(art.r, art.r);
    dg.imageSmoothingEnabled = art.smooth;
    version = s.version;
    wallHp = s.hp.slice();
    links = s.links.map((k) => (k.on ? linkSprite(s, k) : null)).filter((v): v is Item => !!v).concat(dockedTowers());
    selected = new Set();
    parts = [];
    labels = [];
    pings = [];
    hover = null;
    building = null;
    pen = false;
    prev = new Map();
    zone = deployTiles(s);
    endAt = 0;
    acc = 0;
    paused = false;
    drawMini();
    ui();
    resize(true);
  }
  let army: { buys: TacKind[]; places: { x: number; y: number }[]; works: { work: WorkName; x: number; y: number }[] } | null = null;
  /** Another try starts with the army and the places of the last one. */
  function rebuild(): void {
    if (!army) return;
    for (const kind of army.buys) dispatchTactics(s, { c: 'buy', kind });
    own().forEach((q, i) => { const p = army!.places[i]; if (p) dispatchTactics(s, { c: 'place', id: q.id, x: p.x, y: p.y }); });
    for (const w of army.works) dispatchTactics(s, { c: 'build', ...w });
    ui();
  }
  /** What comes in the first wave, so the army can be hired against it. */
  function foes(): string {
    if (!sc.field) return '';
    const n = new Map<TacKind, number>();
    for (const q of s.squads) if (q.side !== s.player) n.set(q.kind, (n.get(q.kind) ?? 0) + 1);
    return `<p class="foes"><b>${TT.against}</b>${[...n].map(([k, v]) => `<span><i data-i="${k}"></i>${v}× ${kindName(k, false).toLowerCase()}</span>`).join(' ')}</p>`;
  }
  function intro(): void {
    const m = el('modal');
    m.innerHTML = `<div class="tac-card"><small>${march ? `${march.label} · ` : ''}${s.player === 'atk' ? BT.ui.youAttack : BT.ui.youDefend} · ${B.place}</small><h1>${B.name}</h1><p>${story ? B.intro : TT.intro[id] ?? B.intro}</p>${story ? `<p class="rule"><b>${story.rule.name}.</b> ${story.rule.text} ${touch ? story.rule.touch : story.rule.mouse}</p>` : ''}${march ? `<p>${march.note}</p>` : ''}${march?.advice ? `<p class="tip">${march.advice}</p>` : ''}${foes()}
      <p class="goal">${TT.goal[sc.field ? 'field' : 'castle'][s.player](clockText(s.timeLimit))}</p>
      <ul>${(story || coach || taught() ? [] : touch ? TT.helpTouch : TT.helpMouse.slice(0, 3)).map((t) => `<li>${t}</li>`).join('')}</ul>
      <div class="tac-bts"><button class="tac-go" data-a="close">${TT.look}</button></div></div>`;
    m.classList.add('on');
    icons(m);
  }

  // ---------- picking ----------
  /** What is under the pointer: a squad, or a place with its level (the tops of walls are drawn higher than they stand). */
  function at(x: number, y: number, e?: PointerEvent): Pick {
    const r = ((e?.pointerType === 'touch' ? 20 : 11) * dpr) / z;
    let best: Squad | undefined;
    let bd = r;
    for (const q of s.squads) {
      if (q.state === 'gone') continue;
      const p = plate.get(q.id);
      if (p && Math.abs(x - p[0]) < (13 * dpr) / z && Math.abs(y - p[1]) < (13 * dpr) / z) return { q, x, y, l: q.l, tile: tileAt(s, q.x, q.y) };
    }
    // With a squad selected, a click among own men means the ground: only their banner selects them.
    const busy = selected.size > 0 && !(ptr && ptr.mode !== 'press') && !!e;
    for (const m of s.men) {
      if (busy && s.squads.find((q) => q.id === m.q)?.side === s.player) continue;
      const d = Math.hypot(m.x - x, m.y - liftOf(m) - 7 - y);
      const q = s.squads.find((v) => v.id === m.q);
      // Enemies are easier to hit than own men: most clicks near them mean an attack.
      const w = q?.side === s.player || !selected.size ? d : d - (e?.pointerType === 'touch' ? 6 : 12) * (dpr / z);
      if (w < bd) { bd = w; best = q; }
    }
    for (const h of art.heights) {
      const t = tileAt(s, x, y + h);
      if (isUp(s, t) && wallH(s.tiles[t]) === h) return { q: best, x, y: y + h, l: 1, tile: t };
    }
    const t = tileAt(s, x, y);
    return { q: best, x, y, l: 0, tile: t };
  }
  /** Pointing at the flag means going to the flag, whoever stands there. */
  const atGoal = (p: Pick): Pick => (Math.hypot(p.x - ((s.flag % s.w) + 0.5) * T, p.y + 12 - (Math.floor(s.flag / s.w) + 0.5) * T) < T * 1.1 ? { q: undefined, x: ((s.flag % s.w) + 0.5) * T, y: (Math.floor(s.flag / s.w) + 0.5) * T, l: 0, tile: s.flag } : p);
  const liftOf = (m: Man): number => {
    if (m.ln >= 0) {
      const L = s.links[m.ln];
      const n = L.kind === 'stairs' ? K.stairs.climb : L.kind === 'tower' ? K.siegeTower.climb : K.ladder.climb;
      const k = Math.min(1, m.lt / n);
      return wallH(s.tiles[L.w]) * (m.ld > 0 ? k : 1 - k);
    }
    return m.l ? wallH(s.tiles[tileAt(s, m.x, m.y)]) : 0;
  };
  const plate = new Map<number, [number, number]>();

  /** What a click there would mean for the selected squad. */
  function verb(q: Squad, p: Pick): string {
    if (p.q && p.q.side !== s.player && !(p.q.l && !q.l && (q.kind === 'ladders' || q.kind === 'tower')) && q.kind !== 'ram' && q.kind !== 'tower' && q.kind !== 'cauldron') return isShooter(q.kind) || isGun(q.kind) || q.kind === 'ballista' ? 'shoot' : 'attack';
    const o = makeOrder(s, q, { x: p.x, y: p.y, l: p.l });
    if (!o) return 'no';
    if (o.kind === 'siege') return q.kind === 'ram' ? (isGate(s, o.tile!) ? 'ram' : 'ramWall') : isGun(q.kind) ? 'bombard' : q.kind === 'ladders' && !isGate(s, o.tile!) ? 'ladder' : q.kind === 'tower' ? 'tower' : 'axes';
    return o.l ? 'up' : 'move';
  }

  function order(p: Pick, add: boolean, line?: [number, number]): void {
    const qs = picked();
    if (!qs.length) return;
    if (!line) p = atGoal(p);
    // While preparing, a click into the bright field puts the squad there.
    if (s.phase === 'deploy' && qs.length === 1 && !add && !p.q && zone?.[p.tile] && dispatchTactics(s, { c: 'place', id: qs[0].id, x: p.x, y: p.y }) === 'ok') { snd.play('order'); return ui(); }
    const foe = p.q && p.q.side !== s.player ? p.q.id : undefined;
    const r = dispatchTactics(s, { c: 'order', ids: qs.map((q) => q.id), x: p.x, y: p.y, l: p.l, foe, add, x2: line?.[0], y2: line?.[1] });
    snd.play(r === 'no' ? 'no' : 'order');
    if (r !== 'no' && s.phase === 'play' && (coach === 'pick' || coach === 'send')) coachTo('waver');
    mark = { x: p.x, y: p.y - (p.l ? UP : 0), t: clock, c: r === 'no' ? U.cream : foe != null ? FOE : OWN };
    if (r === 'no') tell(TT.noPlace);
    else if (r === 'wait') tell(TT.wait);
    else if (foe != null && qs.length === 1 && (qs[0].kind === 'ballista' || qs[0].l) && rangeOf(s, qs[0]) && Math.hypot(p.q!.x - qs[0].x, p.q!.y - qs[0].y) > rangeOf(s, qs[0])) tell(TT.far);
    ui();
  }
  function select(ids: number[], add = false): void {
    if (!add) selected = new Set();
    for (const i of ids) { if (add && selected.has(i)) selected.delete(i); else selected.add(i); }
    building = null;
    snd.play('pick');
    if (coach === 'pick' && selected.size) coachTo('send');
    ui();
  }

  // ---------- input ----------
  interface Ptr { id: number; sx: number; sy: number; x: number; y: number; mode: 'press' | 'pan' | 'box' | 'place' | 'send' | 'line'; hit: Pick; right: boolean; cam: { x: number; y: number }; touch: boolean }
  let ptr: Ptr | null = null;
  const fingers = new Map<number, [number, number]>();
  let pinch: { d: number; z: number; mx: number; my: number } | null = null;
  let hover: Pick | null = null;
  cv.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  cv.addEventListener('pointerdown', (e) => {
    snd.init();
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      ptr = null;
      return;
    }
    if (fingers.size > 2 || s.phase === 'over') return;
    const [x, y] = toMap(e);
    if (pen && e.button === 0) { penAt = null; return stroke(x, y); }
    ptr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x, y, mode: e.button === 1 ? 'pan' : 'press', hit: at(x, y, e), right: e.button === 2, cam: { ...cam }, touch: e.pointerType === 'touch' };
  }, opt);
  cv.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      cam.x -= ((mx - pinch.mx) * dpr) / z;
      cam.y -= ((my - pinch.my) * dpr) / z;
      const l = zooms();
      const want = (pinch.z * d) / pinch.d;
      const nz = l.reduce((p, v) => (Math.abs(v - want) < Math.abs(p - want) ? v : p), l[0]);
      const dir = l.indexOf(nz) - l.indexOf(z);
      if (dir) zoomAt(mx, my, dir);
      pinch.mx = mx;
      pinch.my = my;
      clampCam();
      return;
    }
    const [x, y] = toMap(e);
    if (pen && !ptr) { hover = at(x, y, e); if (fingers.has(e.pointerId)) stroke(x, y); return; }
    if (!ptr || ptr.id !== e.pointerId) {
      if (e.pointerType !== 'touch') { hover = at(x, y, e); info(); }
      return;
    }
    ptr.x = x;
    ptr.y = y;
    if (ptr.mode === 'press' && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > (ptr.touch ? 10 : 5)) {
      const mine = ptr.hit.q && ptr.hit.q.side === s.player && ptr.hit.q.state === 'ok' ? ptr.hit.q : null;
      if (ptr.right) ptr.mode = picked().length ? 'line' : 'pan';
      else if (mine && !building) {
        if (!selected.has(mine.id)) select([mine.id]);
        ptr.mode = s.phase === 'deploy' ? 'place' : 'send';
      } else ptr.mode = ptr.touch ? 'pan' : 'box';
    }
    if (ptr.mode === 'pan') { cam.x = ptr.cam.x - ((e.clientX - ptr.sx) * dpr) / z; cam.y = ptr.cam.y - ((e.clientY - ptr.sy) * dpr) / z; clampCam(); }
    if (ptr.mode === 'place') {
      const p = at(x, y);
      dispatchTactics(s, { c: 'place', id: ptr.hit.q!.id, x: p.x, y: p.y });
    }
    if (ptr.mode === 'send') hover = at(x, y, e);
  }, opt);
  const up = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (pen && penAt) { penAt = null; if (s.tw?.k === 'light') { pen = false; ui(); } return; }
    const p = ptr;
    if (!p || p.id !== e.pointerId) return;
    ptr = null;
    if (e.type === 'pointercancel') return;
    const [x, y] = toMap(e);
    if (p.mode === 'press') return click(at(x, y, e), e.shiftKey, p.right);
    if (p.mode === 'line') {
      const a = groundAt(p.hit.x, p.hit.y);
      return order(p.hit.q && p.hit.q.side !== s.player ? p.hit : { ...a }, e.shiftKey, [x, y]);
    }
    if (p.mode === 'send') { const t = at(x, y, e); return order(t.q && t.q.side === s.player ? { ...t, q: undefined } : t, e.shiftKey); }
    if (p.mode === 'place') {
      const t = at(x, y);
      if (dispatchTactics(s, { c: 'place', id: p.hit.q!.id, x: t.x, y: t.y }) !== 'ok') { tell(TT.noRoom); snd.play('no'); } else snd.play('order');
      return ui();
    }
    if (p.mode === 'box') {
      const [bx, by] = [cam.x + (p.sx * dpr) / z, cam.y + (p.sy * dpr) / z];
      const inBox = own().filter((q) => q.state === 'ok' && q.x > Math.min(bx, x) && q.x < Math.max(bx, x) && q.y > Math.min(by, y) && q.y < Math.max(by, y));
      select(inBox.map((q) => q.id), e.shiftKey);
    }
  };
  /** The pen or the light follows the pointer. */
  function stroke(x: number, y: number): void {
    if (s.tw?.k === 'light') { dispatchTactics(s, { c: 'light', x, y }); penAt = [x, y]; return; }
    const [x0, y0] = penAt ?? [x, y];
    penAt = [x, y];
    const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 8));
    let did = false;
    for (let i = 1; i <= n; i++) {
      const r = dispatchTactics(s, { c: 'ink', x: x0 + ((x - x0) * i) / n, y: y0 + ((y - y0) * i) / n });
      if (r === 'ok') did = true;
      if (r === 'poor') { tell(TT.dry); break; }
    }
    if (did) { snd.play('ladder'); ui(); }
  }
  const groundAt = (x: number, y: number): Pick => ({ ...at(x, y), q: undefined });
  cv.addEventListener('pointerup', up, opt);
  cv.addEventListener('pointercancel', up, opt);
  let lastClick = { t: 0, id: -1 };
  function click(p: Pick, shift: boolean, right: boolean): void {
    if (building) {
      const r = dispatchTactics(s, { c: 'build', work: building, x: p.x, y: p.y });
      snd.play(r === 'ok' ? 'order' : 'no');
      placed = r === 'ok';
      if (r === 'poor') tell(TT.poor);
      else if (r === 'no') tell(TT.noPlace);
      return ui();
    }
    const mine = p.q && p.q.side === s.player && p.q.state === 'ok' ? p.q : null;
    if (mine && !right) {
      // Second click in a row: every squad of the same kind.
      if (lastClick.id === mine.id && performance.now() - lastClick.t < 350) return select(own().filter((q) => q.kind === mine.kind).map((q) => q.id));
      lastClick = { t: performance.now(), id: mine.id };
      return select([mine.id], shift);
    }
    if (picked().length) return order(mine ? { ...p, q: undefined } : p, shift);
    if (p.q && p.q.side !== s.player) return tell(`${nameOf(p.q)}: ${TT.men(p.q.n)}, ${TT.kind[p.q.kind].does}`);
  }
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const step = Math.abs(e.deltaY) >= 40 && !e.deltaX;
    if (e.ctrlKey || step) { wheel += e.ctrlKey ? e.deltaY * 4 : e.deltaY; if (Math.abs(wheel) > 60) { zoomAt(e.clientX, e.clientY, wheel < 0 ? 1 : -1); wheel = 0; } }
    else { cam.x += (e.deltaX * dpr) / z; cam.y += (e.deltaY * dpr) / z; clampCam(); }
  }, { ...opt, passive: false });
  let wheel = 0;
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (/^[1-9]$/.test(k)) {
      if (e.ctrlKey || e.shiftKey) groups[k] = [...selected];
      else if (groups[k]) select(groups[k]);
      else { const q = own()[+k - 1]; if (q) select([q.id]); }
      return;
    }
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); return; }
    if (k === 'q') return act('twist');
    if (k === ' ') { e.preventDefault(); if (s.phase === 'play') act('pause'); }
    else if (k === 'escape') { if (el('modal').classList.contains('on') && s.phase !== 'over') act('close'); else if (pen) act('twist'); else { building = null; select([]); } }
    else if (k === 'e') select(own().map((q) => q.id));
    else if (k === 'x') act('halt');
    else if (k === '+' || k === '=') zoomAt(innerWidth / 2, innerHeight / 2, 1);
    else if (k === '-') zoomAt(innerWidth / 2, innerHeight / 2, -1);
  }, opt);
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()), opt);
  window.addEventListener('blur', () => keys.clear(), opt);
  window.addEventListener('resize', () => resize(), opt);
  document.addEventListener('visibilitychange', () => { if (document.hidden && s.phase === 'play' && !paused) act('pause'); }, opt);
  mini.addEventListener('pointerdown', (e) => {
    const r = mini.getBoundingClientRect();
    look(((e.clientX - r.left) / r.width) * mapW, ((e.clientY - r.top) / r.height) * mapH);
  }, opt);
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-q],[data-buy],[data-work]');
    if (!b) return;
    snd.init();
    if (b.dataset.a) return act(b.dataset.a);
    if (b.dataset.q) {
      const q = s.squads.find((v) => v.id === +b.dataset.q!)!;
      if (q.state === 'gone') return;
      if (selected.has(q.id) && selected.size === 1 && !onScreen(q)) look(q.x, q.y);
      return select([q.id], (e as MouseEvent).shiftKey);
    }
    if (b.dataset.work) { building = building === b.dataset.work && !placed ? null : (b.dataset.work as WorkName); placed = false; selected.clear(); return ui(); }
    const r = dispatchTactics(s, { c: 'buy', kind: b.dataset.buy as TacKind });
    if (r === 'ok') { const q = s.squads[s.squads.length - 1]; select([q.id]); snd.play('coin'); if (coach === 'hire' && own().length > 2) coachTo('place'); if (!onScreen(q)) look(q.x, q.y); } else { snd.play('no'); tell(r === 'poor' ? TT.poor : TT.noPlace); }
  }, opt);
  root.addEventListener('pointerover', (e) => { const c = (e.target as HTMLElement).closest?.<HTMLElement>('[data-q]'); peek = c && e.pointerType !== 'touch' ? +c.dataset.q! : -1; }, opt);
  const onScreen = (q: Squad) => q.x > cam.x && q.x < cam.x + vw / z && q.y > cam.y + (TOP * dpr) / z && q.y < cam.y + (vh - bottom() * dpr) / z;

  function act(a: string, quiet = false): void {
    if (a === 'start') {
      if (!own().length) return tell(TT.prepHintBuy);
      army = {
        buys: own().filter((q) => q.bought).map((q) => q.kind),
        places: own().map((q) => ({ x: q.x, y: q.y })),
        works: s.works.map((w) => ({ work: w.kind, x: ((w.tile % s.w) + 0.5) * T, y: (Math.floor(w.tile / s.w) + 0.5) * T })),
      };
      dispatchTactics(s, { c: 'start' });
      zone = null;
      building = null;
      started = true;
      snd.play('horn');
      if (coach) { coachTo('pick'); const f = s.squads.find((q) => q.side !== s.player); if (f) pings.push({ x: f.x, y: f.y, t: clock + 0.1, bad: true }, { x: f.x, y: f.y, t: clock + 3, bad: true }); }
      ui();
      requestAnimationFrame(clampCam);
    } else if (a === 'pause') {
      if (s.phase !== 'play') return;
      paused = !paused;
      if (paused && !quiet) tell(TT.paused);
      ui();
    } else if (a === 'advise') {
      if (!adviseArmy(s)) return;
      selected.clear();
      building = null;
      snd.play('coin');
      const qs = own();
      look(qs.reduce((n, q) => n + q.x, 0) / qs.length, qs.reduce((n, q) => n + q.y, 0) / qs.length);
      tell(TT.advised);
      if (coach === 'hire') coachTo('place');
      ui();
    } else if (a === 'skip') { coachTo(''); setTaught(); }
    else if (a === 'speed') { ownPace = true; speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; ui(); }
    else if (a === 'twist') { if (!story?.rule.button || s.phase !== 'play') return; pen = !pen; penAt = null; building = null; snd.play('pick'); ui(); }
    else if (a === 'sound') { snd.mute(!snd.muted); ui(); }
    else if (a === 'halt') { dispatchTactics(s, { c: 'halt', ids: [...selected] }); ui(); }
    else if (a === 'all') select(own().map((q) => q.id));
    else if (a === 'none') select([]);
    else if (a === 'sell') { for (const i of selected) dispatchTactics(s, { c: 'sell', id: i }); select([]); }
    else if (a === 'yield') { dispatchTactics(s, { c: 'yield' }); paused = false; el('modal').classList.remove('on'); ending(); }
    else if (a === 'jump') { if (jump) look(jump[0], jump[1]); }
    else if (a === 'close') { el('modal').classList.remove('on'); if (byHelp && paused) act('pause'); byHelp = false; }
    else if (a === 'march') march?.onWin(s, el('modal'));
    else if (a === 'again') { seed = Math.floor(Math.random() * 1e9); el('modal').classList.remove('on'); begin(); rebuild(); }
    else if (a === 'help') {
      if (s.phase === 'play' && !paused) { act('pause', true); byHelp = true; }
      const m = el('modal');
      const kinds = [...new Set([...s.squads.map((q) => q.kind), ...sc.supply.kinds])];
      m.innerHTML = `<div class="tac-card"><h1>${TT.helpTitle}</h1>${story ? `<p class="rule"><b>${story.rule.name}.</b> ${story.rule.text} ${touch ? story.rule.touch : story.rule.mouse}</p>` : ''}<ul>${(touch ? TT.helpTouch : TT.helpMouse).map((t) => `<li>${t}</li>`).join('')}</ul>
        <div class="tac-kinds">${kinds.map((k) => `<div><i data-i="${k}"></i><b>${kindName(k, true)}</b><span>${TT.kind[k].does}</span></div>`).join('')}</div>
        <div class="tac-bts"><button class="tac-go" data-a="close">${TT.resume}</button>${s.phase === 'play' ? `<button class="tac-b" data-a="yield">${TT.yield}</button>` : ''}</div></div>`;
      m.classList.add('on');
      icons(m);
    }
  }
  /** The next step of the first battle; the last one goes away by itself. */
  function coachTo(step: Step): void {
    coach = step;
    if (step === 'waver') setTaught();
    coachT = step === 'waver' ? 14 : 0;
    ui();
  }
  let coachT = 0;
  const icons = (r: HTMLElement) => r.querySelectorAll<HTMLElement>('[data-i]').forEach((i) => { const c = icon(i.dataset.i as TacKind, U.cream); const n = mkCanvas(9, 9); n.getContext('2d')!.drawImage(c, 0, 0); i.replaceChildren(n); });

  // ---------- panels ----------
  let sayT = 0;
  const queue: [string, boolean, ([number, number] | null)?][] = [];
  let jump: [number, number] | null = null;
  let pings: { x: number; y: number; t: number; bad: boolean }[] = [];
  const said = new Map<string, number>();
  function tell(text: string, bad = false, at: [number, number] | null = null): void {
    if (clock - (said.get(text) ?? -99) < 12 && queue.length + sayT > 0) return;
    said.set(text, clock);
    if (sayT > 1.4 && queue.length < 2) { queue.push([text, bad, at]); return; }
    const m = el('say');
    m.textContent = text;
    jump = at;
    m.className = `tac-say on${bad ? ' bad' : ''}`;
    sayT = 2.2 + text.length * 0.035;
  }
  const eating = new Map<number, number>();
  const doing = (q: Squad): string => (q.state === 'rout' ? 'rout' : isWaiting(q) ? 'wait' : q.fighting > q.n * 0.15 ? 'fight' : q.order.kind === 'siege' ? 'siege' : q.order.kind === 'attack' ? (isShooter(q.kind) ? 'shoot' : 'attack') : q.arrived || q.order.kind === 'hold' ? (isShooter(q.kind) && q.aim >= 0 ? 'shoot' : 'hold') : 'move');
  function info(): void {
    const box = el('info');
    let t = '';
    const qs = picked();
    if (pen) t = `<b>${story!.rule.name}</b> ${story!.rule.hint}`;
    else if (building) t = `<b>${TT.work[building].name}</b> ${TT.work[building].does}`;
    else if (!qs.length && hover?.q && hover.q.side !== s.player && hover.q.state !== 'gone') t = `<b class="foe">${nameOf(hover.q)}</b> ${TT.men(hover.q.n)}, ${TT.kind[hover.q.kind].does}`;
    else if (qs.length === 1) t = `<b>${nameOf(qs[0])}</b> ${TT.kind[qs[0].kind].does}${s.phase === 'play' ? ` · ${clock - (eating.get(qs[0].id) ?? -9) < 1.5 ? SX.eats : TT.state[doing(qs[0])]}` : ''}${hover?.q && hover.q.side !== s.player && hover.q.state !== 'gone' ? ` · ${TT.target}: <b class="foe">${nameOf(hover.q)}, ${TT.men(hover.q.n)}</b>` : ''}`;
    else if (qs.length) t = `<b>${TT.squads(qs.length)}</b>`;
    else if (s.phase === 'deploy' && !coach) t = sc.field && !own().length ? TT.prepHintBuy : TT.prepHint;
    if (qs.length && !pen) {
      t += ` <button data-a="none">×</button>`;
      if (s.phase === 'deploy' && qs.every((q) => q.bought)) t += ` <button data-a="sell">${TT.sell}</button>`;
      if (s.phase === 'play') t += ` <button data-a="halt">${TT.halt}</button>`;
    }
    if (box.innerHTML !== t) box.innerHTML = t;
    box.hidden = !t;
  }
  let cardsKey = '';
  function ui(): void {
    const qs = s.squads.filter((q) => q.side === s.player);
    root.querySelector('.tac')!.classList.toggle('deploy', s.phase === 'deploy');
    el('go').hidden = s.phase !== 'deploy';
    const key = qs.map((q) => q.id).join() + s.phase;
    if (key !== cardsKey) {
      cardsKey = key;
      el('cards').innerHTML = (qs.length > 1 ? `<button class="tac-q all" data-a="all">${TT.all}</button>` : '') + qs.map((q) => `<button class="tac-q" data-q="${q.id}" title="${nameOf(q)}"><i data-i="${q.kind}"></i><span></span>${q.vet ? `<em>${'★'.repeat(q.vet)}</em>` : ''}<u><s></s></u></button>`).join('');
      icons(el('cards'));
      el('cards').scrollLeft = 0;
      const shop = el('shop');
      shop.hidden = s.phase !== 'deploy' || !sc.supply.gold;
      if (!shop.hidden) {
        shop.innerHTML = `<b data-k="gold"></b>${sc.field ? `<button class="adv" data-a="advise">${TT.advise}</button>` : ''}` + sc.supply.kinds.map((k) => `<button data-buy="${k}" title="${TT.kind[k].does}"><i data-i="${k}"></i>${kindName(k, true)}<em>${K.units[k].cost}</em></button>`).join('')
          + sc.supply.works.map((k) => `<button data-work="${k}" title="${TT.work[k].does}"><i data-i="${k}"></i>${TT.work[k].name}<em>${K.works[k].cost}</em></button>`).join('');
        icons(shop);
      }
    }
    for (const q of qs) {
      const b = root.querySelector<HTMLElement>(`[data-q="${q.id}"]`);
      if (!b) continue;
      b.classList.toggle('gone', q.state === 'gone');
      b.classList.toggle('on', selected.has(q.id) && q.state !== 'gone');
      b.classList.toggle('rout', q.state === 'rout');
      b.classList.toggle('waver', waver.has(q.id) && q.state === 'ok');
      b.classList.toggle('fight', s.phase === 'play' && q.fighting > q.n * 0.15);
      b.querySelector('span')!.textContent = String(q.n);
      (b.querySelector('s') as HTMLElement).style.width = `${Math.max(0, Math.min(100, (q.morale / q.moraleMax) * 100))}%`;
    }
    const tw = root.querySelector<HTMLElement>('[data-k="tw"]');
    if (tw) {
      tw.hidden = s.phase !== 'play';
      tw.classList.toggle('on', pen);
      (tw.querySelector('u') as HTMLElement).hidden = s.tw?.k !== 'ink';
      if (s.tw?.k === 'ink') (tw.querySelector('s') as HTMLElement).style.width = `${(s.tw.left / K.twist.ink.pot) * 100}%`;
    }
    const c = el('coach');
    c.hidden = !coach || s.phase === 'over';
    if (coach) c.querySelector('span')!.textContent = TT.coach[coach];
    root.querySelector('.tac')!.setAttribute('data-coach', coach);
    const g = root.querySelector('[data-k="gold"]');
    if (g) g.textContent = TT.gold(s.gold);
    root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => { b.disabled = K.units[b.dataset.buy!].cost > s.gold; });
    root.querySelectorAll<HTMLButtonElement>('[data-work]').forEach((b) => { b.disabled = K.works[b.dataset.work as WorkName].cost > s.gold; b.classList.toggle('on', building === b.dataset.work); });
    const a = (k: string) => root.querySelector(`[data-a="${k}"]`) as HTMLElement;
    a('pause').hidden = a('speed').hidden = s.phase === 'deploy';
    a('pause').textContent = paused ? TT.resume : TT.pause;
    a('speed').textContent = speed === 0.5 ? '½×' : `${speed}×`;
    a('sound').classList.toggle('off', snd.muted);
    root.querySelector('.tac')!.classList.toggle('paused', paused);
    info();
    head();
  }
  function head(): void {
    el('time').textContent = s.phase === 'deploy' ? `${B.name}` : `${TT.time} ${clockText(s.timeLimit - s.tick)}${rush ? ' ▸▸' : ''}`;
    el('time').title = rush ? TT.march : '';
    const f = el('flag');
    f.hidden = s.capture <= 0 || s.phase !== 'play';
    if (!f.hidden) {
      f.querySelector('span')!.textContent = s.player === 'atk' ? TT.flagOwn : TT.flagFoe;
      (f.querySelector('i') as HTMLElement).style.width = `${(s.capture / s.captureTicks) * 100}%`;
      f.classList.toggle('bad', s.player === 'def');
    }
  }

  // ---------- what happened ----------
  const rn = (a: number, b: number) => a + Math.random() * (b - a);
  const { dust: DUST, chip: CHIP, stone: STONE, smoke: SMOKE } = U;
  const anyOf = (a: string[]) => a[Math.floor(Math.random() * a.length)];
  function puff(x: number, y: number, n: number, v: number, col: string[], o: Partial<Part> = {}): void {
    for (let i = 0; i < n && parts.length < 700; i++) {
      const a = rn(0, 6.28);
      const w = rn(0.2, 1) * v;
      parts.push({ x: x + rn(-3, 3), y: y + rn(-2, 2), z: rn(0, 5), vx: Math.cos(a) * w, vy: Math.sin(a) * w * 0.6, vz: rn(10, 40), t: 0, life: rn(0.4, 1.1), s: rn(1.5, 4), c: anyOf(col), g: 0, dust: true, ...o });
    }
  }
  const chips = (x: number, y: number, n: number, v: number, col: string[]) => puff(x, y, n, v, col, { g: 260, dust: false, vz: rn(50, 110), life: rn(0.6, 1.2), s: rn(1, 3) });
  const kick = (v: number) => { if (!calm) shake = Math.max(shake, v); };
  /** Events that get a mark on the map: they change where the fight will be. */
  const LOUD = ['breach', 'gate', 'unbar', 'ladder', 'dock', 'onWall', 'flag', 'smash', 'soon'];
  function events(): void {
    const mineSide = s.player;
    const who = (k: string, bad: boolean, name = '') => { const t = TT.ev[k + (bad ? 'Own' : 'Foe')] ?? TT.ev[k]; if (t) tell(typeof t === 'string' ? t : t(name), bad, where); if (LOUD.includes(k)) pings.push({ x: where[0], y: where[1], t: clock, bad }); };
    let where: [number, number] = [0, 0];
    for (const e of s.ev) {
      where = [e.x, e.y];
      const q = e.q != null ? s.squads.find((v) => v.id === e.q) : undefined;
      switch (e.k) {
        case 'event': { const t = B.events[e.n!]; if (t) { tell(t); snd.play('horn'); } break; }
        case 'bow': case 'clash': case 'ballista': snd.play(e.k); break;
        case 'gun': snd.play('gun'); puff(e.x, e.y - 8 - (e.l ? UP : 0), 2, 8, SMOKE.slice(0, 2), { s: 4, life: 1.4 }); break;
        case 'cannon': snd.play('cannon'); puff(e.x, e.y - 10, 16, 30, SMOKE, { s: 6, life: 1.8 }); kick(3); break;
        case 'throw': snd.play('throw'); puff(e.x, e.y, 4, 16, DUST); break;
        case 'charge': snd.play('charge'); shout(`c${e.q}`, TT.mark.charge, e.x, e.y, q?.side === mineSide); puff(e.x, e.y, 5, 34, DUST); kick(1.5); break;
        case 'flank': { const mine = e.side === mineSide; if (mine) snd.play('flank'); shout('f', TT.mark.flank, e.x, e.y, mine); break; }
        case 'ram': snd.play('ram'); chips(e.x, e.y + 2, 6, 50, CHIP); puff(e.x, e.y, 5, 26, DUST); kick(2); break;
        case 'impact': snd.play('impact'); { const h = e.l ? 12 : 0; chips(e.x, e.y - h, 12, 80, STONE); puff(e.x, e.y - h, 9, 44, DUST); } kick(3); crater(e.x, e.y, !!e.l); break;
        case 'breach': snd.play('breach'); puff(e.x, e.y, 34, 70, DUST, { s: 6, life: 1.7 }); chips(e.x, e.y - 8, 30, 110, sc.wood ? CHIP : STONE); kick(7); who('breach', mineSide === 'def'); break;
        case 'gate': snd.play('gate'); chips(e.x, e.y, 34, 100, CHIP); puff(e.x, e.y, 20, 55, DUST); kick(6); who('gate', mineSide === 'def'); break;
        case 'unbar': snd.play('ladder'); who('unbar', mineSide === 'def'); break;
        case 'ladder': case 'dock': snd.play('ladder'); puff(e.x, e.y + 6, 8, 24, DUST); who(e.k, mineSide === 'def'); break;
        case 'topple': snd.play('topple'); puff(e.x, e.y + 14, 9, 30, DUST); who('topple', mineSide === 'atk'); break;
        case 'onWall': who('onWall', mineSide === 'def'); break;
        case 'soon': snd.play('horn'); who('soon', e.side !== mineSide); break;
        case 'beaten': snd.play(e.side === mineSide ? 'rout' : 'cheer'); who('beaten', e.side === mineSide); break;
        case 'smash': snd.play('smash'); chips(e.x, e.y - 6, 26, 90, CHIP); puff(e.x, e.y, 14, 40, DUST); kick(4); who('smash', e.side === mineSide); break;
        case 'stakes': chips(e.x, e.y, 10, 50, CHIP); break;
        case 'pit': puff(e.x, e.y, 10, 26, DUST); who('pit', false); break;
        case 'oil': snd.play('oil'); for (let i = 0; i < 34; i++) parts.push({ x: e.x + rn(-16, 16), y: e.y + rn(-12, 14), z: rn(0, 14), vx: rn(-10, 10), vy: rn(-4, 12), vz: rn(4, 26), t: 0, life: rn(0.6, 1.7), s: rn(2, 5), c: anyOf([U.cream, DUST[0], U.gold, SMOKE[1]]), g: 0, dust: true }); break;
        case 'hit': case 'block': if (Math.random() < 0.5) parts.push({ x: e.x, y: e.y - (e.l ? UP : 0), z: 8, vx: rn(-14, 14), vy: 0, vz: 26, t: 0, life: 0.3, s: 1.6, c: e.k === 'hit' ? U.foeBar : U.cream, g: 160 }); break;
        case 'miss': stick(e.x, e.y - (e.l ? UP : 0)); break;
        case 'chip': chips(e.x, e.y - 8, 5, 40, CHIP); break;
        case 'eat': if (e.n) labels.push({ x: e.x, y: e.y - 14, text: '+1', t: 0, c: e.side === mineSide ? U.gold : U.foeBar }); puff(e.x, e.y - 3, 3, 10, e.side === mineSide ? [U.foe, U.cream] : [U.cream, DUST[0]], { s: 2, life: 0.5 }); eating.set(e.q!, clock); break;
        case 'fall': if (s.tw?.k !== 'feast') body(e.x, e.y, e.l ? UP : 0, q); break;
        case 'rout': snd.play(e.side === mineSide ? 'rout' : 'cheer'); if (q) { labels.push({ x: e.x, y: e.y - 26, text: TT.mark.flee, t: 0, c: e.side === mineSide ? U.foeBar : U.gold }); if (e.side === mineSide) who('rout', true, nameOf(q)); } break;
        case 'rally': if (q && e.side === mineSide) who('rally', false, nameOf(q)); break;
        case 'alarm': snd.play('alarm'); who('alarm', mineSide === 'def'); break;
        case 'fire': fires.push({ x: e.x, y: e.y, r: e.n! * T, t: clock }); snd.play('breach'); kick(4); break;
        case 'flag': snd.play('horn'); who('flag', mineSide === 'def'); break;
        case 'over': endAt = clock + 1.6; snd.play(s.outcome!.win ? 'win' : 'lose'); break;
      }
    }
  }
  /** A word over the map, each kind once in a while. */
  const shouted = new Map<string, number>();
  function shout(key: string, t: string, x: number, y: number, mine: boolean): void {
    if (clock - (shouted.get(key) ?? -99) < 4) return;
    shouted.set(key, clock);
    labels.push({ x, y: y - 24, text: t, t: 0, c: mine ? U.gold : U.foeBar });
  }
  /** Own squads about to run: said in time, so the player can still pull them out. */
  function watch(): void {
    const B0 = K.morale.breakAt;
    for (const q of own()) {
      const k = (q.morale - B0) / (q.moraleMax - B0);
      if (q.state !== 'ok' || k > 0.6) waver.delete(q.id);
      else if (k < 0.32 && !waver.has(q.id)) {
        waver.add(q.id);
        snd.play('waver');
        labels.push({ x: q.x, y: q.y - 26, text: TT.mark.waver, t: 0, c: U.foeBar });
        tell((TT.ev.waver as (n: string) => string)(nameOf(q)), true, [q.x, q.y]);
      }
    }
    // Nobody near anybody: no reason to make the player wait.
    let near = Infinity;
    for (const q of own()) for (const v of s.squads) if (v.side !== q.side && v.state === 'ok') near = Math.min(near, Math.hypot(v.x - q.x, v.y - q.y) - Math.max(q.range, v.range, 0));
    rush = sc.field && s.player === 'def' && !ownPace && !pen && coach !== 'pick' && coach !== 'send' && near > 4 * T && !s.squads.some((q) => q.fighting > 0 || (q.state === 'rout' && q.calm < 10));
  }
  const fires: { x: number; y: number; r: number; t: number }[] = [];
  function crater(x: number, y: number, up2: boolean): void {
    if (up2 && isUp(s, tileAt(s, x, y))) return;
    dg.fillStyle = 'rgba(42,28,51,.35)';
    dg.beginPath();
    dg.ellipse(x, y, 7, 4, 0, 0, 7);
    dg.fill();
  }
  function stick(x: number, y: number): void {
    if (s.tiles[tileAt(s, x, y)] === '~') return;
    dg.fillStyle = art.id === 'classic' ? 'rgba(59,42,62,.8)' : U.ink;
    dg.fillRect(Math.round(x), Math.round(y) - 3, 1, 3);
    dg.fillStyle = art.id === 'classic' ? '#e8dcc0' : U.cream;
    dg.fillRect(Math.round(x) - 1, Math.round(y) - 4, 1, 2);
  }
  function body(x: number, y: number, h: number, q?: Squad): void {
    if (!q || s.tiles[tileAt(s, x, y)] === '~') return;
    if (art.sparse && ((x * 3 + y * 5) | 0) % 3) return; // big figures: fewer of the fallen, or the field turns into a heap
    // Those who fall from a wall land in front of it.
    dg.globalAlpha = art.sparse ? 0.85 : 0.6;
    art.man(dg, q.kind, sc.look[q.side], q.side === s.player, Math.floor(x * 7 + y), FR.dead, Math.round(x), Math.round(y - h), x % 2 > 1, false);
    dg.globalAlpha = 1;
  }

  // ---------- drawing ----------
  function refreshWalls(): void {
    if (version !== s.version) {
      version = s.version;
      links = s.links.map((k) => (k.on ? linkSprite(s, k) : null)).filter((v): v is Item => !!v).concat(dockedTowers());
      const g = world.ground.getContext('2d')!;
      g.save();
      g.scale(1 / (world.k ?? 1), 1 / (world.k ?? 1));
      g.translate(PAD * T, PAD * T);
      for (const [t] of [...world.walls]) {
        if (!isUp(s, t)) {
          world.walls.delete(t);
          const r = art.rubble(t, !!sc.wood);
          if (art.id === 'classic') put(g, r, (t % s.w) * T, Math.floor(t / s.w) * T);
          else for (let i = 0; i < 3; i++) put(g, r, (t % s.w) * T + 5 + i * 8, Math.floor(t / s.w) * T + 11 + ((i * 7) % 12)); // a heap over the whole tile
          for (const u of [t - 1, t + 1, t - s.w, t + s.w]) if (world.walls.has(u)) world.walls.set(u, wallItem(s, u, !!sc.wood, sc.season === 3));
        } else if (isGate(s, t)) world.walls.set(t, wallItem(s, t, !!sc.wood, sc.season === 3));
      }
      // Planks laid over a broken bridge.
      s.tiles.forEach((c, t) => {
        if (c !== '=' || (s.tw?.k === 'ink' && s.tw.bridges.some((b) => b.t === t)) || sc.map[Math.floor(t / s.w)][t % s.w] !== '~') return;
        const x = (t % s.w) * T;
        const y = Math.floor(t / s.w) * T;
        for (let i = 0; i < 6; i++) { g.fillStyle = css(C.wood[i % 2 ? 3 : 4]); g.fillRect(x, y + i * 4, T, 3); g.fillStyle = css(C.wood[0]); g.fillRect(x, y + i * 4 + 3, T, 1); }
      });
      g.restore();
    }
    for (const [t] of world.walls) if (s.hp[t] !== wallHp[t]) {
      const step = (v: number) => Math.floor((v / Math.max(1, s.hpMax[t])) * 5);
      hitAt.set(t, clock);
      if (step(s.hp[t]) !== step(wallHp[t])) world.walls.set(t, wallItem(s, t, !!sc.wood, sc.season === 3));
      wallHp[t] = s.hp[t];
    }
  }

  function manFrame(m: Man, q: Squad): [number, boolean, boolean] {
    const flip = Math.cos(m.f) < -0.1;
    const back = Math.sin(m.f) < -0.45;
    const t = clock * 7 + m.id * 0.7;
    if (m.down > 2) return [FR.dead, flip, false];
    if (q.state === 'rout') return [FR.flee + (Math.floor(t * 1.4) & 1), flip, back];
    if (s.phase === 'over' && (s.outcome!.win === (q.side === s.player))) return [FR.cheer + (Math.floor(clock * 4 + m.id * 0.37) & 1), flip, false];
    const since = s.tick - m.act + alpha;
    if (m.ln >= 0) return [Math.floor(t * 1.2) & 3, flip, true];
    if (isShooter(q.kind)) {
      if (since < 3) return [FR.aim + 1, flip, back];
      if (q.aim >= 0 && m.cd < 9 && m.mv < 0.3 && s.phase === 'play') return [FR.aim, flip, back];
    } else if (since < 5) return [FR.hit + (since < 2.6 ? 1 : 0), flip, back];
    if (m.mv > 0.35) return [q.kind === 'ladders' && q.order.kind === 'siege' ? FR.carry + (Math.floor(t) & 1) : Math.floor(t) & 3, flip, back];
    return [m.tg >= 0 && !isShooter(q.kind) ? FR.hit : FR.walk, flip, back];
  }

  const list: { z: number; f: () => void }[] = [];
  /** Smooth scaling: always for paper, for pixels only where they would not come out square and are big enough to show it. */
  const isFine = () => art.smooth || (art.r > 1 && z % art.r !== 0 && !(dpr > 1 && z > art.r));
  function draw(): void {
    refreshWalls();
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const fine = isFine();
    g.imageSmoothingEnabled = fine;
    g.fillStyle = U.ink;
    g.fillRect(0, 0, vw, vh);
    const sx = shake > 0.2 ? Math.sin(clock * 71) * shake : 0;
    const sy = shake > 0.2 ? Math.cos(clock * 83) * shake : 0;
    const ox = -Math.round(cam.x * z - sx);
    const oy = -Math.round(cam.y * z - sy);
    g.setTransform(z, 0, 0, z, ox, oy);
    g.drawImage(world.ground, -PAD * T, -PAD * T, world.ground.width * (world.k ?? 1), world.ground.height * (world.k ?? 1));
    g.drawImage(decals, 0, 0, mapW, mapH);
    const [vx0, vy0, vx1, vy1] = [cam.x - 40, cam.y - 60, cam.x + vw / z + 40, cam.y + vh / z + 60];
    const seen = (x: number, y: number) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    for (const w of s.works) {
      if (w.kind !== 'pits' || (w.side !== s.player && !w.seen)) continue;
      put(g, art.pits(w.seen || w.hp <= 0), (w.tile % s.w) * T + 12, Math.floor(w.tile / s.w) * T + 12);
    }
    if (s.tw?.k === 'ink') for (const b of s.tw.bridges) inkTile(g, b.t, b.until, true);
    if (s.tw?.k === 'feast') for (const f of s.tw.food) if (seen(f.x, f.y) && (f.x * 3 + f.y * 5) % 3) art.man(g, f.kind, sc.look[f.side], f.side === s.player, f.x * 7 + f.y, FR.dead, f.x, f.y, f.x % 2 > 0, false);
    if (zone) drawZone(g);
    const round = (v: number) => Math.round(v * z) / z;
    list.length = 0;
    const sq = new Map(s.squads.map((q) => [q.id, q]));
    // Rings under the selected men.
    const pos = (m: Man): [number, number, number] => {
      const p = prev.get(m.id);
      const h = liftOf(m);
      return p ? [p[0] + (m.x - p[0]) * alpha, p[1] + (m.y - p[1]) * alpha, p[2] + (h - p[2]) * alpha] : [m.x, m.y, h];
    };
    for (const it of world.items) if (seen(it.x, it.y)) list.push({ z: it.z, f: () => put(g, it, it.x, it.y) });
    for (const it of world.walls.values()) if (seen(it.x, it.y)) {
      list.push({ z: it.z, f: () => put(g, it, it.x, it.y) });
      if (it.front) list.push({ z: it.y + T + 1.4, f: () => put(g, it.front!, it.x, it.y) });
    }
    for (const it of links) if (seen(it.x, it.y)) list.push({ z: it.z, f: () => put(g, it, it.x, it.y) });
    for (const w of s.works) if (w.kind === 'stakes') {
      const x = (w.tile % s.w) * T + T / 2;
      const y = Math.floor(w.tile / s.w) * T + 18;
      list.push({ z: y, f: () => (w.until ? inkTile(g, w.tile, w.until, false) : put(g, art.stakes(), x, y)) });
    }
    for (const m of s.men) {
      const q = sq.get(m.q)!;
      const [x, y, h] = pos(m);
      if (!seen(x, y) || (art.sparse && m.id & 1 && !q.engine)) continue;
      const aimed = hover?.q === q && q.side !== s.player && selected.size > 0;
      const on = selected.has(q.id) || aimed || peek === q.id;
      const [f, flip, back] = manFrame(m, q);
      // Men on a wall are drawn after the wall they stand on, men in a gateway after the gate.
      const k = m.l || m.ln >= 0 ? y + 1.5 : y;
      list.push({ z: k, f: () => {
        const px = round(x);
        const py = round(y - h);
        g.fillStyle = aimed ? U.selFoe : on ? U.sel : U.shadow;
        const w = q.kind === 'knights' ? 9 : 4;
        if (on) { g.fillRect(px - w, py, w * 2 + 1, 1); g.fillRect(px - w + 1, py + 1, w * 2 - 1, 1); g.fillRect(px - w - 1, py - 1, 1, 1); g.fillRect(px + w + 1, py - 1, 1, 1); }
        else g.fillRect(px - 2, py, w + 4, 2);
        art.man(g, q.kind, sc.look[q.side], q.side === s.player, m.id, f, px, py, flip, back);
      } });
    }
    for (const q of s.squads) if (q.engine && q.state !== 'gone') {
      const e = q.engine;
      const since = (s.tick - e.acted + alpha) / 10;
      const a = since < 0 || s.tick < 0 ? 0 : q.kind === 'catapult' ? Math.max(0, 1 - since / 5) : q.kind === 'ballista' ? (since < 2.5 ? 1 : 0) : q.kind === 'cauldron' ? (since < 1.2 ? 1 : 0) : Math.max(0, 1 - since / 0.5);
      const p = art.engine(q.kind, a, q.side === s.player);
      const h = q.l ? wallH(s.tiles[tileAt(s, e.x, e.y)] ?? '#') : 0;
      const m = prev.get(-q.id) ?? [e.x, e.y, 0];
      const x = round(m[0] + (e.x - m[0]) * alpha);
      const y = round(m[1] + (e.y - m[1]) * alpha - h);
      const flip = Math.cos(e.f) < 0 && q.kind !== 'tower';
      list.push({ z: y + h + (h ? 2 : q.kind === 'tower' ? 4 : 6), f: () => {
        g.fillStyle = U.shadow;
        g.fillRect(x - 14, y + 4, 34, 3);
        g.save();
        g.translate(x, y + 6);
        if (flip) g.scale(-1, 1);
        put(g, p, 0, 0);
        g.restore();
        if (q.kind === 'cauldron' && a) { g.fillStyle = U.gold; const dx = Math.sign(Math.cos(e.f)) * (Math.abs(Math.cos(e.f)) > 0.5 ? 14 : 0); for (let i = 0; i < 6; i++) g.fillRect(x + dx - 6 + i * 2, y - 4 + Math.sin(e.f) * 6, 2, 22 + hash2(i, s.tick) * 6); }
        if (e.hp < e.max) bar(g, x, y - (q.kind === 'tower' ? 56 : 30), 26, e.hp / e.max, U.gold);
      } });
    }
    // The flag everyone fights for.
    const fx = (s.flag % s.w) * T + T / 2;
    const fy = Math.floor(s.flag / s.w) * T + T / 2;
    const mineFlag = (s.player === 'def') !== s.capture > s.captureTicks * 0.98;
    const fl = art.flag(mineFlag, Math.floor(clock * 6) & 3);
    list.push({ z: fy, f: () => {
      put(g, fl, fx, fy);
      if (s.capture > 0) bar(g, fx + 3, fy - 50, 30, s.capture / s.captureTicks, s.player === 'atk' ? OWN : FOE);
    } });
    if (s.capture > 0 || s.phase === 'deploy') ring(g, fx, fy, K.capture.radius * T, s.player === 'atk' ? OWN : FOE);
    list.sort((a, b) => a.z - b.z);
    for (const v of list) v.f();
    for (const [t, at0] of hitAt) {
      if (clock - at0 > 5 || !world.walls.has(t) || (isGate(s, t) && gateGone(s, t))) { hitAt.delete(t); continue; }
      bar(g, (t % s.w) * T + T / 2, Math.floor(t / s.w) * T - wallH(s.tiles[t]) - 6, 24, s.hp[t] / s.hpMax[t], U.cream);
    }
    drawShots(g);
    drawParts(g);
    for (const f of fires) if (clock - f.t < 40) for (let i = 0; i < 26; i++) {
      const a = hash2(i, 1) * 6.28;
      const r = Math.sqrt(hash2(i, 2)) * f.r * 0.8;
      const k = ((clock * 1.4 + hash2(i, 3)) % 1);
      g.fillStyle = U.fire[4 - Math.floor(k * 4.9)];
      g.globalAlpha = 1 - k * 0.6;
      const w = 5 - k * 4;
      g.fillRect(round(f.x + Math.cos(a) * r - w / 2 + Math.sin(clock * 5 + i) * k * 3), round(f.y + Math.sin(a) * r * 0.7 - k * 26), w, w);
    }
    g.globalAlpha = 1;
    if (sc.night) night(g, fx, fy);
    if (s.tw?.k === 'light') art.beam?.(g, s.tw.x, s.tw.y, K.twist.light.radius * T, clock, cam, vw / z, vh / z);
    if (art.air) { g.setTransform(1, 0, 0, 1, 0, 0); art.air(g, vw, vh, clock, dpr, cam, z); g.setTransform(z, 0, 0, z, ox, oy); g.imageSmoothingEnabled = fine; }
    drawOrders(g);
    drawPlates(g);
    goalMark(g, fx, fy, mineFlag);
    if (ptr?.mode === 'box') {
      const bx = cam.x + (ptr.sx * dpr) / z;
      const by = cam.y + (ptr.sy * dpr) / z;
      g.strokeStyle = U.cream;
      g.lineWidth = 1;
      g.strokeRect(Math.min(bx, ptr.x), Math.min(by, ptr.y), Math.abs(ptr.x - bx), Math.abs(ptr.y - by));
      g.fillStyle = 'rgba(255,243,216,.12)';
      g.fillRect(Math.min(bx, ptr.x), Math.min(by, ptr.y), Math.abs(ptr.x - bx), Math.abs(ptr.y - by));
    }
  }
  /** A stroke of the pen: grows when drawn, fades before it dries up. */
  function inkTile(g: CanvasRenderingContext2D, t: number, until: number, water: boolean): void {
    const left = until - s.tick;
    const age = K.twist.ink.lasts - left;
    g.globalAlpha = Math.max(0.25, Math.min(1, left / 50));
    const k = Math.min(1, 0.5 + (age + alpha) / 8);
    g.save();
    g.translate((t % s.w) * T + T / 2, Math.floor(t / s.w) * T + (water ? T / 2 : 19));
    g.scale(k, k);
    if (art.ink) put(g, art.ink(t, water), 0, 0);
    g.restore();
    g.globalAlpha = 1;
  }
  function bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, v: number, c: string): void {
    x = Math.round(x - w / 2);
    y = Math.round(y);
    g.fillStyle = U.ink;
    g.fillRect(x - 1, y - 1, w + 2, 5);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(x, y, w, 3);
    g.fillStyle = c;
    g.fillRect(x, y, Math.max(0, Math.min(1, v)) * w, 3);
  }
  function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string): void {
    g.strokeStyle = c;
    g.lineWidth = 1.5;
    g.setLineDash([5, 4]);
    g.lineDashOffset = -clock * 8;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.92, 0, 0, 7);
    g.stroke();
    g.setLineDash([]);
  }
  let zoneCv: HTMLCanvasElement | null = null;
  let zoneOf: boolean[] | null = null;
  /** Everything outside the place where squads may stand is darker, with a soft edge. */
  function drawZone(g: CanvasRenderingContext2D): void {
    const P = PAD;
    if (art.outside) {
      if (zoneOf !== zone || !zoneCv) {
        zoneOf = zone;
        zoneCv = mkCanvas((s.w + 2 * P) * T, (s.h + 2 * P) * T);
        const c = zoneCv.getContext('2d')!;
        c.fillStyle = c.createPattern(art.outside, 'repeat')!;
        c.fillRect(0, 0, zoneCv.width, zoneCv.height);
        zone!.forEach((ok, t) => { if (ok) c.clearRect(((t % s.w) + P) * T, (Math.floor(t / s.w) + P) * T, T, T); });
      }
      g.globalAlpha = 0.5;
      g.drawImage(zoneCv, -P * T, -P * T);
      g.globalAlpha = 1;
      return;
    }
    if (zoneOf !== zone || !zoneCv) {
      zoneOf = zone;
      zoneCv = mkCanvas(s.w + 2 * P, s.h + 2 * P);
      const c = zoneCv.getContext('2d')!;
      c.fillStyle = U.outside;
      c.fillRect(0, 0, zoneCv.width, zoneCv.height);
      zone!.forEach((ok, t) => { if (ok) c.clearRect((t % s.w) + P, Math.floor(t / s.w) + P, 1, 1); });
    }
    g.imageSmoothingEnabled = true;
    g.drawImage(zoneCv, -P * T, -P * T, zoneCv.width * T, zoneCv.height * T);
    g.imageSmoothingEnabled = isFine();
  }
  function drawShots(g: CanvasRenderingContext2D): void {
    for (const a of s.shots) {
      const k = Math.min(1, (s.tick - a.t0 + alpha) / Math.max(1, a.t1 - a.t0));
      const d = Math.hypot(a.x1 - a.x0, a.y1 - a.y0);
      const arc = a.kind === 'rock' ? 70 : a.kind === 'arrow' ? d * 0.16 : a.kind === 'bolt' ? d * 0.06 : 2;
      const h0 = (a.l0 ? UP : 0) + (a.kind === 'rock' ? 22 : 9);
      const h1 = a.l1 ? UP : 4;
      const at0 = (u: number): [number, number] => [a.x0 + (a.x1 - a.x0) * u, a.y0 + (a.y1 - a.y0) * u - (h0 + (h1 - h0) * u) - Math.sin(u * Math.PI) * arc];
      const [x, y] = at0(k);
      if (a.kind === 'rock' || a.kind === 'iron') {
        g.fillStyle = 'rgba(42,28,64,.35)';
        const gx = a.x0 + (a.x1 - a.x0) * k;
        const gy = a.y0 + (a.y1 - a.y0) * k;
        g.fillRect(gx - 3, gy - 1, 7, 3);
        g.fillStyle = U.ink;
        g.fillRect(x - 4, y - 3, 8, 7);
        g.fillStyle = art.id !== 'classic' ? U.stone[1] : a.kind === 'rock' ? '#9d94a0' : '#4a5270';
        g.fillRect(x - 3, y - 2, 6, 5);
        g.fillStyle = art.id !== 'classic' ? U.cream : a.kind === 'rock' ? '#e0d6d6' : '#a3b0c8';
        g.fillRect(x - 2, y - 2, 2, 2);
        continue;
      }
      const [bx, by] = at0(Math.max(0, k - (a.kind === 'ball' ? 0.3 : (a.kind === 'spear' ? 14 : 7) / Math.max(20, d))));
      g.strokeStyle = a.kind === 'ball' ? 'rgba(255,240,200,.7)' : U.ink;
      g.lineWidth = a.kind === 'spear' ? 3 : 2;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(x, y);
      g.stroke();
      if (a.kind !== 'ball') {
        g.strokeStyle = a.side === s.player ? '#e2f0ff' : '#ffd9b8';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(x, y);
        g.stroke();
      }
    }
  }
  function drawParts(g: CanvasRenderingContext2D): void {
    for (const p of parts) {
      const k = p.t / p.life;
      g.globalAlpha = p.dust ? (1 - k) * 0.75 : 1;
      g.fillStyle = p.c;
      const w = p.dust ? p.s * (1 + k) : p.s;
      g.fillRect(Math.round((p.x - w / 2) * z) / z, Math.round((p.y - p.z - w / 2) * z) / z, w, w);
    }
    g.globalAlpha = 1;
  }
  let dark: HTMLCanvasElement | null = null;
  function night(g: CanvasRenderingContext2D, fx: number, fy: number): void {
    const day = sc.clock ? Math.max(0, (s.tick / s.timeLimit - 0.7) / 0.3) : 0;
    const w = Math.ceil(vw / z / 2) + 2;
    const h = Math.ceil(vh / z / 2) + 2;
    if (!dark || dark.width !== w || dark.height !== h) dark = mkCanvas(w, h);
    const d = dark.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, w, h);
    d.fillStyle = `rgba(24,22,70,${0.56 * (1 - day)})`;
    d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = 'destination-out';
    const lamp = (x: number, y: number, r: number) => {
      const [a, b] = [(x - cam.x) / 2, (y - cam.y) / 2];
      if (a < -r || b < -r || a > w + r || b > h + r) return;
      const q = d.createRadialGradient(a, b, 0, a, b, r);
      q.addColorStop(0, 'rgba(0,0,0,.95)');
      q.addColorStop(0.5, 'rgba(0,0,0,.45)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = q;
      d.fillRect(a - r, b - r, r * 2, r * 2);
    };
    lamp(fx, fy, 44);
    for (const t of world.walls.keys()) if (s.tiles[t] !== '#') lamp((t % s.w) * T + 12, Math.floor(t / s.w) * T, 26 + Math.sin(clock * 9 + t) * 1.2);
    for (const q of s.squads) if (q.state !== 'gone') lamp(q.x, q.y - 8, 24);
    g.drawImage(dark, cam.x, cam.y, w * 2, h * 2);
  }

  /** Arrows of the plan: own selected squads during the fight, all squads while preparing. */
  function drawOrders(g: CanvasRenderingContext2D): void {
    const lift = (o: Order) => (o.l || (o.tile != null && !isGate(s, o.tile)) ? UP : 0);
    const arrow = (x0: number, y0: number, x1: number, y1: number, c: string, strong: boolean) => {
      const d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 14) return;
      if (art.metro) { // one solid line that bends, with a stop at each end and in the middle
        const [mx, my] = [(x0 + x1) / 2 - (y1 - y0) * 0.16, (y0 + y1) / 2 + (x1 - x0) * 0.16];
        g.globalAlpha = strong ? 1 : 0.55;
        g.lineCap = 'round';
        for (const [col, w] of [[U.cream, 6], [art.metro, 4]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); }
        g.lineCap = 'butt';
        const n = Math.max(2, Math.round(d / 60));
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const v = 1 - u;
          g.fillStyle = art.metro;
          g.beginPath();
          g.arc(v * v * x0 + 2 * u * v * mx + u * u * x1, v * v * y0 + 2 * u * v * my + u * u * y1, i === n ? 6 : 3.4, 0, 7);
          g.fill();
          g.fillStyle = U.cream;
          g.beginPath();
          g.arc(v * v * x0 + 2 * u * v * mx + u * u * x1, v * v * y0 + 2 * u * v * my + u * u * y1, i === n ? 3.4 : 1.9, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
        return;
      }
      const a = Math.atan2(y1 - y0, x1 - x0);
      for (const [col, w] of [[U.ink, 5], [c, 2.6]] as const) {
        g.strokeStyle = col;
        g.fillStyle = col;
        g.globalAlpha = strong ? 1 : 0.65;
        g.lineWidth = w;
        g.setLineDash(strong ? [7, 4] : [3, 5]);
        g.lineDashOffset = -clock * 14;
        g.beginPath();
        g.moveTo(x0 + Math.cos(a) * 8, y0 + Math.sin(a) * 8);
        g.lineTo(x1 - Math.cos(a) * 7, y1 - Math.sin(a) * 7);
        g.stroke();
        g.setLineDash([]);
        const r = w > 4 ? 10.5 : 8;
        g.beginPath();
        g.moveTo(x1 + Math.cos(a) * 2, y1 + Math.sin(a) * 2);
        g.lineTo(x1 - Math.cos(a - 0.5) * r, y1 - Math.sin(a - 0.5) * r);
        g.lineTo(x1 - Math.cos(a + 0.5) * r, y1 - Math.sin(a + 0.5) * r);
        g.fill();
      }
      g.globalAlpha = 1;
    };
    const goal = (o: Order): [number, number] => {
      const f = o.kind === 'attack' ? s.squads.find((q) => q.id === o.foe) : null;
      return f ? [f.x, f.y - (f.l ? UP : 0) - 6] : [o.x, o.y - lift(o)];
    };
    for (const q of own()) {
      const on = selected.has(q.id);
      if (q.state !== 'ok' || (s.phase !== 'deploy' && !on)) continue;
      let [x, y] = [q.x, q.y - (q.l ? UP : 0) - 6];
      const steps = s.phase === 'deploy' ? q.queue : [q.order, ...q.queue];
      for (const o of steps) {
        if (o.kind === 'hold') continue;
        if (o === q.order && q.arrived && o.kind === 'move') continue;
        const [gx, gy] = goal(o);
        arrow(x, y, gx, gy, o.kind === 'move' ? OWN : U.gold, on);
        [x, y] = [gx, gy];
      }
      if (on && s.phase === 'play' && isShooter(q.kind) && picked().length === 1) ring(g, q.x, q.y - (q.l ? UP : 0), rangeOf(s, q), U.range);
      if (on && s.phase === 'deploy' && (isShooter(q.kind) || isGun(q.kind)) && picked().length === 1) ring(g, q.x, q.y - (q.l ? UP : 0), rangeOf(s, q), U.range);
    }
    if (ptr?.mode === 'send' && hover) for (const q of picked()) arrow(q.x, q.y - 6, ptr.x, ptr.y, OWN, true);
    if (ptr?.mode === 'line') {
      const n = picked();
      const width = n.reduce((a, q) => a + Math.max(3, defaultWidth(q.n)), 0);
      g.strokeStyle = OWN;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(ptr.hit.x, ptr.hit.y);
      g.lineTo(ptr.x, ptr.y);
      g.stroke();
      const d = Math.hypot(ptr.x - ptr.hit.x, ptr.y - ptr.hit.y);
      for (let i = 0; i <= Math.min(width * 2, d / 8); i++) { g.fillStyle = U.cream; g.fillRect(ptr.hit.x + ((ptr.x - ptr.hit.x) * i * 8) / Math.max(1, d) - 1, ptr.hit.y + ((ptr.y - ptr.hit.y) * i * 8) / Math.max(1, d) - 1, 2, 2); }
    }
    if (mark && clock - mark.t < 0.6) {
      const k = (clock - mark.t) / 0.6;
      g.strokeStyle = mark.c;
      g.lineWidth = 2;
      g.globalAlpha = 1 - k;
      g.beginPath();
      g.ellipse(mark.x, mark.y, 6 + k * 14, 4 + k * 9, 0, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }
    // Under the mouse: what a click would do.
    if (pen && hover && !touch && s.tw?.k === 'light') ring(g, hover.x, hover.y, K.twist.light.radius * T, U.gold);
    if (s.tw?.k === 'light' && Math.hypot(s.tw.tx - s.tw.x, s.tw.ty - s.tw.y) > 20) ring(g, s.tw.tx, s.tw.ty, K.twist.light.radius * T, U.range);
    if (hover && !touch && !building && !pen && s.phase !== 'over' && picked().length && (!ptr || ptr.mode === 'send') && !(hover.q && hover.q.side === s.player && !ptr)) {
      const goal = atGoal(hover).tile === s.flag;
      const put = s.phase === 'deploy' && !ptr && !hover.q && picked().length === 1 && zone?.[hover.tile];
      const v = goal ? 'flag' : put ? 'place' : verb(picked()[0], hover);
      if (v === 'up' || v === 'ladder' || v === 'tower' || v === 'bombard' || v === 'ramWall') {
        const t = hover.tile;
        g.strokeStyle = U.gold;
        g.lineWidth = 1.5;
        if (isUp(s, t)) g.strokeRect((t % s.w) * T + 1, Math.floor(t / s.w) * T - wallH(s.tiles[t]) + 1, T - 2, T - 2);
      }
      text(g, TT.verbs[v], hover.x + 14 * (dpr / z), hover.y - (hover.l ? UP : 0) + 20 * (dpr / z), v === 'no' ? U.no : v === 'attack' || v === 'shoot' ? U.foeBar : U.cream, 13, 'left');
    }
    if (s.phase === 'deploy' && s.player === 'atk') for (const k of s.links) if (k.kind === 'secret') text(g, TT.secret, ((k.g % s.w) + 0.5) * T, (Math.floor(k.g / s.w) + 0.5) * T, U.gold, 14, 'center');
    for (const p of pings) {
      const k = clock - p.t;
      if (k < 0 || k > 3.2) continue;
      const m = 34 * (dpr / z);
      const x = Math.max(cam.x + m, Math.min(cam.x + vw / z - m, p.x));
      const y = Math.max(cam.y + m * 2.2, Math.min(cam.y + vh / z - m * 2.8, p.y - 8));
      for (const [c, w] of [[U.ink, 5], [p.bad ? U.bad : U.gold, 2.5]] as const) for (const r of [k % 0.8, (k + 0.4) % 0.8]) {
        g.strokeStyle = c;
        g.lineWidth = w * (dpr / z);
        g.globalAlpha = Math.min(1, 3.2 - k) * (1 - r);
        g.beginPath();
        g.ellipse(x, y, m * (0.3 + r * 1.1), m * (0.24 + r * 0.9), 0, 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    for (const l of labels) text(g, l.text, l.x, l.y - l.t * 14, l.c, 20, 'center');
  }
  /** Text in screen size, whatever the zoom. */
  function text(g: CanvasRenderingContext2D, t: string, x: number, y: number, c: string, px: number, al: CanvasTextAlign): void {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `700 ${px * dpr}px "Source Sans 3 Variable", system-ui, sans-serif`;
    g.textAlign = al;
    g.lineWidth = 3.5 * dpr;
    g.lineJoin = 'round';
    g.strokeStyle = U.ink;
    const [a, b] = [(x - cam.x) * z, (y - cam.y) * z];
    g.strokeText(t, a, b);
    g.fillStyle = c;
    g.fillText(t, a, b);
    g.restore();
  }

  /** A small flag over every squad: kind, side, strength and courage. */
  function drawPlates(g: CanvasRenderingContext2D): void {
    plate.clear();
    const k = Math.max(1, Math.round((z / dpr) * 0.75)) >= 2 ? 1 : 1;
    const u = Math.max(1, Math.round(1.6 * dpr)) * k; // device pixels per icon pixel
    const boxes: [number, number][] = [[Math.round(((s.flag % s.w) * T + T / 2 - cam.x) * z) + 9 * u, Math.round((Math.floor(s.flag / s.w) * T + T / 2 - cam.y) * z) - 33 * u]];
    const all = s.squads.filter((q) => q.state !== 'gone' && !(s.asleep && q.side !== s.player && !q.l && !s.alarm && false)).sort((a, b) => a.y - b.y);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const q of all) {
      const p = prev.get(-1000 - q.id) ?? [q.x, q.y, 0];
      const qx = p[0] + (q.x - p[0]) * alpha;
      const qy = p[1] + (q.y - p[1]) * alpha;
      const eh = q.engine ? (q.kind === 'tower' ? 62 : 34) : q.kind === 'knights' ? 34 : 28;
      let x = Math.round((qx - cam.x) * z);
      let y = Math.round((qy - (q.l ? UP : 0) - eh - cam.y) * z);
      const w = 13 * u;
      const h = 16 * u;
      if (x < -w || y < -h || x > vw + w || y > vh + h) continue;
      // A crowded banner moves one step aside, so it always stays by its men.
      const hit = (a: number, b: number) => boxes.reduce((n, v) => n + Math.max(0, w + u - Math.abs(v[0] - a)) * Math.max(0, h + u - Math.abs(v[1] - b)), 0);
      let least = Infinity;
      const [hx, hy] = [x, y];
      for (const [a, b] of [[0, 0], [-0.6, 0], [0.6, 0], [-1.1, 0], [1.1, 0], [0, -1.1], [-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1], [-2.2, 0], [2.2, 0]]) {
        const c = hit(hx + a * w, hy + b * h);
        if (c < least) { least = c; x = Math.round(hx + a * w); y = Math.round(hy + b * h); }
        if (!c) break;
      }
      boxes.push([x, y]);
      const mine = q.side === s.player;
      // In the thick of it only strength and courage, so the men can be seen.
      if (q.fighting > q.n * 0.25 && !selected.has(q.id) && peek !== q.id) {
        const a = x - Math.round(w / 2);
        plate.set(q.id, [cam.x + x / z, cam.y + y / z]);
        g.fillStyle = U.ink;
        g.fillRect(a - u, y - 3 * u, w + 2 * u, 6 * u);
        g.fillStyle = mine ? U.ownPlate : U.foePlate;
        g.fillRect(a, y - 2 * u, w, 4 * u);
        g.fillStyle = mine ? U.ownBar : U.foeBar;
        g.fillRect(a, y - 2 * u, Math.round(w * Math.min(1, q.n / q.men0)), 2 * u);
        g.fillStyle = U.gold;
        g.fillRect(a, y + u, Math.round(w * Math.max(0, Math.min(1, (q.morale - K.morale.breakAt) / (q.moraleMax - K.morale.breakAt)))), u);
        continue;
      }
      const x0 = x - Math.round(w / 2);
      const y0 = y - Math.round(h / 2);
      const on = selected.has(q.id);
      plate.set(q.id, [cam.x + x / z, cam.y + y / z]);
      g.globalAlpha = q.state === 'rout' ? 0.6 : 1;
      g.fillStyle = on ? U.cream : U.ink;
      g.fillRect(x0 - u, y0 - u, w + 2 * u, h + 2 * u);
      g.fillStyle = q.state === 'rout' ? '#e9e2dc' : mine ? (on ? U.ownPlateOn : U.ownPlate) : U.foePlate;
      g.fillRect(x0, y0, w, h);
      g.drawImage(icon(q.kind, q.state === 'rout' ? '#6d6480' : U.cream), x0 + 2 * u, y0 + u, 9 * u, 9 * u);
      g.fillStyle = U.ink;
      g.fillRect(x0 + u, y0 + 11 * u, 11 * u, 2 * u);
      g.fillRect(x0 + u, y0 + 13.5 * u, 11 * u, 1.5 * u);
      g.fillStyle = mine ? U.ownBar : U.foeBar;
      g.fillRect(x0 + u, y0 + 11 * u, Math.round(11 * u * Math.min(1, q.n / q.men0)), 2 * u);
      g.fillStyle = U.gold;
      g.fillRect(x0 + u, y0 + 13.5 * u, Math.round(11 * u * Math.max(0, Math.min(1, (q.morale - K.morale.breakAt) / (q.moraleMax - K.morale.breakAt)))), 1.5 * u);
      if (q.fighting > q.n * 0.15 && Math.floor(clock * 3) & 1) { g.fillStyle = U.gold; g.fillRect(x0 + w - u, y0 - 2 * u, 3 * u, 3 * u); }
      if (q.aura) { g.fillStyle = U.gold; g.fillRect(x0 + 5 * u, y0 - 3 * u, 3 * u, 2 * u); }
    }
    g.restore();
    g.globalAlpha = 1;
  }

  /** The flag is what the battle is about, so it shows over every crowd. */
  function goalMark(g: CanvasRenderingContext2D, x: number, y: number, mine: boolean): void {
    if (art.id !== 'classic') return put(g, art.flag(mine, Math.floor(clock * 6) & 3), x, y);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const u = Math.max(1, Math.round(1.6 * dpr));
    const px = Math.round((x - cam.x) * z);
    const py = Math.round((y - cam.y) * z);
    g.fillStyle = U.ink;
    g.fillRect(px - u, py - 40 * u, 3 * u, 34 * u);
    g.fillRect(px - u, py - 41 * u, 21 * u, 15 * u);
    g.fillStyle = U.gold;
    g.fillRect(px, py - 40 * u, u, 33 * u);
    const wave = Math.floor(clock * 4) & 1;
    for (let i = 0; i < 18; i++) {
      const d = (i >> 2) % 2 === wave ? 0 : 1;
      g.fillStyle = i % 6 < 3 ? (mine ? U.own : U.foe) : mine ? U.ownPlateOn : U.foePlate;
      g.fillRect(px + (i + 1) * u, py - (40 - d) * u, u, 12 * u);
    }
    g.restore();
  }

  let miniBase: HTMLCanvasElement | null = null;
  function drawMini(): void {
    miniBase = mkCanvas(s.w * 3, s.h * 3);
    const g = miniBase.getContext('2d')!;
    g.imageSmoothingEnabled = true;
    const gk = 1 / (world.k ?? 1);
    g.drawImage(world.ground, PAD * T * gk, PAD * T * gk, mapW * gk, mapH * gk, 0, 0, s.w * 3, s.h * 3);
    mini.width = miniBase.width;
    mini.height = miniBase.height;
  }
  function miniTick(): void {
    const all = vw / z >= mapW * 0.96 && (vh - (TOP + bottom()) * dpr) / z >= mapH * 0.9;
    mini.hidden = all;
    if (all || !miniBase) return;
    const g = mini.getContext('2d')!;
    g.drawImage(miniBase, 0, 0);
    s.tiles.forEach((c, t) => { if (isUp(s, t)) { g.fillStyle = c === 'G' ? (gateGone(s, t) || gateOpen(s, t) ? '#7d5148' : '#cd9660') : '#fbf1de'; g.fillRect((t % s.w) * 3, Math.floor(t / s.w) * 3, 3, 3); } });
    for (const q of s.squads) if (q.state !== 'gone') { g.fillStyle = U.ink; g.fillRect((q.x / T) * 3 - 2.5, (q.y / T) * 3 - 2.5, 5, 5); g.fillStyle = q.side === s.player ? U.own : U.foe; g.fillRect((q.x / T) * 3 - 1.5, (q.y / T) * 3 - 1.5, 3, 3); }
    g.strokeStyle = U.cream;
    g.strokeRect((cam.x / T) * 3, (cam.y / T) * 3, (vw / z / T) * 3, (vh / z / T) * 3);
  }

  // ---------- the end ----------
  function ending(): void {
    const o = s.outcome!;
    const E = TT.end;
    const foe = s.player === 'atk' ? 'def' : 'atk';
    const why = o.win ? (o.why === 'broken' ? E.why[`win-broken-${s.player}`] : E.why[`win-${o.why}`]) : E.why[`lose-${o.why}`];
    const share = Math.round((s.captureBest / s.captureTicks) * 100);
    const near = share >= 25 && o.why !== 'flag' ? (s.player === 'atk' ? (o.win ? '' : E.close(share)) : E.closeFoe(share)) : '';
    // The few moments that decided it.
    const first = new Map<string, [number, string, string]>();
    for (const l of s.log) { const k = /Rout|Dead|Engine/.test(l[1]) ? l[1] + l[2] : l[1]; if (!first.has(k)) first.set(k, l); }
    const weight: Record<string, number> = { gate: 5, breach: 5, unbar: 5, flag: 4, onWall: 4, tower: 4, ladder: 3, alarm: 3, ownRout: 2, foeRout: 2, ownEngine: 2, foeEngine: 2, ownDead: 1, foeDead: 1 };
    const turn = [...first.values()].filter((l) => E.log[l[1]]).sort((a, b) => (weight[b[1]] ?? 0) - (weight[a[1]] ?? 0) || a[0] - b[0]).slice(0, 5).sort((a, b) => a[0] - b[0]);
    const best = s.squads.filter((q) => q.side === s.player).sort((a, b) => b.kills - a.kills)[0];
    const total = (side: string) => s.squads.filter((q) => q.side === side).reduce((a, q) => a + q.men0, 0);
    let tip = '';
    if (!o.win && o.why !== 'yield') tip = sc.field ? (s.player === 'atk' ? E.tip.bait : E.tip.line) : s.player === 'def' ? E.tip.reserve : s.log.some((l) => ['gate', 'breach', 'onWall', 'unbar'].includes(l[1])) ? E.tip.drip : E.tip.noWay;
    if (!o.win && march) losses++;
    const medal = medalOf(s.lost[s.player], total(s.player));
    const fresh = o.win && !march && !auto && saveBest(id, medal);
    const m = el('modal');
    m.innerHTML = `<div class="tac-card end ${o.win ? 'win' : 'lose'}"><h1>${o.win ? E.won : E.lost}</h1><p>${why} ${near}</p>
      ${o.win ? `<p class="medal ${medal}"><i></i><b>${TT.medal[medal]}</b> ${fresh ? TT.medalBest : ''} ${TT.medalNext[medal]}</p>` : ''}
      ${turn.length ? `<ol>${turn.map((l) => { const t = E.log[l[1]]; const q = story && s.squads.find((v) => v.name === l[2] && (v.side === s.player) === l[1].startsWith('own')); const n = q ? kindName(q.kind, q.side === s.player) : BT.battles[id].units[l[2]] ?? (TT.kind[l[2] as TacKind] ? kindName(l[2] as TacKind, l[1].startsWith('own')) : ''); return `<li><b>${Math.floor(l[0] / 600)}:${String(Math.floor(l[0] / 10) % 60).padStart(2, '0')}</b> ${typeof t === 'string' ? t : t(n)}</li>`; }).join('')}</ol>` : ''}
      <dl><dt>${E.lossOwn}</dt><dd>${s.lost[s.player]} / ${total(s.player)}</dd><dt>${E.lossFoe}</dt><dd>${s.lost[foe]} / ${total(foe)}</dd>${best && best.kills ? `<dt>${E.best}</dt><dd>${E.bestOf(nameOf(best), best.kills)}</dd>` : ''}</dl>
      ${tip ? `<p class="tip">${tip}</p>` : ''}
      <details><summary>${E.history}</summary><p>${B.history}</p></details>
      ${march && !o.win ? `<p>${march.lost}</p><p class="tip">${TT.campaign.help(helpGold())}</p>` : ''}
      <div class="tac-bts">${march && o.win ? `<button class="tac-go" data-a="march">${march.next}</button>` : `<button class="tac-go" data-a="again">${march?.retry ?? E.again}</button>`}<a class="tac-b" href="?">${E.menu}</a></div></div>`;
    m.classList.add('on');
  }

  // ---------- loop ----------
  let lastT = performance.now();
  let uiT = 0;
  function frame(now: number): void {
    if (!root.contains(cv)) { ac.abort(); snd.close(); if (!root.querySelector('.tac')) document.body.classList.remove('tac-page'); return; }
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    const run = s.phase === 'play' && !paused && !el('modal').classList.contains('on');
    if (!paused || s.phase !== 'play') clock += dt;
    if (keys.size) {
      const v = (520 * dt * dpr) / z;
      if (keys.has('arrowleft') || keys.has('a')) cam.x -= v;
      if (keys.has('arrowright') || keys.has('d')) cam.x += v;
      if (keys.has('arrowup') || keys.has('w')) cam.y -= v;
      if (keys.has('arrowdown') || keys.has('s')) cam.y += v;
      clampCam();
    }
    if (run) {
      acc += dt * 1000 * (rush ? 3 : speed) * (pen && s.tw?.k === 'ink' ? 0.4 : 1);
      let n = 0;
      while (acc >= TICK_MS && n++ < 4 && s.phase === 'play') {
        acc -= TICK_MS;
        prev.clear();
        for (const m of s.men) prev.set(m.id, [m.x, m.y, liftOf(m)]);
        for (const q of s.squads) { if (q.engine) prev.set(-q.id, [q.engine.x, q.engine.y, 0]); prev.set(-1000 - q.id, [q.x, q.y, 0]); }
        tickTactics(s, auto ? ['atk', 'def'] : undefined);
        events();
      }
      if (n >= 4) acc = 0;
      alpha = Math.min(1, acc / TICK_MS);
    } else if (s.phase !== 'play') alpha = 1;
    if (run || s.phase === 'over') {
      for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); p.vz -= p.g * dt; if (p.dust) { p.vx *= 0.95; p.vy *= 0.95; p.vz *= 0.95; } }
      parts = parts.filter((p) => p.t < p.life);
      for (const l of labels) l.t += dt;
      labels = labels.filter((l) => l.t < 1.6);
    }
    shake = Math.max(0, shake - dt * 14);
    if (sayT > 0) { sayT -= dt; if (sayT <= 0) { const q = queue.shift(); if (q) tell(q[0], q[1], q[2]); else el('say').classList.remove('on'); } else if (sayT < 1.4 && queue.length) { const q = queue.shift()!; tell(q[0], q[1], q[2]); } }
    draw();
    if ((uiT += dt) > 0.2) {
      uiT = 0;
      if (run) watch();
      if (coachT && (coachT -= 0.2) <= 0) coachTo('');
      if (s.phase !== 'deploy') ui();
      miniTick();
      const fighting = s.squads.reduce((a, q) => a + q.fighting, 0);
      snd.crowd(run ? Math.min(1, fighting / 120) : 0);
    }
    if (endAt && clock > endAt) { endAt = 0; ending(); }
    requestAnimationFrame(frame);
  }
  begin();
  intro();
  (window as unknown as { tactics: unknown }).tactics = { get state() { return s; }, get view() { return { cam, z, dpr }; }, started: () => started, auto: (v: boolean) => { auto = v; }, atFlag: () => atFlag(s) };
  requestAnimationFrame(frame);
}
