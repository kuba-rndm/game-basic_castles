// Tactics mode: ground, walls, stairs and ladders, and the way finding over both levels.
import { TACTICS as K } from '../../config/balance';
import type { Level, Link, Side, TacState } from './types';

export const T = K.tile;
const FOREVER = 999999;

export const tileAt = (s: TacState, x: number, y: number): number => {
  const tx = Math.floor(x / T);
  const ty = Math.floor(y / T);
  return tx < 0 || ty < 0 || tx >= s.w || ty >= s.h ? -1 : ty * s.w + tx;
};
export const cx = (s: TacState, t: number): number => (t % s.w) * T + T / 2;
export const cy = (s: TacState, t: number): number => Math.floor(t / s.w) * T + T / 2;

const isWallChar = (c: string): boolean => c === '#' || c === 'O' || c === 'G' || c === 'L';

/** A standing wall, tower or gatehouse: men can walk on its top. */
export const isUp = (s: TacState, t: number): boolean => t >= 0 && isWallChar(s.tiles[t]);
export const isGate = (s: TacState, t: number): boolean => t >= 0 && s.tiles[t] === 'G';
export const gateOpen = (s: TacState, t: number): boolean => (s.open[t] ?? 0) > 0;
export const gateGone = (s: TacState, t: number): boolean => (s.open[t] ?? 0) >= FOREVER / 2;
export const throwOpen = (s: TacState, t: number): void => {
  s.open[t] = FOREVER;
  s.version++;
};

export const stakesAt = (s: TacState, t: number, foeOf?: Side): boolean =>
  s.works.some((w) => w.kind === 'stakes' && w.tile === t && w.hp > 0 && (!foeOf || w.side !== foeOf));

/** Can a man (or an engine) of this side stand on the ground of this tile? */
export function canStand(s: TacState, t: number, side: Side, engine = false): boolean {
  if (t < 0) return false;
  const c = s.tiles[t];
  if (c === '#' || c === 'O' || c === 'L' || c === 'H' || c === '~' || c === '^') return false;
  if (c === 'G') return gateGone(s, t) || (!engine && (side === 'def' || gateOpen(s, t)));
  if (engine && (c === 'T' || c === 'r')) return false;
  if (s.works.length && stakesAt(s, t, engine ? undefined : side)) return false;
  return true;
}

export const canBe = (s: TacState, t: number, l: Level, side: Side, engine = false): boolean => (l ? isUp(s, t) : canStand(s, t, side, engine));

export function groundSpeed(s: TacState, t: number): number {
  const g = K.ground;
  switch (t < 0 ? '.' : s.tiles[t]) {
    case ',': return g.rough;
    case 'T': return g.trees;
    case 'h': return g.hill;
    case 'm': return g.marsh;
    case '%': return g.ford;
    case 'r': return g.rubble;
    case '=': return g.road;
    default: return 1;
  }
}

export const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export function near4(s: { w: number; h: number }, t: number): number[] {
  const x = t % s.w;
  const y = Math.floor(t / s.w);
  const out: number[] = [];
  for (const [dx, dy] of N4) {
    const a = x + dx;
    const b = y + dy;
    if (a >= 0 && b >= 0 && a < s.w && b < s.h) out.push(b * s.w + a);
  }
  return out;
}

/**
 * How many walls lie between the attackers and each tile. Regions are bounded by walls only, so water, houses and
 * cliffs belong to the region around them.
 */
export function computeDepth(s: { w: number; h: number; tiles: string[] }, starts: number[]): number[] {
  const n = s.w * s.h;
  const region = new Array<number>(n).fill(-1);
  let count = 0;
  for (let i = 0; i < n; i++) {
    if (region[i] >= 0 || isWallChar(s.tiles[i])) continue;
    const todo = [i];
    region[i] = count;
    while (todo.length) for (const u of near4(s, todo.pop()!)) if (region[u] < 0 && !isWallChar(s.tiles[u])) { region[u] = count; todo.push(u); }
    count++;
  }
  // Two regions are neighbours when one wall tile touches both.
  const links = Array.from({ length: count }, () => new Set<number>());
  for (let i = 0; i < n; i++) if (isWallChar(s.tiles[i])) {
    const rs = near4(s, i).map((u) => region[u]).filter((r) => r >= 0);
    for (const a of rs) for (const b of rs) if (a !== b) links[a].add(b);
  }
  const depth = new Array<number>(count).fill(-1);
  let ring = [...new Set(starts.map((t) => region[t]).filter((r) => r >= 0))];
  for (let d = 0; ring.length; d++) {
    for (const r of ring) depth[r] = d;
    ring = [...new Set(ring.flatMap((r) => [...links[r]]))].filter((r) => depth[r] < 0);
  }
  return region.map((r) => (r < 0 ? -1 : Math.max(0, depth[r])));
}

/** Ground in front of a wall tile, on the side the attackers come from (lowest depth). */
export function outerFoot(s: TacState, w: number, engine = false): number {
  let best = -1;
  for (const u of near4(s, w)) if (canStand(s, u, 'atk', engine) && s.depth[u] >= 0 && !isGate(s, u) && (best < 0 || s.depth[u] < s.depth[best])) best = u;
  return best;
}

/** Wooden stairs on the inner side of every wall, a few tiles apart. */
export function placeStairs(s: TacState): Link[] {
  const out: Link[] = [];
  const comp = new Map<number, number>();
  let c = 0;
  for (let i = 0; i < s.tiles.length; i++) if (isUp(s, i) && !comp.has(i)) {
    const todo = [i];
    comp.set(i, c);
    while (todo.length) for (const u of near4(s, todo.pop()!)) if (isUp(s, u) && !comp.has(u)) { comp.set(u, c); todo.push(u); }
    c++;
  }
  const flagD = (t: number) => Math.hypot(cx(s, t) - cx(s, s.flag), cy(s, t) - cy(s, s.flag));
  const free = (t: number) => canStand(s, t, 'atk') && s.tiles[t] !== 'G';
  for (let w = 0; w < s.tiles.length; w++) {
    if (!isUp(s, w) || s.tiles[w] === 'G' || s.tiles[w] === 'O') continue;
    const sides = near4(s, w).filter((u) => free(u));
    if (!sides.length) continue;
    const g = sides.sort((a, b) => s.depth[b] - s.depth[a] || flagD(a) - flagD(b))[0];
    const outer = near4(s, w).filter((u) => !isUp(s, u) && u !== g).map((u) => s.depth[u]);
    if (s.depth[g] <= 0 || outer.some((d) => d > s.depth[g])) continue;
    if (near4(s, w).some((u) => isGate(s, u)) || s.tiles[g] === 'F') continue;
    if (out.some((k) => comp.get(k.w) === comp.get(w) && Math.hypot((k.w % s.w) - (w % s.w), Math.floor(k.w / s.w) - Math.floor(w / s.w)) < 5)) continue;
    out.push({ kind: 'stairs', g, w, hp: 1, ready: 0, last: -99, on: true });
  }
  return out;
}

// ---------- ways: distance to a goal over ground, wall tops, stairs and ladders ----------

interface Cache {
  version: number;
  fields: Map<string, Float32Array>;
  byG: Map<number, number[]>;
  byW: Map<number, number[]>;
}
const caches = new WeakMap<TacState, Cache>();

function cacheOf(s: TacState): Cache {
  let c = caches.get(s);
  if (!c || c.version !== s.version) {
    c = { version: s.version, fields: new Map(), byG: new Map(), byW: new Map() };
    s.links.forEach((k, i) => {
      if (!k.on) return;
      c!.byG.set(k.g, [...(c!.byG.get(k.g) ?? []), i]);
      c!.byW.set(k.w, [...(c!.byW.get(k.w) ?? []), i]);
    });
    caches.set(s, c);
  }
  return c;
}

export const linkFor = (k: Link, side: Side): boolean => k.on && (k.kind === 'stairs' || side === 'atk');
/** Links that start at this ground tile (l = 0) or this wall tile (l = 1). */
export const linksAt = (s: TacState, t: number, l: Level): number[] => (l ? cacheOf(s).byW : cacheOf(s).byG).get(t) ?? [];

/** Distance (in tiles of open ground) from every node to the goal; node = level * tiles + tile. */
export function fieldTo(s: TacState, goal: number, side: Side, engine = false): Float32Array {
  const c = cacheOf(s);
  const key = `${goal}${side}${engine ? 'e' : ''}`;
  const had = c.fields.get(key);
  if (had) return had;
  if (c.fields.size > 90) c.fields.delete(c.fields.keys().next().value!);
  const n = s.tiles.length;
  const dist = new Float32Array(n * 2).fill(Infinity);
  const heap: number[] = [];
  const keyOf: number[] = [];
  const push = (node: number, d: number) => {
    d = Math.fround(d);
    if (d >= dist[node]) return;
    dist[node] = d;
    let i = heap.length;
    heap.push(node);
    keyOf.push(d);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keyOf[p] <= keyOf[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      [keyOf[p], keyOf[i]] = [keyOf[i], keyOf[p]];
      i = p;
    }
  };
  // Enemy stakes can be hacked through, so a way over them exists, only an expensive one.
  // Attackers do not plan a way through a gate the garrison opened only for a moment.
  const shut = (t: number) => side === 'atk' && isGate(s, t) && !gateGone(s, t);
  const walk = (t: number) => (canStand(s, t, side, engine) && !shut(t)) || (!engine && s.works.length > 0 && stakesAt(s, t, side));
  const cost = (t: number) => (s.works.length && stakesAt(s, t, side) ? 9 : 1 / groundSpeed(s, t));
  push(goal, 0);
  while (heap.length) {
    const node = heap[0];
    const d = keyOf[0];
    const last = heap.pop()!;
    const lk = keyOf.pop()!;
    if (heap.length) {
      heap[0] = last;
      keyOf[0] = lk;
      let i = 0;
      for (;;) {
        const a = i * 2 + 1;
        const b = a + 1;
        let m = i;
        if (a < heap.length && keyOf[a] < keyOf[m]) m = a;
        if (b < heap.length && keyOf[b] < keyOf[m]) m = b;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        [keyOf[m], keyOf[i]] = [keyOf[i], keyOf[m]];
        i = m;
      }
    }
    if (d > dist[node]) continue;
    const l = node >= n ? 1 : 0;
    const t = node - l * n;
    const x = t % s.w;
    const y = Math.floor(t / s.w);
    if (l) {
      for (const u of near4(s, t)) if (isUp(s, u)) push(n + u, d + 1);
    } else {
      const c0 = cost(t);
      for (const [dx, dy] of N8) {
        const a = x + dx;
        const b = y + dy;
        if (a < 0 || b < 0 || a >= s.w || b >= s.h) continue;
        const u = b * s.w + a;
        if (!walk(u)) continue;
        if (dx && dy && (!walk(y * s.w + a) || !walk(b * s.w + x))) continue;
        push(u, d + (dx && dy ? 1.414 : 1) * (c0 + cost(u)) * 0.5);
      }
    }
    if (!engine) for (const i of linksAt(s, t, l as Level)) {
      const k = s.links[i];
      if (linkFor(k, side)) push(l ? k.g : n + k.w, d + (k.kind === 'stairs' ? 1.5 : k.kind === 'tower' ? 3 : 5));
    }
  }
  c.fields.set(key, dist);
  return dist;
}

/** Straight walk without touching anything solid (samples along a corridor as wide as a man). */
export function clearWalk(s: TacState, x0: number, y0: number, x1: number, y1: number, l: Level, side: Side, engine = false): boolean {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.ceil(d / 6);
  if (!n) return true;
  const px = (-(y1 - y0) / d) * 3;
  const py = ((x1 - x0) / d) * 3;
  let last = -1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = y0 + ((y1 - y0) * i) / n;
    for (const k of [-1, 1]) {
      const t = tileAt(s, x + px * k, y + py * k);
      if (t === last) continue;
      if (!canBe(s, t, l, side, engine)) return false;
      last = t;
    }
  }
  return true;
}

/** Can a shooter see the target? From the ground, walls and houses are in the way; from a wall nothing is. */
export function sees(s: TacState, x0: number, y0: number, l0: Level, x1: number, y1: number, l1: Level): boolean {
  if (l0 || l1) return true;
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10);
  for (let i = 1; i < n; i++) {
    const t = tileAt(s, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    if (t < 0) continue;
    const c = s.tiles[t];
    if (c === 'H' || (isUp(s, t) && !(c === 'G' && gateGone(s, t)))) return false;
  }
  return true;
}

/** Nearest tile to a point that passes the test (spiral by distance). */
export function nearestTile(s: TacState, x: number, y: number, ok: (t: number) => boolean, max = 9999): number {
  let best = -1;
  let bd = max;
  for (let t = 0; t < s.tiles.length; t++) {
    const d = Math.hypot(cx(s, t) - x, cy(s, t) - y);
    if (d < bd && ok(t)) {
      bd = d;
      best = t;
    }
  }
  return best;
}
