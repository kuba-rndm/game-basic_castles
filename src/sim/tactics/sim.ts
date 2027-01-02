// Tactics mode: battle simulation with single soldiers. Pure state, 10 ticks per second, no rendering.
import { TACTICS as K } from '../../config/balance';
import { createRng, nextFloat } from '../rng';
import { runAi } from './ai';
import {
  canBe, canStand, clearWalk, computeDepth, cx, cy, fieldTo, gateGone, gateOpen, groundSpeed, isGate, isUp, linkFor, linksAt, near4, nearestTile, outerFoot,
  placeStairs, sees, stakesAt, T, throwOpen, tileAt,
} from './map';
import { addFood, aimLight, drawInk, litBonus, newTwist, twistTick } from './twist';
import type { Carry, Engine, Level, Man, Order, Side, Squad, TacCommand, TacKind, TacScenario, TacSquadSpec, TacState } from './types';

const SHOOTERS = new Set<TacKind>(['archers', 'crossbows', 'gunners']);
const HEAVY = new Set<TacKind>(['ram', 'catapult', 'cannon', 'tower']);
export const isShooter = (k: TacKind): boolean => SHOOTERS.has(k);
/** Engines that roll on the ground; the ballista and the cauldron are carried by their crew. */
export const isHeavy = (k: TacKind): boolean => HEAVY.has(k);
export const isGun = (k: TacKind): boolean => k === 'catapult' || k === 'cannon';
export const hasEngine = (k: TacKind): boolean => HEAVY.has(k) || k === 'ballista' || k === 'cauldron';
const foeOf = (side: Side): Side => (side === 'atk' ? 'def' : 'atk');
const rnd = (s: TacState): number => nextFloat(s.rng);

// ---------- setting up ----------

const scenarios = new Map<string, TacScenario>();

export function createTactics(sc: TacScenario, seed: number, carry?: Carry): TacState {
  scenarios.set(sc.id, sc);
  const w = sc.map[0].length;
  const h = sc.map.length;
  const tiles = sc.map.flatMap((r) => [...r]);
  const s: TacState = {
    id: sc.id, seed, rng: createRng(seed), tick: 0, phase: 'deploy', player: sc.player, w, h, tiles,
    hp: tiles.map((c) => pieceHp(c, !!sc.wood)), hpMax: tiles.map((c) => pieceHp(c, !!sc.wood)),
    depth: [], open: {}, opening: {}, links: [], works: [], flag: Math.max(0, tiles.indexOf('F')),
    squads: [], men: [], nextMan: 1, shots: [], gold: sc.supply.gold, capture: 0, captureBest: 0, captureTicks: sc.field ? K.capture.field : K.capture.castle, timeLimit: sc.timeLimit, eventsDone: 0,
    asleep: !!sc.asleep, alarm: 0, version: 1, outcome: null, beaten: null, log: [], ev: [], lost: { atk: 0, def: 0 },
  };
  const starts = sc.squads.filter((q) => q.side === 'atk' && !q.inside).map((q) => q.y * w + q.x);
  s.depth = computeDepth(s, starts);
  s.links = placeStairs(s);
  tiles.forEach((c, t) => {
    if (c === 'L') s.links.push({ kind: 'secret', g: outerFoot(s, t), w: t, hp: 1, ready: 0, last: -99, on: true });
  });
  for (const q of sc.squads) addSquad(s, q);
  s.version++;
  pullBack(s);
  if (carry) bring(s, carry);
  if (sc.twist) s.tw = newTwist(s, sc.twist);
  return s;
}

/** The army of the last battle stands in the camp as if it was just bought, only it cannot be sent back. */
function bring(s: TacState, carry: Carry): void {
  s.gold = carry.gold;
  for (const c of carry.army) {
    const t = campSpot(s, c.kind);
    if (t < 0) continue;
    const q = addSquad(s, { side: s.player, kind: c.kind, name: c.kind, x: t % s.w, y: Math.floor(t / s.w), men: c.men });
    q.xp = c.xp;
    q.vet = K.campaign.vetXp.filter((x) => c.xp >= x).length;
    q.moraleMax *= bonus(q);
    q.morale = q.moraleMax;
  }
}
const bonus = (q: Squad): number => 1 + q.vet * K.campaign.vetBonus;

/** Own squads that would start under fire begin at the nearest place where they may be deployed. */
function pullBack(s: TacState): void {
  const zone = deployTiles(s);
  for (const q of s.squads) {
    if (q.side !== s.player || q.inside || zone[tileAt(s, q.x, q.y)]) continue;
    const free = (t: number): boolean => zone[t] && canStand(s, t, q.side, isHeavy(q.kind)) && !isGate(s, t)
      && s.squads.every((v) => v === q || v.side !== q.side || Math.hypot(v.x - cx(s, t), v.y - cy(s, t)) > 3 * T);
    const t = nearestTile(s, q.x, q.y, free, 12 * T);
    if (t < 0) continue;
    const at = { x: cx(s, t), y: cy(s, t), l: 0 as Level };
    q.order = { kind: 'hold', ...at, face: faceAway(s, q.side, at.x, at.y) };
    q.post = at;
    layOut(s, q, true);
  }
}

const pieceHp = (c: string, wood: boolean): number =>
  c === '#' || c === 'L' ? (wood ? K.hp.woodWall : K.hp.wall) : c === 'O' ? (wood ? K.hp.woodTower : K.hp.tower) : c === 'G' ? K.hp.gate : 0;

export function addSquad(s: TacState, spec: TacSquadSpec, bought = false): Squad {
  const u = K.units[spec.kind];
  const n = hasEngine(spec.kind) ? u.men : (spec.men ?? u.men);
  const t = spec.y * s.w + spec.x;
  const wantUp = isUp(s, t) && !(spec.side === 'atk');
  const l: Level = wantUp ? 1 : 0;
  const spot = nearestTile(s, cx(s, t), cy(s, t), (v) => canBe(s, v, l, spec.side, isHeavy(spec.kind)) && (l === 1 || !isGate(s, v)));
  const x = cx(s, spot);
  const y = cy(s, spot);
  const id = s.squads.reduce((m, q) => Math.max(m, q.id), 0) + 1;
  const face = faceAway(s, spec.side, x, y);
  const q: Squad = {
    id, side: spec.side, kind: spec.kind, name: spec.name, men0: n, n, x, y, l, order: { kind: 'hold', x, y, l, face }, queue: [], since: -99, arrived: true,
    morale: spec.morale ?? u.morale, moraleMax: spec.morale ?? u.morale, state: 'ok', calm: 0, rallies: 0, aura: !!spec.aura, range: (u.shot?.range ?? 0) + (spec.range ?? 0) * T * 0.8,
    aim: -1, kills: 0, fighting: 0, post: { x, y, l }, job: '', waits: false, bought, xp: 0, vet: 0, inside: !!spec.inside,
  };
  if (hasEngine(spec.kind)) {
    const e = K.engines[spec.kind as keyof typeof K.engines];
    q.engine = { x, y, hp: e.hp, max: e.hp, load: 20, uses: 'uses' in e ? e.uses : 0, acted: -99, f: face };
  }
  s.squads.push(q);
  for (let i = 0; i < n; i++) {
    s.men.push({ id: s.nextMan++, q: id, x, y, l, hp: u.hp * (0.9 + rnd(s) * 0.2), cd: Math.floor(rnd(s) * 12), f: face, sx: x, sy: y, sl: l, wx: x, wy: y, wt: 0, tg: -1, ln: -1, lt: 0, ld: 0, run: 0, act: -99, down: 0, mv: 0 });
  }
  layOut(s, q, true);
  return q;
}

/** Squads face the other side: defenders look out, attackers look at the flag. */
function faceAway(s: TacState, side: Side, x: number, y: number): number {
  const fx = cx(s, s.flag);
  const fy = cy(s, s.flag);
  if (side === 'atk') return Math.atan2(fy - y, fx - x);
  let ax = 0;
  let ay = 0;
  let n = 0;
  for (const q of s.squads) if (q.side === 'atk') { ax += q.x; ay += q.y; n++; }
  if (n && s.depth[s.flag] === 0) return Math.atan2(ay / n - y, ax / n - x);
  return Math.hypot(x - fx, y - fy) < 40 ? -Math.PI / 2 : Math.atan2(y - fy, x - fx);
}

// ---------- formations ----------

export const defaultWidth = (n: number): number => Math.max(3, Math.ceil(Math.sqrt(n * 2.4)));

/** Places for the men of a squad at its goal. On a wall they spread along it, on the ground they stand in ranks. */
export function slots(s: TacState, q: Squad, o: Order, n: number): [number, number, Level][] {
  const out: [number, number, Level][] = [];
  const g = K.gap;
  const face = o.face ?? 0;
  if (hasEngine(q.kind)) {
    const c = Math.cos(face);
    const v = Math.sin(face);
    const wide = q.kind === 'ram' ? 9 : q.kind === 'tower' ? 12 : 11;
    for (let i = 0; i < n; i++) {
      const a = q.kind === 'tower' ? -14 - Math.floor(i / 5) * 7 : 8 - Math.floor(i / 2) * 7;
      const b = q.kind === 'tower' ? ((i % 5) - 2) * 7 : i % 2 ? wide : -wide;
      let x = o.x + c * a - v * b;
      let y = o.y + v * a + c * b;
      if (!canBe(s, tileAt(s, x, y), o.l, q.side)) { x = o.x + ((i % 3) - 1) * 6; y = o.y + (i % 2 ? 5 : -4); }
      out.push([x, y, o.l]);
    }
    return out;
  }
  const start = tileAt(s, o.x, o.y);
  const used = new Map<number, number>();
  const take = (t: number, cap: number): boolean => {
    const k = used.get(t) ?? 0;
    if (k >= cap) return false;
    used.set(t, k + 1);
    return true;
  };
  const spill = (count: number, cap: number) => {
    const seen = new Set([start]);
    let ring = [start];
    while (count > 0 && ring.length) {
      const next: number[] = [];
      for (const t of ring) {
        while (count > 0) {
          const k = used.get(t) ?? 0;
          if (!take(t, cap)) break;
          const across = o.l && isUp(s, t - s.w) && isUp(s, t + s.w) && !(isUp(s, t - 1) && isUp(s, t + 1));
          const a = ((k % 3) - 1) * g;
          const b = k < 3 ? -4 : 5;
          out.push([cx(s, t) + (across ? b : a), cy(s, t) + (across ? a : b), o.l]);
          count--;
        }
        for (const u of near4(s, t)) if (!seen.has(u) && canBe(s, u, o.l, q.side) && (o.l === 1 || !isGate(s, u))) { seen.add(u); next.push(u); }
      }
      ring = next;
    }
    while (count-- > 0) out.push([o.x, o.y, o.l]);
  };
  if (o.l === 1) {
    spill(n, 6);
    return out;
  }
  const w = Math.min(n, o.width ?? defaultWidth(n));
  const rows = Math.ceil(n / w);
  const c = Math.cos(face);
  const v = Math.sin(face);
  const step = q.kind === 'knights' ? 13 : g;
  let left = 0;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / w);
    const inRow = row === rows - 1 ? n - row * w : w;
    const a = ((rows - 1) / 2 - row) * step;
    const b = ((i % w) - (inRow - 1) / 2) * step;
    const x = o.x + c * a - v * b;
    const y = o.y + v * a + c * b;
    const t = tileAt(s, x, y);
    if (canStand(s, t, q.side) && !isGate(s, t) && clearWalk(s, o.x, o.y, x, y, 0, q.side) && take(t, 12)) out.push([x, y, 0]);
    else left++;
  }
  if (left) spill(left, 9);
  return out;
}

/** Give every man of the squad a place; `now` puts him there at once (deployment). */
export function layOut(s: TacState, q: Squad, now = false): void {
  const mine = s.men.filter((m) => m.q === q.id);
  const at = slots(s, q, q.order, mine.length);
  const free = new Set(mine);
  for (const [x, y, l] of at) {
    let best: Man | null = null;
    let bd = Infinity;
    for (const m of free) {
      const d = (m.x - x) ** 2 + (m.y - y) ** 2;
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) break;
    free.delete(best);
    best.sx = x;
    best.sy = y;
    best.sl = l;
    best.wt = 0;
    if (now) {
      best.x = x;
      best.y = y;
      best.l = l;
      best.f = q.order.face ?? 0;
      best.ln = -1;
    }
  }
  if (now) {
    q.x = q.order.x;
    q.y = q.order.y;
    q.l = q.order.l;
    if (q.engine) { q.engine.x = q.x; q.engine.y = q.y; q.engine.f = q.order.face ?? 0; }
  }
}

// ---------- deployment ----------

/** Tiles where the player may put his squads before the battle. */
export function deployTiles(s: TacState): boolean[] {
  // Out of reach of the walls if the map has room for it, otherwise closer.
  for (const spare of s.asleep ? [-Infinity] : [1.5 * T, -1 * T]) {
    const zone = zoneTiles(s, spare);
    if (s.player === 'def' || zone.filter(Boolean).length > 90) return zone;
  }
  return zoneTiles(s, -Infinity);
}

function zoneTiles(s: TacState, spare: number): boolean[] {
  const own = s.squads.filter((q) => q.side === s.player && q.state === 'ok');
  const foes = s.squads.filter((q) => q.side !== s.player);
  const sc = scenarios.get(s.id)!;
  const ups = s.tiles.map((_, t) => t).filter((t) => isUp(s, t));
  return s.tiles.map((c, t) => {
    if (c === '~' || c === '^' || c === 'H') return false;
    const x = cx(s, t);
    const y = cy(s, t);
    const foe = Math.min(...foes.map((q) => Math.hypot(q.x - x, q.y - y)));
    if (s.player === 'def') {
      if (s.depth[s.flag] > 0 && (isUp(s, t) || s.depth[t] > 0)) return true;
      return foe > (sc.field ? 9 : 8) * T && (!sc.field || (own.length + foes.length > 0 && Math.hypot(x - cx(s, s.flag), y - cy(s, s.flag)) < 17 * T));
    }
    if (isUp(s, t) || s.depth[t] > 0) return false;
    if (sc.field) return foe >= 7 * T && x < s.w * T * 0.4;
    if (foe < 5 * T || foes.some((q) => q.range && Math.hypot(q.x - x, q.y - y) < q.range + (q.l ? K.height.range : 0) + spare)) return false;
    const room = s.asleep ? 3.5 : 5.5;
    return ups.every((k) => Math.hypot(cx(s, k) - x, cy(s, k) - y) >= room * T);
  });
}

function campSpot(s: TacState, kind: TacKind): number {
  const zone = deployTiles(s);
  const own = s.squads.filter((q) => q.side === s.player && q.state === 'ok');
  const onWall = kind === 'ballista' || kind === 'cauldron';
  const taken = (t: number) => own.some((q) => Math.hypot(q.x - cx(s, t), q.y - cy(s, t)) < (onWall ? 2 : 2.6) * T);
  const wall = onWall && s.player === 'def' && s.tiles.some((_, t) => isUp(s, t));
  const mid = own.length ? own.reduce((a, q) => [a[0] + q.x / own.length, a[1] + q.y / own.length], [0, 0]) : campMid(s);
  // Wall engines go where the attackers are, other squads next to the rest of the army.
  const foe = s.squads.find((q) => q.side !== s.player);
  const [gx, gy] = wall && foe ? [foe.x, foe.y] : mid;
  const ok = (t: number) => zone[t] && (wall ? isUp(s, t) && !isGate(s, t) : canStand(s, t, s.player, isHeavy(kind)) && !isGate(s, t));
  const t = nearestTile(s, gx, gy, (v) => ok(v) && !taken(v));
  return t >= 0 ? t : nearestTile(s, gx, gy, ok);
}
function campMid(s: TacState): number[] {
  if (s.player === 'def') return [cx(s, s.flag) + 3 * T, cy(s, s.flag)];
  return [6 * T, cy(s, s.flag)];
}

export function dispatchTactics(s: TacState, cmd: TacCommand): string {
  const mine = (id: number) => s.squads.find((q) => q.id === id && q.side === s.player && q.state !== 'gone');
  switch (cmd.c) {
    case 'place': {
      const q = mine(cmd.id);
      if (!q || s.phase !== 'deploy') return 'no';
      const zone = deployTiles(s);
      const wall = isUp(s, tileAt(s, cmd.x, cmd.y));
      const l: Level = wall ? 1 : 0;
      const ok = (t: number) => zone[t] && canBe(s, t, l, q.side, isHeavy(q.kind)) && (l === 1 || !isGate(s, t));
      if (l && isHeavy(q.kind)) return 'no';
      const t = nearestTile(s, cmd.x, cmd.y, ok, T * 1.6);
      if (t < 0) return 'no';
      const same = t === tileAt(s, cmd.x, cmd.y) && !l;
      q.order = { kind: 'hold', x: same ? cmd.x : cx(s, t), y: same ? cmd.y : cy(s, t), l, face: faceAway(s, q.side, cx(s, t), cy(s, t)) };
      q.queue = [];
      q.post = { x: q.order.x, y: q.order.y, l };
      layOut(s, q, true);
      return 'ok';
    }
    case 'order': {
      let said = 'no';
      let qs = cmd.ids.map(mine).filter((q): q is Squad => !!q && q.state === 'ok');
      // Guns keep firing from where they stand when the whole army is sent forward.
      const rest = qs.filter((q) => !isGun(q.kind) && q.kind !== 'ballista' && q.kind !== 'cauldron');
      if (rest.length && !isUp(s, tileAt(s, cmd.x, cmd.y))) qs = rest;
      qs.forEach((q, i) => {
        const o = makeOrder(s, q, cmd, i, qs);
        if (!o) return;
        said = o.kind;
        if (s.phase === 'deploy' || cmd.add) {
          if (cmd.add) q.queue.push(o);
          else q.queue = [o];
        } else {
          q.queue = [];
          setOrder(s, q, o);
          if (!reachable(s, q, o)) said = 'wait';
        }
      });
      return said;
    }
    case 'halt':
      for (const id of cmd.ids) {
        const q = mine(id);
        if (!q) continue;
        q.queue = [];
        if (s.phase === 'play') setOrder(s, q, { kind: 'hold', ...standHere(s, q), face: q.order.face });
      }
      return 'ok';
    case 'buy': {
      const sc = scenarios.get(s.id)!;
      const cost = K.units[cmd.kind].cost;
      if (s.phase !== 'deploy' || !sc.supply.kinds.includes(cmd.kind)) return 'no';
      if (s.gold < cost) return 'poor';
      const t = campSpot(s, cmd.kind);
      if (t < 0) return 'no';
      s.gold -= cost;
      addSquad(s, { side: s.player, kind: cmd.kind, name: cmd.kind, x: t % s.w, y: Math.floor(t / s.w) }, true);
      return 'ok';
    }
    case 'sell': {
      const q = mine(cmd.id);
      if (!q || !q.bought || s.phase !== 'deploy') return 'no';
      s.gold += K.units[q.kind].cost;
      s.squads = s.squads.filter((v) => v !== q);
      s.men = s.men.filter((m) => m.q !== q.id);
      return 'ok';
    }
    case 'build': {
      const t = tileAt(s, cmd.x, cmd.y);
      if (s.phase !== 'deploy') return 'no';
      const there = s.works.findIndex((v) => v.tile === t);
      if (there >= 0) {
        s.gold += K.works[s.works[there].kind].cost;
        s.works.splice(there, 1);
        s.version++;
        return 'ok';
      }
      const c = s.tiles[t];
      const foe = Math.min(...s.squads.filter((q) => q.side !== s.player).map((q) => Math.hypot(q.x - cmd.x, q.y - cmd.y)));
      if (t < 0 || !'.,=+hr'.includes(c) || foe < 5 * T) return 'no';
      if (s.gold < K.works[cmd.work].cost) return 'poor';
      s.gold -= K.works[cmd.work].cost;
      s.works.push({ kind: cmd.work, tile: t, side: s.player, hp: cmd.work === 'stakes' ? K.hp.stakes : K.works.pits.bites, seen: false });
      s.version++;
      return 'ok';
    }
    case 'ink': return drawInk(s, cmd.x, cmd.y);
    case 'light': return aimLight(s, cmd.x, cmd.y);
    case 'start':
      if (s.phase !== 'deploy' || !s.squads.some((q) => q.side === s.player)) return 'no';
      s.phase = 'play';
      for (const q of s.squads) if (q.side === s.player) {
        q.post = { x: q.x, y: q.y, l: q.l };
        const o = q.queue.shift();
        if (o) setOrder(s, q, o);
      }
      return 'ok';
    case 'yield':
      if (s.phase !== 'play') return 'no';
      s.phase = 'over';
      s.outcome = { win: false, why: 'yield' };
      say(s, 'over', 0, 0);
      return 'ok';
  }
}

const standHere = (s: TacState, q: Squad) => {
  const t = tileAt(s, q.x, q.y);
  const l: Level = q.l && isUp(s, t) ? 1 : 0;
  const v = canBe(s, t, l, q.side) ? t : nearestTile(s, q.x, q.y, (u) => canBe(s, u, l, q.side));
  return v === t ? { x: q.x, y: q.y, l } : { x: cx(s, v), y: cy(s, v), l };
};

/** Turn a click into an order that fits the squad: ram to the gate, ladders to the wall, shooters at a target... */
export function makeOrder(s: TacState, q: Squad, c: { x: number; y: number; l: Level; foe?: number; x2?: number; y2?: number }, i = 0, all: Squad[] = [q]): Order | null {
  const t = tileAt(s, c.x, c.y);
  if (t < 0) return null;
  const gate = isGate(s, t) && !gateGone(s, t);
  if (c.foe != null && q.side === 'atk' && (q.kind === 'ladders' || (q.kind === 'tower' && q.engine)) && !q.l) {
    // Told to fight men on the wall: first a ladder to where they stand.
    const v = s.squads.find((u) => u.id === c.foe);
    if (v?.l) {
      const o = makeOrder(s, q, { x: v.x, y: v.y, l: 1 });
      if (o?.kind === 'siege') return o;
    }
  }
  if (c.foe != null && !(q.kind === 'ram' || q.kind === 'tower' || q.kind === 'cauldron')) return { kind: 'attack', x: c.x, y: c.y, l: 0, foe: c.foe };
  if (q.side === 'atk' && isUp(s, t)) {
    if (q.kind === 'ram') return gate || !isGate(s, t) ? siege(s, t) : null;
    if (isGun(q.kind)) return siege(s, t);
    if ((q.kind === 'ladders' || q.kind === 'tower') && !linksAt(s, t, 1).some((k) => s.links[k].kind !== 'stairs')) {
      // Ladders cannot stand in water or against a gatehouse: take the nearest piece where they can.
      const w = nearestTile(s, cx(s, t), cy(s, t), (u) => isUp(s, u) && !isGate(s, u) && outerFoot(s, u, q.kind === 'tower') >= 0, T * 4);
      if (w >= 0) return siege(s, w);
    }
    if (gate && !c.l) return siege(s, t);
  }
  const l: Level = isUp(s, t) && (c.l === 1 || !isGate(s, t)) ? 1 : 0;
  if (isHeavy(q.kind) && l) return null;
  // Several squads sent together stand side by side.
  let x = c.x;
  let y = c.y;
  let face = Math.atan2(c.y - q.y, c.x - q.x);
  let width: number | undefined;
  if (c.x2 != null && c.y2 != null && Math.hypot(c.x2 - c.x, c.y2 - c.y) > 20) {
    const len = Math.hypot(c.x2 - c.x, c.y2 - c.y);
    const part = len / all.length;
    const k = (i + 0.5) / all.length;
    x = c.x + (c.x2 - c.x) * k;
    y = c.y + (c.y2 - c.y) * k;
    // The line faces away from where the men come from.
    face = Math.atan2(c.y2 - c.y, c.x2 - c.x) - Math.PI / 2;
    if (Math.cos(face) * (x - q.x) + Math.sin(face) * (y - q.y) < 0 && Math.hypot(x - q.x, y - q.y) > 40) face += Math.PI;
    width = Math.max(3, Math.round(part / K.gap));
  } else if (all.length > 1 && !l) {
    const mx = all.reduce((a, v) => a + v.x, 0) / all.length;
    const my = all.reduce((a, v) => a + v.y, 0) / all.length;
    const spread = Math.max(1, Math.max(...all.map((v) => Math.hypot(v.x - mx, v.y - my))) / 90);
    x += (q.x - mx) / spread;
    y += (q.y - my) / spread;
    face = Math.atan2(c.y - my, c.x - mx);
  }
  const heavy = isHeavy(q.kind);
  let goal = tileAt(s, x, y);
  const ok = (u: number) => canBe(s, u, l, q.side, heavy) || (l === 0 && s.tiles[u] === 'G' && !heavy);
  if (goal < 0 || !ok(goal)) {
    goal = nearestTile(s, x, y, ok);
    if (goal < 0) return null;
    x = cx(s, goal);
    y = cy(s, goal);
  }
  if (l) { x = cx(s, goal); y = cy(s, goal); }
  return { kind: 'move', x, y, l, face, width };
}

const siege = (s: TacState, t: number): Order => ({ kind: 'siege', x: cx(s, t), y: cy(s, t), l: 0, tile: t });

const nodeOf = (s: TacState, x: number, y: number, l: Level): number => tileAt(s, x, y) + (l ? s.tiles.length : 0);

/** Where the squad has to walk for this order: a point and its level. */
function goalOf(s: TacState, q: Squad, o: Order): { x: number; y: number; l: Level } | null {
  if (o.kind === 'siege') {
    if (isGun(q.kind)) return null;
    const f = outerFoot(s, o.tile!, isHeavy(q.kind));
    return f < 0 ? null : { x: cx(s, f), y: cy(s, f), l: 0 };
  }
  return { x: o.x, y: o.y, l: o.l };
}

export function reachable(s: TacState, q: Squad, o: Order): boolean {
  if (o.kind === 'attack' || o.kind === 'hold' || (o.kind === 'siege' && isGun(q.kind))) return true;
  const g = goalOf(s, q, o);
  if (!g) return false;
  const t = tileAt(s, q.x, q.y);
  const from = fieldTo(s, nodeOf(s, g.x, g.y, g.l), q.side, isHeavy(q.kind));
  if (from[t + (q.l ? s.tiles.length : 0)] < Infinity) return true;
  return s.men.some((m) => m.q === q.id && from[nodeOf(s, m.x, m.y, m.l)] < Infinity);
}

/** Nearest place from which the squad can hit the point. */
function firingSpot(s: TacState, q: Squad, x: number, y: number, l: Level, range: number, min = 0, lob = false): number {
  const heavy = isHeavy(q.kind);
  const here = nodeOf(s, q.x, q.y, q.l);
  const from = fieldTo(s, here, q.side, heavy);
  let best = -1;
  let bd = Infinity;
  for (let t = 0; t < s.tiles.length; t++) {
    if (!(from[t] < bd) || !canStand(s, t, q.side, heavy) || isGate(s, t)) continue;
    const d = Math.hypot(cx(s, t) - x, cy(s, t) - y);
    if (d > range || d < min || (!lob && !sees(s, cx(s, t), cy(s, t), 0, x, y, l))) continue;
    best = t;
    bd = from[t];
  }
  return best;
}

export function setOrder(s: TacState, q: Squad, o: Order): void {
  q.order = o;
  q.since = s.tick;
  q.arrived = o.kind === 'hold';
  q.waits = false;
  if (o.kind === 'attack') return chase(s, q);
  if (o.kind === 'siege') {
    if (isGun(q.kind)) {
      const e = K.engines[q.kind as 'catapult' | 'cannon'];
      if (Math.hypot(q.x - o.x, q.y - o.y) > e.range * 0.97) {
        const t = firingSpot(s, q, o.x, o.y, 1, e.range * 0.93, e.min, true);
        if (t >= 0) goTo(s, q, cx(s, t), cy(s, t), 0, Math.atan2(o.y - cy(s, t), o.x - cx(s, t)));
      } else goTo(s, q, q.x, q.y, 0, Math.atan2(o.y - q.y, o.x - q.x));
      return;
    }
    const g = goalOf(s, q, o);
    if (g && reachable(s, q, o)) goTo(s, q, g.x, g.y, 0, Math.atan2(o.y - g.y, o.x - g.x));
    else q.waits = true;
    return;
  }
  if (reachable(s, q, o)) layOut(s, q);
  else {
    q.waits = true;
    const h = standHere(s, q);
    goTo(s, q, h.x, h.y, h.l, o.face ?? 0);
  }
}
export const isWaiting = (q: Squad): boolean => q.waits;

/** Send the men to a place without changing what the order says. */
function goTo(s: TacState, q: Squad, x: number, y: number, l: Level, face: number): void {
  const keep = q.order;
  q.order = { kind: 'move', x, y, l, face, width: keep.width };
  layOut(s, q);
  q.order = keep;
  q.order.face = face;
  q.goal = { x, y, l };
}

/** Attack order: walk at the enemy squad, shooters only until they can shoot. */
function chase(s: TacState, q: Squad): void {
  const foe = s.squads.find((v) => v.id === q.order.foe);
  if (!foe || foe.state === 'gone') return;
  const face = Math.atan2(foe.y - q.y, foe.x - q.x);
  const d = Math.hypot(foe.x - q.x, foe.y - q.y);
  if (isShooter(q.kind) || q.kind === 'ballista' || isGun(q.kind)) {
    const lob = q.kind === 'catapult';
    const min = isGun(q.kind) ? K.engines[q.kind as 'catapult' | 'cannon'].min : 0;
    const r = rangeOf(s, q);
    if (d < r * 0.95 && d > min && (lob || sees(s, q.x, q.y, q.l, foe.x, foe.y, foe.l))) {
      const h = standHere(s, q);
      if (!q.arrived) goTo(s, q, h.x, h.y, h.l, face);
      q.arrived = true;
      return;
    }
    if (q.l) return;
    const t = firingSpot(s, q, foe.x, foe.y, foe.l, r * 0.88, min, lob);
    if (t >= 0) { q.arrived = false; goTo(s, q, cx(s, t), cy(s, t), 0, face); }
    return;
  }
  const o: Order = { kind: 'move', x: foe.x, y: foe.y, l: foe.l };
  const ft = tileAt(s, foe.x, foe.y);
  if (!canBe(s, ft, foe.l, q.side)) {
    const t = nearestTile(s, foe.x, foe.y, (u) => canBe(s, u, foe.l, q.side));
    if (t < 0) return;
    o.x = cx(s, t);
    o.y = cy(s, t);
  }
  if (!reachable(s, q, o)) { q.waits = true; return; }
  q.waits = false;
  q.arrived = false;
  goTo(s, q, o.x, o.y, o.l, face);
}

export function rangeOf(s: TacState, q: Squad): number {
  if (isGun(q.kind)) return K.engines[q.kind as 'catapult' | 'cannon'].range;
  const base = q.kind === 'ballista' ? K.engines.ballista.range : q.range;
  if (!base) return 0;
  return base + (q.l || s.tiles[tileAt(s, q.x, q.y)] === 'h' ? K.height.range : 0);
}

// ---------- one tick ----------

interface Frame {
  byId: Map<number, Man>;
  sq: Map<number, Squad>;
  hash: Map<number, Man[]>;
}
const CELL = 16;
const cellKey = (x: number, y: number, l: Level): number => (Math.floor(y / CELL) + 8) * 512 + Math.floor(x / CELL) + 8 + l * 1048576;

function around(f: Frame, x: number, y: number, l: Level, r: number, visit: (m: Man) => void): void {
  const n = Math.ceil(r / CELL);
  const bx = Math.floor(x / CELL);
  const by = Math.floor(y / CELL);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const c = f.hash.get((by + j + 8) * 512 + bx + i + 8 + l * 1048576);
    if (c) for (const m of c) visit(m);
  }
}

const say = (s: TacState, k: string, x: number, y: number, more: Partial<{ n: number; q: number; side: Side; l: Level }> = {}): void => {
  s.ev.push({ k, x, y, ...more });
};
const note = (s: TacState, key: string, name = ''): void => {
  s.log.push([s.tick, key, name]);
};

export function tickTactics(s: TacState, bots: Side[] = [foeOf(s.player)]): void {
  s.ev.length = 0;
  if (s.phase !== 'play') return;
  s.tick++;
  events(s);
  const f: Frame = { byId: new Map(), sq: new Map(s.squads.map((q) => [q.id, q])), hash: new Map() };
  for (const m of s.men) {
    f.byId.set(m.id, m);
    const k = cellKey(m.x, m.y, m.l);
    const c = f.hash.get(k);
    if (c) c.push(m);
    else f.hash.set(k, [m]);
  }
  squadsUpkeep(s, f);
  twistTick(s);
  for (const side of bots) if (s.tick % 10 === (side === 'atk' ? 1 : 6)) runAi(s, side, scenarios.get(s.id)!);
  for (const q of s.squads) if (q.state !== 'gone') squadTick(s, q, f);
  for (const m of s.men) manTick(s, m, f);
  spread(s, f);
  shotsTick(s, f);
  gatesTick(s, f);
  bury(s, f);
  finish(s, f);
}

function events(s: TacState): void {
  const sc = scenarios.get(s.id)!;
  sc.events.forEach((e, i) => {
    if (e.kind === 'spawn' && e.tick - K.notice === s.tick) for (const q of e.squads.slice(0, 1)) say(s, 'soon', q.x * T + T / 2, q.y * T + T / 2, { side: q.side });
    if (e.tick !== s.tick) return;
    s.eventsDone = i + 1;
    say(s, 'event', 0, 0, { n: i });
    if (e.kind === 'spawn') for (const q of e.squads) {
      const v = addSquad(s, q);
      say(s, 'spawn', v.x, v.y, { q: v.id, side: v.side });
    } else if (e.kind === 'morale') {
      for (const q of s.squads) if (q.side === e.side) q.morale = Math.max(5, Math.min(q.moraleMax, q.morale + e.amount));
    } else if (e.kind === 'tiles') {
      for (const [x, y, c] of e.set) {
        const t = y * s.w + x;
        if (isUp(s, t)) breakPiece(s, t);
        else s.tiles[t] = c;
      }
      s.version++;
    } else if (e.kind === 'fire') {
      const x = e.x * T + T / 2;
      const y = e.y * T + T / 2;
      say(s, 'fire', x, y, { n: e.radius });
      for (const m of s.men) if (sideOf(s, m) === 'def' && Math.hypot(m.x - x, m.y - y) < e.radius * T && rnd(s) < e.damage) m.hp = 0;
      for (const q of s.squads) if (q.side === 'def' && Math.hypot(q.x - x, q.y - y) < e.radius * T * 1.6) q.morale = Math.max(24, q.morale - e.morale * 0.7);
    }
  });
}
const sideOf = (s: TacState, m: Man): Side => s.squads.find((q) => q.id === m.q)!.side;

function squadsUpkeep(s: TacState, f: Frame): void {
  for (const q of s.squads) {
    q.x = q.state === 'gone' ? q.x : 0;
    if (q.state !== 'gone') { q.y = 0; q.n = 0; q.l = 0; q.fighting = 0; }
  }
  const up = new Map<number, number>();
  for (const m of s.men) {
    const q = f.sq.get(m.q)!;
    q.x += m.x;
    q.y += m.y;
    q.n++;
    if (m.l) up.set(q.id, (up.get(q.id) ?? 0) + 1);
    if (s.tick - m.act < 20 && m.tg >= 0) q.fighting++;
  }
  for (const q of s.squads) {
    if (q.state === 'gone') continue;
    if (!q.n) { q.state = 'gone'; say(s, 'dead', q.post.x, q.post.y, { q: q.id, side: q.side }); note(s, q.side === s.player ? 'ownDead' : 'foeDead', q.name); continue; }
    q.x /= q.n;
    q.y /= q.n;
    q.l = (up.get(q.id) ?? 0) > q.n / 2 ? 1 : 0;
    // The middle of a bent line can lie outside the wall: take the nearest man instead.
    if (!canBe(s, tileAt(s, q.x, q.y), q.l, q.side) || s.tick % 5 === 0) {
      let best: Man | null = null;
      let bd = Infinity;
      for (const m of s.men) if (m.q === q.id && m.l === q.l) { const d = Math.hypot(m.x - q.x, m.y - q.y); if (d < bd) { bd = d; best = m; } }
      if (best && !canBe(s, tileAt(s, q.x, q.y), q.l, q.side)) { q.x = best.x; q.y = best.y; }
    }
    // Morale: rest, a leader near by, enemies near by.
    let foeD = Infinity;
    for (const v of s.squads) if (v.side !== q.side && v.state === 'ok') foeD = Math.min(foeD, Math.hypot(v.x - q.x, v.y - q.y));
    q.calm = foeD > 5 * T ? q.calm + 1 : 0;
    if (!q.fighting) q.morale = Math.min(q.moraleMax, q.morale + K.morale.regen * (q.state === 'rout' ? 0.4 : 0.35));
    if (s.squads.some((v) => v.aura && v !== q && v.side === q.side && v.state === 'ok' && Math.hypot(v.x - q.x, v.y - q.y) < K.morale.auraRadius)) q.morale = Math.min(q.moraleMax, q.morale + K.morale.aura);
    if (q.state === 'ok' && q.morale < K.morale.breakAt) {
      q.state = 'rout';
      q.calm = 0;
      q.queue = [];
      say(s, 'rout', q.x, q.y, { q: q.id, side: q.side });
      note(s, q.side === s.player ? 'ownRout' : 'foeRout', q.name);
      for (const v of s.squads) if (v !== q && v.state === 'ok' && Math.hypot(v.x - q.x, v.y - q.y) < K.morale.shockRadius) v.morale += v.side === q.side ? -K.morale.shock : K.morale.shock * 0.6;
      const run = fleeSpot(s, q);
      q.order = { kind: 'move', x: cx(s, run), y: cy(s, run), l: 0 };
      layOut(s, q);
    } else if (q.state === 'rout' && q.calm > K.morale.rallyAfter) {
      if (q.rallies < 2) {
        q.state = 'ok';
        q.rallies++;
        q.morale = Math.max(q.morale, K.morale.rally);
        setOrder(s, q, { kind: 'hold', ...standHere(s, q), face: faceAway(s, q.side, q.x, q.y) });
        layOut(s, q);
        say(s, 'rally', q.x, q.y, { q: q.id, side: q.side });
      } else {
        q.state = 'gone';
        s.lost[q.side] += q.n;
        for (const m of s.men) if (m.q === q.id) m.hp = -1;
        say(s, 'left', q.x, q.y, { q: q.id, side: q.side });
      }
    }
  }
}

function fleeSpot(s: TacState, q: Squad): number {
  const back = (x: number, y: number) => nearestTile(s, x, y, (t) => canStand(s, t, q.side));
  if (q.side === 'def' && s.depth[s.flag] > 0) return back(cx(s, s.flag), cy(s, s.flag));
  // The nearest edge of the map on the squad's own side.
  const [dx, dy] = [q.post.x - s.w * T * 0.5, q.post.y - s.h * T * 0.5];
  return Math.abs(dx) / s.w > Math.abs(dy) / s.h ? back(dx < 0 ? 0 : s.w * T, q.y) : back(q.x, dy < 0 ? 0 : s.h * T);
}

function squadTick(s: TacState, q: Squad, f: Frame): void {
  const o = q.order;
  if (q.engine) engineTick(s, q, q.engine, f);
  if (q.state !== 'ok') return;
  // The way may have opened (a broken gate, a ladder): squads that waited set out.
  if (q.waits && s.tick % 5 === q.id % 5) {
    if (o.kind === 'attack') chase(s, q);
    else if (reachable(s, q, o)) { setOrder(s, q, o); say(s, 'go', q.x, q.y, { q: q.id, side: q.side }); }
  }
  if (o.kind === 'attack') {
    const foe = f.sq.get(o.foe!);
    if (!foe || foe.state === 'gone' || (foe.state === 'rout' && q.side !== s.player)) return next(s, q);
    if (s.tick % 10 === q.id % 10) chase(s, q);
  }
  if (!q.arrived && s.tick % 4 === q.id % 4) {
    let near = 0;
    for (const m of s.men) if (m.q === q.id && m.l === m.sl && Math.hypot(m.x - m.sx, m.y - m.sy) < 14) near++;
    if (near >= q.n * 0.7 && !q.waits) {
      q.arrived = true;
      if (o.kind === 'move') next(s, q, true);
    }
  }
  if (o.kind === 'siege' && !isGun(q.kind)) besiege(s, q, f);
  if (rangeOf(s, q) && s.tick % 8 === q.id % 8) aimAt(s, q);
}

/** Order done: take the next one from the plan, or hold here. */
function next(s: TacState, q: Squad, stay = false): void {
  const o = q.queue.shift();
  if (o) return setOrder(s, q, o);
  if (stay) {
    q.order = { ...q.order, kind: 'hold' };
    return;
  }
  setOrder(s, q, { kind: 'hold', ...standHere(s, q), face: q.order.face });
  layOut(s, q);
}

function besiege(s: TacState, q: Squad, f: Frame): void {
  const t = q.order.tile!;
  if (!isUp(s, t) || (isGate(s, t) && gateGone(s, t))) return next(s, q);
  const foot = outerFoot(s, t, isHeavy(q.kind));
  if (foot < 0) return next(s, q);
  if (q.kind === 'ladders' && !isGate(s, t)) {
    let there = 0;
    for (const m of s.men) if (m.q === q.id && !m.l && Math.hypot(m.x - cx(s, foot), m.y - cy(s, foot)) < 30) there++;
    if (there < Math.min(6, q.n * 0.5)) return;
    let up = 0;
    const spots = [t, ...near4(s, t), ...near4(s, t).flatMap((u) => near4(s, u))].filter((u, i, a) => a.indexOf(u) === i && isUp(s, u) && !isGate(s, u));
    for (const w of spots) {
      if (up >= K.ladder.carry) break;
      const g = outerFoot(s, w);
      if (g < 0 || linksAt(s, w, 1).some((k) => s.links[k].kind !== 'stairs')) continue;
      s.links.push({ kind: 'ladder', g, w, hp: K.ladder.hp, ready: s.tick + K.ladder.raise + up * 8, last: s.tick, on: true });
      up++;
    }
    s.version++;
    if (up) { say(s, 'ladder', cx(s, t), cy(s, t), { q: q.id, side: q.side }); note(s, 'ladder', q.name); }
    setOrder(s, q, { kind: 'move', x: cx(s, t), y: cy(s, t), l: 1 });
  } else if (q.kind === 'tower') {
    const e = q.engine!;
    if (Math.hypot(e.x - cx(s, foot), e.y - cy(s, foot)) > 5) return;
    s.links.push({ kind: 'tower', g: foot, w: t, hp: 1, ready: s.tick + 12, last: s.tick, on: true });
    s.version++;
    say(s, 'dock', cx(s, foot), cy(s, foot), { q: q.id, side: q.side });
    note(s, 'tower', q.name);
    // From now on the tower is a staircase and its men are ordinary foot.
    q.engine = undefined;
    q.kind = 'infantry';
    setOrder(s, q, { kind: 'move', x: cx(s, t), y: cy(s, t), l: 1 });
  } else if (q.kind !== 'ram') {
    // Axes on the gate.
    for (const m of s.men) {
      if (m.q !== q.id || m.l || m.tg >= 0 || m.cd > 0) continue;
      if (Math.hypot(m.x - cx(s, t), m.y - cy(s, t)) > 30) continue;
      m.cd = 11;
      m.act = s.tick;
      m.f = Math.atan2(cy(s, t) - m.y, cx(s, t) - m.x);
      hurtPiece(s, t, K.hack.gate, f);
    }
  }
}

// ---------- engines ----------

function engineTick(s: TacState, q: Squad, e: Engine, f: Frame): void {
  const kind = q.kind;
  if (e.hp <= 0) {
    say(s, 'smash', e.x, e.y, { q: q.id, side: q.side });
    note(s, q.side === s.player ? 'ownEngine' : 'foeEngine', q.name);
    q.engine = undefined;
    q.kind = kind === 'tower' ? 'infantry' : 'militia';
    if (q.state === 'ok') { setOrder(s, q, { kind: 'hold', ...standHere(s, q), face: q.order.face }); layOut(s, q); }
    return;
  }
  if (e.load > 0) e.load--;
  if (!isHeavy(kind)) {
    // Carried: it stands where its crew stands.
    const k = q.arrived ? 0.3 : 0.12;
    e.x += (q.x - e.x) * k;
    e.y += (q.y - e.y) * k;
    if (!q.arrived || q.state !== 'ok') return;
    if (kind === 'ballista') ballista(s, q, e, f);
    else cauldron(s, q, e, f);
    return;
  }
  if (q.state !== 'ok') return;
  const g = q.goal ?? { x: q.order.x, y: q.order.y };
  const goal = q.order.kind === 'move' || q.order.kind === 'hold' ? q.order : g;
  const d = Math.hypot(goal.x - e.x, goal.y - e.y);
  const crew = Math.min(1, q.n / (K.units[kind].men * 0.5));
  if (d > 2.5 && !(isGun(kind) && q.order.kind === 'siege' && q.arrived)) {
    let nx = goal.x;
    let ny = goal.y;
    if (!clearWalk(s, e.x, e.y, goal.x, goal.y, 0, q.side, true)) {
      const field = fieldTo(s, tileAt(s, goal.x, goal.y), q.side, true);
      const t = stepDown(s, field, tileAt(s, e.x, e.y), true, q.side);
      if (t < 0) return; // closed in: it waits for a way
      nx = cx(s, t);
      ny = cy(s, t);
    }
    const a = Math.atan2(ny - e.y, nx - e.x);
    const v = K.units[kind].speed * crew * groundSpeed(s, tileAt(s, e.x, e.y));
    const dn = Math.hypot(nx - e.x, ny - e.y);
    e.x += Math.cos(a) * Math.min(v, dn);
    e.y += Math.sin(a) * Math.min(v, dn);
    if (d > 8) e.f = a;
    q.arrived = false;
    // The crew walks around the engine.
    if (s.tick % 3 === q.id % 3) {
      const mine = s.men.filter((m) => m.q === q.id);
      slots(s, q, { kind: 'move', x: e.x, y: e.y, l: 0, face: e.f }, mine.length).forEach(([x, y], i) => { mine[i].sx = x; mine[i].sy = y; mine[i].sl = 0; });
    }
    return;
  }
  if (!q.arrived) { q.arrived = true; if (q.order.kind === 'move') next(s, q, true); }
  if (e.load > 0 || q.n < 2) return;
  if (kind === 'ram') {
    const o = q.order;
    if (o.kind !== 'siege' || !isUp(s, o.tile!)) return;
    e.f = Math.atan2(o.y - e.y, o.x - e.x);
    e.load = K.engines.ram.reload / Math.max(0.4, crew);
    e.acted = s.tick;
    hurtPiece(s, o.tile!, isGate(s, o.tile!) ? K.engines.ram.gate : K.engines.ram.wall, f);
    say(s, 'ram', o.x, o.y, { q: q.id });
  } else if (isGun(kind)) {
    const E = K.engines[kind as 'catapult' | 'cannon'];
    let x: number;
    let y: number;
    let tile = -1;
    let l: Level = 0;
    if (q.order.kind === 'siege') {
      tile = q.order.tile!;
      if (!isUp(s, tile) || (isGate(s, tile) && gateGone(s, tile))) return next(s, q);
      x = cx(s, tile);
      y = cy(s, tile);
      l = 1;
    } else {
      const foe = f.sq.get(q.order.kind === 'attack' ? q.order.foe! : q.aim);
      if (!foe || foe.state === 'gone') return;
      const dd = Math.hypot(foe.x - e.x, foe.y - e.y);
      if (dd > E.range || dd < E.min) return;
      x = foe.x;
      y = foe.y;
      l = foe.l;
    }
    // Nobody shoots into his own men.
    if (s.men.some((m) => f.sq.get(m.q)!.side === q.side && Math.hypot(m.x - x, m.y - y) < 30)) return;
    e.f = Math.atan2(y - e.y, x - e.x);
    e.load = E.reload / Math.max(0.5, crew);
    e.acted = s.tick;
    const r = E.scatter * Math.sqrt(rnd(s));
    const a = rnd(s) * Math.PI * 2;
    const dist = Math.hypot(x - e.x, y - e.y);
    s.shots.push({
      kind: kind === 'cannon' ? 'iron' : 'rock', side: q.side, q: q.id, x0: e.x, y0: e.y, l0: 0, x1: x + Math.cos(a) * r, y1: y + Math.sin(a) * r, l1: l,
      t0: s.tick, t1: s.tick + Math.max(3, Math.round((E.flight * dist) / E.range)), dmg: E.men, pierce: true, tile, man: -1, eng: -1,
    });
    say(s, kind === 'cannon' ? 'cannon' : 'throw', e.x, e.y, { q: q.id });
  }
}

function ballista(s: TacState, q: Squad, e: Engine, f: Frame): void {
  if (e.load > 0 || q.n < 1) return;
  const range = rangeOf(s, q);
  let engine: Squad | null = null;
  for (const v of s.squads) if (v.side !== q.side && v.engine && v.state !== 'gone' && Math.hypot(v.engine.x - e.x, v.engine.y - e.y) < range && sees(s, e.x, e.y, q.l, v.engine.x, v.engine.y, v.l)) engine = v;
  const foe = q.order.kind === 'attack' ? f.sq.get(q.order.foe!) : engine ?? f.sq.get(q.aim);
  if (!foe || foe.state === 'gone') return;
  const at = foe.engine ? foe.engine : foe;
  if (Math.hypot(at.x - e.x, at.y - e.y) > range) return;
  e.load = K.engines.ballista.reload * (q.n < 2 ? 1.6 : 1);
  e.acted = s.tick;
  e.f = Math.atan2(at.y - e.y, at.x - e.x);
  const d = Math.hypot(at.x - e.x, at.y - e.y);
  s.shots.push({ kind: 'spear', side: q.side, q: q.id, x0: e.x, y0: e.y, l0: q.l, x1: at.x + (rnd(s) - 0.5) * 8, y1: at.y + (rnd(s) - 0.5) * 8, l1: foe.l, t0: s.tick, t1: s.tick + Math.max(2, Math.round(d / 32)), dmg: K.engines.ballista.men, pierce: true, tile: -1, man: -1, eng: foe.engine ? foe.id : -1 });
  say(s, 'ballista', e.x, e.y, { q: q.id });
}

function cauldron(s: TacState, q: Squad, e: Engine, f: Frame): void {
  if (e.load > 0 || e.uses <= 0 || !q.l) return;
  const t = tileAt(s, e.x, e.y);
  const C = K.engines.cauldron;
  let best = -1;
  let bn: number = C.atLeast - 1;
  for (const u of near4(s, t)) {
    if (isUp(s, u)) continue;
    let n = 0;
    around(f, cx(s, u), cy(s, u), 0, C.radius, (m) => { if (f.sq.get(m.q)!.side !== q.side && Math.hypot(m.x - cx(s, u), m.y - cy(s, u)) < C.radius) n++; });
    if (n > bn) { bn = n; best = u; }
  }
  if (best < 0) return;
  e.load = C.reload;
  e.uses--;
  e.acted = s.tick;
  const x = cx(s, best);
  const y = cy(s, best);
  e.f = Math.atan2(y - e.y, x - e.x);
  say(s, 'oil', x, y, { q: q.id });
  around(f, x, y, 0, C.radius, (m) => {
    const v = f.sq.get(m.q)!;
    if (v.side === q.side || Math.hypot(m.x - x, m.y - y) > C.radius) return;
    hurt(s, m, v, C.men * (v.engine && isHeavy(v.kind) ? 0.35 : 1), q);
    m.down = Math.max(m.down, 6);
    v.morale -= 0.6;
  });
  for (const v of s.squads) if (v.side !== q.side && v.engine && Math.hypot(v.engine.x - x, v.engine.y - y) < C.radius) v.engine.hp -= 30;
  // Boiling water also clears a ladder.
  for (const k of s.links) if (k.on && k.kind === 'ladder' && Math.hypot(cx(s, k.g) - x, cy(s, k.g) - y) < C.radius) k.hp -= 45;
}

// ---------- walls ----------

function hurtPiece(s: TacState, t: number, dmg: number, f: Frame | null): void {
  if (!isUp(s, t) || (isGate(s, t) && gateGone(s, t))) return;
  s.hp[t] -= dmg;
  if (s.hp[t] > 0) return;
  s.hp[t] = 0;
  if (isGate(s, t)) {
    throwOpen(s, t);
    say(s, 'gate', cx(s, t), cy(s, t));
    note(s, 'gate');
  } else breakPiece(s, t, f);
}

function breakPiece(s: TacState, t: number, f: Frame | null = null): void {
  s.tiles[t] = 'r';
  s.hp[t] = 0;
  s.depth[t] = Math.max(0, ...near4(s, t).map((u) => s.depth[u]));
  for (const k of s.links) if (k.w === t) k.on = false;
  for (const m of s.men) if (m.l && tileAt(s, m.x, m.y) === t) {
    m.l = 0;
    m.ln = -1;
    m.down = 14;
    m.hp -= 6;
    if (f) m.tg = -1;
  }
  s.version++;
  say(s, 'breach', cx(s, t), cy(s, t));
  note(s, 'breach');
  for (const q of s.squads) if (q.state === 'ok' && !isHeavy(q.kind) && q.side === 'def' && q.l && Math.hypot(q.x - cx(s, t), q.y - cy(s, t)) < 90) layOutAgain(s, q);
}

/** Part of the line lost its footing: find new places near the goal. */
function layOutAgain(s: TacState, q: Squad): void {
  const o = q.order;
  if (o.kind !== 'hold' && o.kind !== 'move') return;
  if (!canBe(s, tileAt(s, o.x, o.y), o.l, q.side)) {
    const t = nearestTile(s, o.x, o.y, (u) => canBe(s, u, o.l, q.side));
    if (t < 0) return;
    q.order = { ...o, x: cx(s, t), y: cy(s, t) };
  }
  layOut(s, q);
}

function gatesTick(s: TacState, f: Frame): void {
  for (let t = 0; t < s.tiles.length; t++) {
    if (s.tiles[t] !== 'G' || gateGone(s, t)) continue;
    const x = cx(s, t);
    const y = cy(s, t);
    // A gate opens for the garrison and stays open while anyone stands in it.
    let own = 0;
    let inside = 0;
    let guard = 0;
    let within = 0;
    around(f, x, y, 0, 40, (m) => {
      const q = f.sq.get(m.q)!;
      const mt = tileAt(s, m.x, m.y);
      const d = Math.hypot(m.x - x, m.y - y);
      if (mt === t) { if (q.side === 'def') own++; else within++; }
      if (d > 36 || m.down) return;
      if (q.side === 'def') guard++;
      else if (mt === t || s.depth[mt] > lowDepth(s, t)) inside++;
    });
    const was = s.open[t] ?? 0;
    if (own || (was > 0 && within)) s.open[t] = 10;
    else if (was > 0) s.open[t] = was - 1;
    if ((was > 0) !== ((s.open[t] ?? 0) > 0)) { s.version++; say(s, was > 0 ? 'shut' : 'opened', x, y); }
    // Attackers who got inside unbar it.
    if (inside >= 3 && inside > guard * 1.5) {
      s.opening[t] = (s.opening[t] ?? 0) + 1;
      if (s.opening[t] >= K.openGate) { throwOpen(s, t); say(s, 'unbar', x, y); note(s, 'unbar'); }
    } else if (s.opening[t]) s.opening[t] = Math.max(0, s.opening[t] - 1);
  }
}
const lowDepth = (s: TacState, t: number): number => Math.min(...near4(s, t).filter((u) => !isUp(s, u)).map((u) => s.depth[u]));

// ---------- men ----------

function stepDown(s: TacState, field: Float32Array, t: number, engine: boolean, side: Side): number {
  let best = -1;
  let bd = field[t];
  const x = t % s.w;
  const y = Math.floor(t / s.w);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (!i && !j) continue;
    const a = x + i;
    const b = y + j;
    if (a < 0 || b < 0 || a >= s.w || b >= s.h) continue;
    const u = b * s.w + a;
    if (!(field[u] < bd)) continue;
    if (i && j && (!(field[y * s.w + a] < Infinity) || !(field[b * s.w + x] < Infinity))) continue;
    if (engine && !canStand(s, u, side, true)) continue;
    bd = field[u];
    best = u;
  }
  return best;
}

/** Pick the next point on the way from the man to his place; sets `ln` when he reaches stairs or a ladder. */
function wayPoint(s: TacState, m: Man, q: Squad): void {
  const n = s.tiles.length;
  if (m.l === m.sl && clearWalk(s, m.x, m.y, m.sx, m.sy, m.l, q.side)) { m.wx = m.sx; m.wy = m.sy; return; }
  const st = tileAt(s, m.sx, m.sy);
  const field = fieldTo(s, st + (m.sl ? n : 0), q.side);
  let t = tileAt(s, m.x, m.y);
  let l = m.l;
  if (!(field[t + (l ? n : 0)] < Infinity)) { m.wx = m.x; m.wy = m.y; m.wt = s.tick + 10; return; }
  let px = m.x;
  let py = m.y;
  let first = true;
  const lane = ((m.id % 5) - 2) * 3;
  for (let i = 0; i < 9; i++) {
    const node = t + (l ? n : 0);
    // Stairs or a ladder shorter than the walk?
    let link = -1;
    let bd = field[node];
    for (const k of linksAt(s, t, l)) {
      const L = s.links[k];
      const other = l ? L.g : n + L.w;
      if (linkFor(L, q.side) && field[other] < bd) { bd = field[other]; link = k; }
    }
    let step = -1;
    const x = t % s.w;
    const y = Math.floor(t / s.w);
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      if ((!k && !j) || (l && k && j)) continue;
      const a = x + k;
      const b = y + j;
      if (a < 0 || b < 0 || a >= s.w || b >= s.h) continue;
      const u = b * s.w + a;
      const du = field[u + (l ? n : 0)];
      if (!(du < bd)) continue;
      if (k && j && (!(field[y * s.w + a] < Infinity) || !(field[b * s.w + x] < Infinity))) continue;
      bd = du;
      step = u;
    }
    if (step < 0 && link >= 0) {
      const L = s.links[link];
      if (first || clearWalk(s, m.x, m.y, cx(s, t), cy(s, t), l, q.side)) {
        // Stand at the foot (or the head) of it, then climb one after another.
        const [ox, oy] = [cx(s, l ? L.g : L.w) - cx(s, t), cy(s, l ? L.g : L.w) - cy(s, t)];
        px = cx(s, t) + ox * 0.3;
        py = cy(s, t) + oy * 0.3;
        m.wx = px;
        m.wy = py;
        const gap = L.kind === 'stairs' ? K.stairs.every : L.kind === 'tower' ? K.siegeTower.every : K.ladder.every;
        if (first && Math.hypot(m.x - px, m.y - py) < 11 && s.tick >= L.ready && s.tick - L.last >= gap) {
          L.last = s.tick;
          m.ln = link;
          m.lt = 0;
          m.ld = l ? -1 : 1;
        }
        m.wt = s.tick + 1;
        return;
      }
      break;
    }
    if (step < 0) break;
    const tx = cx(s, step) + (isGate(s, step) || l ? lane * 0.6 : lane);
    const ty = cy(s, step) + (l ? lane * 0.6 : 0);
    // Enemy stakes in the way: walk up to them and hack.
    if (!first && !clearWalk(s, m.x, m.y, tx, ty, l, q.side)) break;
    px = tx;
    py = ty;
    t = step;
    first = false;
  }
  m.wx = px;
  m.wy = py;
}

function manTick(s: TacState, m: Man, f: Frame): void {
  m.mv = 0;
  if (m.hp <= 0) return;
  if (m.cd > 0) m.cd--;
  if (m.down > 0) { m.down--; return; }
  const q = f.sq.get(m.q)!;
  if (m.ln >= 0) return climb(s, m, q);
  const u = K.units[q.kind];
  const routed = q.state === 'rout';
  const shooter = isShooter(q.kind) || hasEngine(q.kind);
  // Look for an enemy.
  let look: number = u.reach + 1;
  const e = K.engage;
  if (!routed && s.tick - q.since > K.pullOut && !shooter) look = q.order.kind === 'attack' ? e.attack : q.arrived || q.order.kind === 'hold' ? (m.l ? e.wall : e.hold) : m.l ? e.wall : e.march;
  let foe = m.tg >= 0 ? f.byId.get(m.tg) : undefined;
  if (foe && (foe.hp <= 0 || foe.l !== m.l || foe.ln >= 0)) foe = undefined;
  if (!foe || (s.tick + m.id) % 6 === 0) {
    let bd = foe ? Math.hypot(foe.x - m.x, foe.y - m.y) - 3 : look;
    around(f, m.x, m.y, m.l, Math.min(look, 110), (v) => {
      if (v.hp <= 0 || v.ln >= 0) return;
      const d = Math.hypot(v.x - m.x, v.y - m.y);
      if (d < bd && f.sq.get(v.q)!.side !== q.side) { bd = d; foe = v; }
    });
  }
  m.tg = foe ? foe.id : -1;
  if (foe) {
    const d = Math.hypot(foe.x - m.x, foe.y - m.y);
    if (d <= u.reach) {
      m.f = Math.atan2(foe.y - m.y, foe.x - m.x);
      if (m.cd <= 0) strike(s, m, q, foe, f);
      m.run = Math.max(0, m.run - 1);
      if (!routed) return;
    } else if (!routed && d < look && Math.hypot(foe.x - m.sx, foe.y - m.sy) < look * (q.order.kind === 'attack' ? 9 : 1.6) && clearWalk(s, m.x, m.y, foe.x, foe.y, m.l, q.side)) {
      return walk(s, m, q, foe.x, foe.y, u.speed);
    } else if (d > look) m.tg = -1;
  }
  // Break enemy engines and stakes that stand in reach.
  if (!routed && !m.l && !shooter && m.cd <= 0) {
    for (const v of s.squads) if (v.side !== q.side && v.engine && v.state !== 'gone' && Math.hypot(v.engine.x - m.x, v.engine.y - m.y) < 18) {
      v.engine.hp -= u.dmg * 0.8;
      m.cd = u.cd;
      m.act = s.tick;
      m.f = Math.atan2(v.engine.y - m.y, v.engine.x - m.x);
      return;
    }
  }
  if (isShooter(q.kind) && !routed && (q.arrived || q.order.kind === 'hold') && shoot(s, m, q, f)) return;
  // Walk to his place.
  const d = m.l === m.sl ? Math.hypot(m.sx - m.x, m.sy - m.y) : 99;
  if (d < 1.6) {
    m.run = 0;
    if (q.order.face != null && m.tg < 0 && s.tick - m.act > 15) m.f = q.order.face;
    return;
  }
  if (s.tick >= m.wt || Math.hypot(m.wx - m.x, m.wy - m.y) < 4) {
    m.wt = s.tick + 5;
    wayPoint(s, m, q);
    if (m.ln >= 0) return;
  }
  if (s.works.length && !m.l) {
    const ahead = tileAt(s, m.x + Math.sign(m.wx - m.x) * 13, m.y + Math.sign(m.wy - m.y) * 13);
    for (const at of [ahead, tileAt(s, m.x, m.y + Math.sign(m.wy - m.y) * 14), tileAt(s, m.x + Math.sign(m.wx - m.x) * 14, m.y)]) {
      if (at >= 0 && stakesAt(s, at, q.side)) {
        if (m.cd > 0) return;
        m.cd = u.cd;
        m.act = s.tick;
        m.f = Math.atan2(cy(s, at) - m.y, cx(s, at) - m.x);
        const w = s.works.find((v) => v.tile === at && v.kind === 'stakes')!;
        w.hp -= K.hack.stakes;
        if (q.kind === 'knights') m.hp -= 2;
        if (w.hp <= 0) { s.works = s.works.filter((v) => v !== w); s.version++; say(s, 'stakes', cx(s, at), cy(s, at)); }
        return;
      }
    }
  }
  walk(s, m, q, m.wx, m.wy, u.speed * (routed ? 1.25 : 1) * (d < 10 ? 0.7 : 1));
}

function climb(s: TacState, m: Man, q: Squad): void {
  const L = s.links[m.ln];
  const last = L.kind === 'stairs' ? K.stairs.climb : L.kind === 'tower' ? K.siegeTower.climb : K.ladder.climb;
  if (!L.on) { // the ladder went down with him
    m.ln = -1;
    m.l = 0;
    m.hp -= K.ladder.fall;
    m.down = 12;
    return;
  }
  m.lt++;
  m.mv = 1;
  const k = m.ld > 0 ? m.lt / last : 1 - m.lt / last;
  const [gx, gy, wx, wy] = [cx(s, L.g), cy(s, L.g), cx(s, L.w), cy(s, L.w)];
  // On the way up he leans on the wall, over the edge he steps to the middle of it.
  m.x = gx + (wx - gx) * (0.42 + k * 0.45);
  m.y = gy + (wy - gy) * (0.42 + k * 0.45);
  m.f = Math.atan2(wy - gy, wx - gx) + (m.ld > 0 ? 0 : Math.PI);
  if (m.lt < last) return;
  m.ln = -1;
  m.wt = 0;
  m.l = m.ld > 0 ? 1 : 0;
  if (m.l) { m.x = wx + (rnd(s) - 0.5) * 8; m.y = wy + (rnd(s) - 0.5) * 8; } else { m.x = gx; m.y = gy; }
  if (L.kind !== 'stairs' && m.l) m.cd = Math.max(m.cd, 5);
  if (q.side === 'atk' && m.l && L.kind !== 'stairs' && !s.log.some((v) => v[1] === 'onWall')) { note(s, 'onWall', q.name); say(s, 'onWall', m.x, m.y, { q: q.id }); }
}

function walk(s: TacState, m: Man, q: Squad, x: number, y: number, speed: number): void {
  const d = Math.hypot(x - m.x, y - m.y);
  if (d < 0.5) return;
  const t = tileAt(s, m.x, m.y);
  const v = Math.min(d, speed * (m.l ? 0.9 : groundSpeed(s, t)));
  const nx = m.x + ((x - m.x) / d) * v;
  const ny = m.y + ((y - m.y) / d) * v;
  const [ox, oy] = [m.x, m.y];
  put(s, m, q.side, nx, ny);
  m.mv = Math.hypot(m.x - ox, m.y - oy);
  if (m.mv > 0.3) m.f = Math.atan2(y - oy, x - ox);
  m.run = m.mv > K.units.knights.speed * 0.7 ? m.run + 1 : Math.max(0, m.run - 2);
  // Pits swallow the first men who step on them.
  if (s.works.length && !m.l) {
    const w = s.works.find((p) => p.kind === 'pits' && p.hp > 0 && p.side !== q.side && p.tile === t);
    if (w && Math.hypot(m.x - cx(s, t), m.y - cy(s, t)) < 10) {
      w.hp--;
      if (!w.seen) { w.seen = true; say(s, 'pit', cx(s, t), cy(s, t)); }
      m.hp -= 14;
      m.down = 15;
      q.morale -= 1;
    }
  }
}

/** Move a man, sliding along whatever is solid. */
function put(s: TacState, m: Man, side: Side, x: number, y: number): void {
  const W = s.w * T - 2;
  const H = s.h * T - 2;
  x = Math.max(2, Math.min(W, x));
  y = Math.max(2, Math.min(H, y));
  const here = tileAt(s, m.x, m.y);
  const ok = (a: number, b: number) => { const t = tileAt(s, a, b); return t === here || canBe(s, t, m.l, side); };
  if (ok(x, y)) { m.x = x; m.y = y; } else if (ok(x, m.y)) m.x = x;
  else if (ok(m.x, y)) m.y = y;
}

function strike(s: TacState, m: Man, q: Squad, foe: Man, f: Frame): void {
  const u = K.units[q.kind];
  const v = f.sq.get(foe.q)!;
  m.cd = u.cd + Math.floor(rnd(s) * 4);
  m.act = s.tick;
  let dmg = u.dmg * bonus(q) * litBonus(s, q.side, m.x, m.y) * (0.65 + rnd(s) * 0.7) * (K.vs[q.kind]?.[v.kind] ?? 1);
  // Behind his back?
  const turn = Math.cos(foe.f - Math.atan2(m.y - foe.y, m.x - foe.x));
  const back = turn < -0.25;
  if (back) {
    dmg *= K.back;
    if (s.tick - (v.flanked ?? -999) > 100) { v.flanked = s.tick; say(s, 'flank', foe.x, foe.y, { side: q.side, l: foe.l }); }
  }
  if (!m.l && s.tiles[tileAt(s, m.x, m.y)] === 'h' && s.tiles[tileAt(s, foe.x, foe.y)] !== 'h') dmg *= K.height.blow;
  if (q.kind === 'knights' && m.run >= K.charge.run) {
    m.run = 0;
    if (v.kind === 'spearmen' && turn > 0.2 && foe.mv < 1) hurt(s, m, q, K.charge.spears, v);
    else {
      dmg *= K.charge.mult;
      say(s, 'charge', foe.x, foe.y, { q: q.id });
      const a = m.f;
      around(f, foe.x, foe.y, foe.l, 14, (w) => {
        if (f.sq.get(w.q)!.side === q.side || Math.hypot(w.x - foe.x, w.y - foe.y) > 14) return;
        put(s, w, v.side, w.x + Math.cos(a) * K.charge.push, w.y + Math.sin(a) * K.charge.push);
        w.down = Math.max(w.down, 7);
      });
      v.morale -= 2.5;
    }
  }
  if (v.kind === 'spearmen' && v.arrived && foe.mv < 1 && turn > 0.2) dmg *= K.brace;
  if (q.state === 'rout') dmg *= 0.4;
  if (s.tick % 3 === 0) say(s, 'clash', foe.x, foe.y, { l: foe.l });
  hurt(s, foe, v, dmg * K.units[v.kind].taken, q, back);
}

function hurt(s: TacState, m: Man, q: Squad, dmg: number, by: Squad | null, back = false): void {
  if (m.hp <= 0) return;
  m.hp -= dmg;
  if (m.hp > 0) return;
  if (by) { by.kills++; by.morale = Math.min(by.moraleMax, by.morale + K.morale.kill); }
  q.morale -= (K.morale.perLoss / q.men0) * (back ? K.morale.rearLoss : 1);
}

/** Own men on a wall push ladders away when nobody up there keeps them busy. */
function pushLadders(s: TacState, f: Frame): void {
  for (const k of s.links) {
    if (!k.on || k.kind !== 'ladder' || s.tick < k.ready) continue;
    let own = 0;
    let foes = 0;
    around(f, cx(s, k.w), cy(s, k.w), 1, 18, (m) => { if (Math.hypot(m.x - cx(s, k.w), m.y - cy(s, k.w)) < 18) { if (f.sq.get(m.q)!.side === 'def') own++; else foes++; } });
    if (own && !foes) k.hp -= Math.min(4, own);
    else if (k.hp < K.ladder.hp) k.hp += 1;
    if (k.hp > 0) continue;
    k.on = false;
    s.version++;
    say(s, 'topple', cx(s, k.w), cy(s, k.w));
    note(s, 'topple');
  }
}

/** Men push each other apart, so they stand in a crowd and not in one point. */
function spread(s: TacState, f: Frame): void {
  pushLadders(s, f);
  const B = K.body;
  for (const m of s.men) {
    if (m.hp <= 0 || m.ln >= 0) continue;
    const q = f.sq.get(m.q)!;
    const r = q.kind === 'knights' ? B + 3 : B;
    let ax = 0;
    let ay = 0;
    around(f, m.x, m.y, m.l, r, (v) => {
      if (v === m || v.hp <= 0 || v.ln >= 0 || v.l !== m.l) return;
      let dx = m.x - v.x;
      let dy = m.y - v.y;
      let d = Math.hypot(dx, dy);
      if (d >= r) return;
      if (d < 0.1) { dx = (m.id % 3) - 1 || 0.5; dy = (m.id % 2) - 0.5; d = 1; }
      const k = ((r - d) / d) * (m.mv > 0.2 || v.mv > 0.2 ? 0.3 : 0.18);
      ax += dx * k;
      ay += dy * k;
    });
    const n = Math.hypot(ax, ay);
    if (n > 0.05) { const c = Math.min(1, 2.2 / n); put(s, m, q.side, m.x + ax * c, m.y + ay * c); }
  }
}

// ---------- shooting ----------

/** Squad the shooters aim at: the ordered one, otherwise the nearest one they can see, climbers first. */
function aimAt(s: TacState, q: Squad): void {
  const range = rangeOf(s, q) + 12;
  let best = -1;
  let bs = Infinity;
  for (const v of s.squads) {
    if (v.side === q.side || v.state === 'gone') continue;
    let near: Man | null = null;
    let nd = Infinity;
    let climbing = 0;
    for (const m of s.men) if (m.q === v.id) {
      if (m.ln >= 0) climbing++;
      const d = Math.hypot(m.x - q.x, m.y - q.y);
      if (d < nd) { nd = d; near = m; }
    }
    if (!near || nd > range || (q.kind !== 'catapult' && !sees(s, q.x, q.y, q.l, near.x, near.y, near.l))) continue;
    let score = nd + (near.l && !q.l ? 45 : 0) + (v.state === 'rout' ? 80 : 0) + (v.kind === 'ram' ? 120 : 0) - Math.min(70, climbing * 20);
    if (q.order.kind === 'attack' && q.order.foe === v.id) score -= 1000;
    if (v.id === q.aim) score -= 15;
    if (isGun(q.kind) && nd < 90) continue;
    if (score < bs) { bs = score; best = v.id; }
  }
  q.aim = best;
}

function shoot(s: TacState, m: Man, q: Squad, f: Frame): boolean {
  if (q.aim < 0) return false;
  const shot = K.units[q.kind].shot!;
  if (m.cd > 0) return s.tick - m.act < 12;
  const range = q.range + (m.l || s.tiles[tileAt(s, m.x, m.y)] === 'h' ? K.height.range : 0);
  // A random man of the target squad that he can reach.
  let foe: Man | null = null;
  const all = targetsOf(s, q.aim);
  if (!all.length) return false;
  for (let i = 0; i < 5; i++) {
    const v = all[Math.floor(rnd(s) * all.length)];
    if (v.hp > 0 && Math.hypot(v.x - m.x, v.y - m.y) < range) { foe = v; break; }
  }
  if (!foe) { m.cd = 5; return false; }
  const d = Math.hypot(foe.x - m.x, foe.y - m.y);
  m.cd = shot.reload * (0.8 + rnd(s) * 0.4);
  m.act = s.tick;
  m.f = Math.atan2(foe.y - m.y, foe.x - m.x);
  const time = Math.max(1, Math.round(d / (shot.flat ? 40 : shot.pierce ? 16 : 11)));
  const r = (shot.scatter * d * rnd(s)) / 100;
  const a = rnd(s) * Math.PI * 2;
  const lead = foe.mv > 0.3 ? time * 0.8 : 0;
  s.shots.push({
    kind: shot.flat ? 'ball' : shot.pierce ? 'bolt' : 'arrow', side: q.side, q: q.id, x0: m.x, y0: m.y, l0: m.l,
    x1: foe.x + Math.cos(foe.f) * foe.mv * lead + Math.cos(a) * r, y1: foe.y + Math.sin(foe.f) * foe.mv * lead + Math.sin(a) * r, l1: foe.l,
    t0: s.tick, t1: s.tick + time, dmg: shot.dmg * bonus(q) * litBonus(s, q.side, m.x, m.y), pierce: !!shot.pierce, tile: -1, man: foe.id, eng: -1,
  });
  if (s.tick % 2 === 0 || shot.flat) say(s, shot.flat ? 'gun' : 'bow', m.x, m.y, { l: m.l });
  return true;
}
let targetTick = -1;
let targetState: TacState | null = null;
const targetCache = new Map<number, Man[]>();
function targetsOf(s: TacState, id: number): Man[] {
  if (targetTick !== s.tick || targetState !== s) { targetCache.clear(); targetTick = s.tick; targetState = s; }
  let a = targetCache.get(id);
  if (!a) targetCache.set(id, (a = s.men.filter((m) => m.q === id)));
  return a;
}

function shotsTick(s: TacState, f: Frame): void {
  if (!s.shots.length) return;
  const keep: typeof s.shots = [];
  for (const a of s.shots) {
    if (a.t1 > s.tick) { keep.push(a); continue; }
    const by = f.sq.get(a.q) ?? null;
    if (a.kind === 'rock' || a.kind === 'iron') { impact(s, a, by, f); continue; }
    if (a.kind === 'spear') {
      const e = a.eng >= 0 ? f.sq.get(a.eng)?.engine : undefined;
      if (e && Math.hypot(e.x - a.x1, e.y - a.y1) < 16) { e.hp -= K.engines.ballista.engine; say(s, 'chip', e.x, e.y); }
      let hits = 3;
      around(f, a.x1, a.y1, a.l1, 12, (m) => { const v = f.sq.get(m.q)!; if (hits > 0 && m.hp > 0 && v.side !== a.side && Math.hypot(m.x - a.x1, m.y - a.y1) < 12) { hits--; hurt(s, m, v, a.dmg, by); } });
      continue;
    }
    let hit: Man | null = null;
    let bd = 5.5;
    around(f, a.x1, a.y1, a.l1, 7, (m) => {
      if (m.hp <= 0 || f.sq.get(m.q)!.side === a.side) return;
      const d = Math.hypot(m.x - a.x1, m.y - a.y1);
      if (d < bd) { bd = d; hit = m; }
    });
    if (!hit) {
      // A man on a ladder is neither up nor down.
      const m = f.byId.get(a.man);
      if (m && m.hp > 0 && m.ln >= 0 && Math.hypot(m.x - a.x1, m.y - a.y1) < 9) hit = m;
    }
    if (!hit) { say(s, 'miss', a.x1, a.y1, { l: a.l1, side: a.side }); continue; }
    const m = hit as Man;
    const v = f.sq.get(m.q)!;
    const C = K.cover;
    let block = 0;
    if (a.l1 && !a.l0) block = C.wall;
    if (!m.l && s.tiles[tileAt(s, m.x, m.y)] === 'T') block = Math.max(block, C.trees);
    if (v.engine && (v.kind === 'ram' || v.kind === 'tower')) block = C.roof;
    else if (!a.pierce && K.units[v.kind].shield && Math.cos(m.f - Math.atan2(a.y0 - m.y, a.x0 - m.x)) > 0.2) block = Math.max(block, C.shield);
    if (rnd(s) < block) { say(s, 'block', m.x, m.y, { l: m.l }); continue; }
    hurt(s, m, v, a.dmg * (0.7 + rnd(s) * 0.6) * (a.pierce ? 1 : K.units[v.kind].taken), by);
    if (a.kind === 'ball') v.morale -= 0.5;
    say(s, 'hit', m.x, m.y, { l: m.l });
  }
  s.shots = keep;
}

function impact(s: TacState, a: TacState['shots'][number], by: Squad | null, f: Frame): void {
  const E = a.kind === 'iron' ? K.engines.cannon : K.engines.catapult;
  const t = tileAt(s, a.x1, a.y1);
  say(s, 'impact', a.x1, a.y1, { l: a.l1, n: a.kind === 'iron' ? 1 : 0 });
  if (a.tile >= 0 && isUp(s, t)) hurtPiece(s, t, E.wall, f);
  else if (a.tile >= 0 && isUp(s, a.tile) && Math.hypot(cx(s, a.tile) - a.x1, cy(s, a.tile) - a.y1) < T * 0.8) hurtPiece(s, a.tile, E.wall * 0.7, f);
  for (const l of [0, 1] as Level[]) around(f, a.x1, a.y1, l, E.splash, (m) => {
    const d = Math.hypot(m.x - a.x1, m.y - a.y1);
    if (d > E.splash || m.hp <= 0) return;
    const v = f.sq.get(m.q)!;
    hurt(s, m, v, a.dmg * (1.2 - d / E.splash), v.side === a.side ? null : by);
    m.down = 10;
    v.morale -= 0.8;
  });
  for (const v of s.squads) if (v.engine && v.side !== a.side && Math.hypot(v.engine.x - a.x1, v.engine.y - a.y1) < 20) v.engine.hp -= 60;
}

// ---------- the dead, the flag, the end ----------

function bury(s: TacState, f: Frame): void {
  let any = false;
  for (const m of s.men) {
    if (m.hp > 0) continue;
    any = true;
    if (m.hp === -1) continue; // he left the field
    const q = f.sq.get(m.q)!;
    s.lost[q.side]++;
    addFood(s, q, m.x, m.y);
    say(s, 'fall', m.x, m.y, { q: q.id, side: q.side, l: m.l, n: Math.round(m.f * 100) });
  }
  if (any) s.men = s.men.filter((m) => m.hp > 0);
}

/** Men of each side who can fight for the flag. */
export function atFlag(s: TacState): { atk: number; def: number } {
  const n = { atk: 0, def: 0 };
  const x = cx(s, s.flag);
  const y = cy(s, s.flag);
  const ok = new Map(s.squads.map((q) => [q.id, q.state === 'ok' ? q.side : null]));
  const crew = new Set(s.squads.filter((q) => q.engine).map((q) => q.id));
  for (const m of s.men) {
    const side = ok.get(m.q);
    // Crews of rams and guns do not hold a square.
    if (side && !m.l && !crew.has(m.q) && Math.hypot(m.x - x, m.y - y) < K.capture.radius * T) n[side]++;
  }
  return n;
}

function finish(s: TacState, f: Frame): void {
  if (s.asleep) wake(s, f);
  const n = atFlag(s);
  if (n.atk >= K.capture.least && n.atk > n.def * K.capture.odds) {
    if (!s.capture) { note(s, 'flag'); say(s, 'flag', cx(s, s.flag), cy(s, s.flag)); }
    s.capture++;
  } else if (s.capture > 0) s.capture = Math.max(0, s.capture - (n.def > n.atk ? 3 : 1));
  s.captureBest = Math.max(s.captureBest, s.capture);
  const sc = scenarios.get(s.id)!;
  const alive = (side: Side) => {
    let left = 0;
    let all = 0;
    for (const q of s.squads) if (q.side === side) { all += q.men0; if (q.state === 'ok') left += q.n; }
    return left > all * K.giveUp || coming(side);
  };
  const coming = (side: Side) =>    sc.events.some((e) => e.kind === 'spawn' && e.tick > s.tick && e.squads.some((q) => q.side === side));
  let end: { by: Side; why: string } | null = null;
  if (s.capture >= s.captureTicks) end = { by: 'atk', why: 'flag' };
  else if (s.beaten) {
    if (s.tick - s.beaten.at >= K.lastRun) end = { by: s.beaten.side === 'def' ? 'atk' : 'def', why: 'broken' };
  } else for (const side of ['def', 'atk'] as Side[]) if (!s.beaten && !alive(side)) {
    // The last men run; the end comes when everybody can see it.
    s.beaten = { side, at: s.tick };
    for (const q of s.squads) if (q.side === side && q.state === 'ok') { q.state = 'rout'; q.morale = 0; q.rallies = 99; }
    say(s, 'beaten', cx(s, s.flag), cy(s, s.flag), { side });
  }
  else if (s.tick >= s.timeLimit && !s.capture) end = { by: 'def', why: 'time' };
  if (!end) return;
  s.phase = 'over';
  s.outcome = { win: end.by === s.player, why: end.why };
  say(s, 'over', 0, 0);
}

/** Night: the garrison sleeps until it hears a fight or a sentry sees someone. */
function wake(s: TacState, f: Frame): void {
  if (s.alarm) {
    if (s.tick - s.alarm >= 60) s.asleep = false;
    return;
  }
  const fight = s.lost.def > 0 || Object.keys(s.open).some((t) => gateOpen(s, +t));
  const seen = s.squads.some((q) => q.side === 'def' && q.l && s.squads.some((v) => v.side === 'atk' && v.state === 'ok' && !v.inside && Math.hypot(v.x - q.x, v.y - q.y) < 4.5 * T));
  if (!fight && !seen) return;
  s.alarm = s.tick;
  say(s, 'alarm', f.sq.size ? cx(s, s.flag) : 0, cy(s, s.flag));
  note(s, 'alarm');
}
