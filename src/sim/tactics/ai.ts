// Tactics mode: the computer's side. Uses the same orders as the player, looks at the field once a second.
import { TACTICS as K } from '../../config/balance';
import { canStand, cx, cy, fieldTo, gateGone, isGate, isUp, linksAt, nearestTile, outerFoot, T, tileAt } from './map';
import { atFlag, hasEngine, isGun, isHeavy, isShooter, isWaiting, makeOrder, rangeOf, reachable, setOrder } from './sim';
import type { Level, Order, Side, Squad, TacScenario, TacState } from './types';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const able = (s: TacState, side: Side): Squad[] => s.squads.filter((q) => q.side === side && q.state === 'ok');

function give(s: TacState, q: Squad, job: string, o: Order | null): void {
  if (!o || q.job === job) return;
  q.job = job;
  setOrder(s, q, o);
}
const moveTo = (s: TacState, q: Squad, x: number, y: number, l: Level = 0): Order | null => makeOrder(s, q, { x, y, l });
const attack = (foe: Squad): Order => ({ kind: 'attack', x: foe.x, y: foe.y, l: 0, foe: foe.id });

export function runAi(s: TacState, side: Side, sc: TacScenario): void {
  const field = s.depth[s.flag] === 0 && !s.tiles.some((_, t) => isUp(s, t) && s.depth[s.flag] > 0);
  if (side === 'def') {
    if (s.asleep) return;
    if (field) guardField(s);
    else guardWalls(s);
  } else if (field) attackField(s, sc);
  else storm(s, sc);
}

// ---------- defending a castle ----------

function guardWalls(s: TacState): void {
  const own = able(s, 'def');
  const foes = able(s, 'atk');
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  // What hurts most: enemies inside or on the wall, then ladders and holes about to be used.
  const threats: { x: number; y: number; l: Level; need: number; w: number; foe?: Squad; key: string }[] = [];
  for (const v of foes) {
    const t = tileAt(s, v.x, v.y);
    const near = Math.max(0, 14 * T - dist(v, flag)) / T;
    if (v.l) threats.push({ x: v.x, y: v.y, l: 1, need: v.n, w: 30 + near + v.n * 0.3, foe: v, key: `f${v.id}` });
    else if (s.depth[t] > 0) threats.push({ x: v.x, y: v.y, l: 0, need: v.n, w: 34 + near * 1.6 + v.n * 0.3, foe: v, key: `f${v.id}` });
  }
  for (const k of s.links) if (k.on && k.kind !== 'stairs' && k.kind !== 'secret' && s.links.find((v) => v.on && v.kind === k.kind && Math.abs(v.w - k.w) <= 2) === k) {
    const n = foes.filter((v) => dist(v, { x: cx(s, k.g), y: cy(s, k.g) }) < 3.5 * T).reduce((a, v) => a + v.n, 0);
    if (n) threats.push({ x: cx(s, k.w), y: cy(s, k.w), l: 1, need: n * 0.7, w: 24 + n * 0.2, key: `l${k.w}` });
  }
  for (let t = 0; t < s.tiles.length; t++) {
    const hole = s.tiles[t] === 'r' || (isGate(s, t) && (gateGone(s, t) || s.hp[t] < s.hpMax[t] * 0.45));
    if (!hole) continue;
    const p = { x: cx(s, t), y: cy(s, t) };
    const n = foes.filter((v) => dist(v, p) < 5.5 * T && !hasEngine(v.kind)).reduce((a, v) => a + v.n, 0);
    if (!n) continue;
    // Stand behind the hole, not in it.
    const back = nearestTile(s, p.x, p.y, (u) => u !== t && canStand(s, u, 'def') && !isGate(s, u) && s.tiles[u] !== 'r' && s.depth[u] > 0 && dist({ x: cx(s, u), y: cy(s, u) }, p) > T * 0.9, 4 * T);
    if (back >= 0) threats.push({ x: cx(s, back), y: cy(s, back), l: 0, need: n, w: 26 + n * 0.2, key: `h${t}` });
  }
  threats.sort((a, b) => b.w - a.w);
  const danger = threats.some((v) => v.foe && !v.l && dist(v, flag) < 6 * T) || atFlag(s).atk > 0;
  const free = own.filter((q) => !isShooter(q.kind) && !hasEngine(q.kind));
  const keeper = free.length > 1 ? free.reduce((a, q) => (dist(q.post, flag) < dist(a.post, flag) ? q : a)) : null;
  const pool = free.filter((q) => q !== keeper || danger || threats.length > free.length);
  const sent = new Set<Squad>();
  for (const v of threats) {
    let need = v.need * 0.8;
    while (need > 0) {
      let best: Squad | null = null;
      let bd = 15 * T;
      for (const q of pool) {
        if (sent.has(q)) continue;
        const d = dist(q, v) - (q.job === v.key ? 60 : 0) + (q.fighting > q.n * 0.3 && q.job !== v.key ? 200 : 0);
        if (d < bd) { bd = d; best = q; }
      }
      if (!best) break;
      sent.add(best);
      need -= best.n * (best.kind === 'knights' || best.kind === 'swords' ? 1.8 : 1);
      const o = v.foe ? attack(v.foe) : makeOrder(s, best, { x: v.x, y: v.y, l: v.l });
      if (o && (v.foe || reachable(s, best, o))) give(s, best, v.key, o);
    }
  }
  for (const q of free) if (!sent.has(q) && q.job && q.job !== 'post' && !q.fighting) {
    const o = moveTo(s, q, q.post.x, q.post.y, q.post.l && isUp(s, tileAt(s, q.post.x, q.post.y)) ? 1 : 0);
    if (o && reachable(s, q, o)) give(s, q, 'post', o);
  }
  // Shooters whose wall fell, or who were chased away, go to the nearest quiet wall.
  for (const q of own) if (isShooter(q.kind) && !q.l && q.post.l && !q.fighting && (q.arrived || isWaiting(q)) && s.tick % 50 < 10) {
    const t = nearestTile(s, q.x, q.y, (u) => isUp(s, u) && !isGate(s, u) && foes.every((v) => dist(v, { x: cx(s, u), y: cy(s, u) }) > 2 * T) && own.every((v) => v === q || dist(v, { x: cx(s, u), y: cy(s, u) }) > 2 * T));
    const o = t >= 0 ? makeOrder(s, q, { x: cx(s, t), y: cy(s, t), l: 1 }) : null;
    if (o && reachable(s, q, o)) give(s, q, `w${t}`, o);
  }
  if (danger) for (const q of own) if (isShooter(q.kind) && !q.l && q.order.kind !== 'attack' && !q.fighting) {
    const foe = foes.filter((v) => dist(v, flag) < 7 * T)[0];
    if (foe) give(s, q, `f${foe.id}`, attack(foe));
  }
}

// ---------- storming a castle ----------

/** Outer wall tiles where ladders can stand, scored for one squad. */
function ladderSpot(s: TacState, q: Squad, taken: number[]): number {
  const field = fieldTo(s, tileAt(s, q.x, q.y), 'atk', q.kind === 'tower');
  const guards = able(s, 'def').filter((v) => v.l);
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  let best = -1;
  let bs = Infinity;
  for (let t = 0; t < s.tiles.length; t++) {
    if (!isUp(s, t) || s.tiles[t] === 'G' || s.tiles[t] === 'O') continue;
    const g = outerFoot(s, t, q.kind === 'tower');
    if (g < 0 || !(field[g] < Infinity) || linksAt(s, t, 1).some((k) => s.links[k].kind !== 'stairs')) continue;
    const p = { x: cx(s, t), y: cy(s, t) };
    if (taken.some((u) => dist({ x: cx(s, u), y: cy(s, u) }, p) < 4 * T)) continue;
    const near = guards.reduce((a, v) => a + (dist(v, p) < 4.5 * T ? v.n : 0), 0);
    const score = field[g] + (dist(p, flag) / T) * 0.8 + near * 0.45;
    if (score < bs) { bs = score; best = t; }
  }
  return best;
}

/** The longest the storm waits for the guns. */
const STORM_WAIT = 700;

function storm(s: TacState, sc: TacScenario): void {
  const own = able(s, 'atk');
  const foes = able(s, 'def');
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  // Guns first: the storm starts once there is a hole, or when waiting any longer makes no sense.
  const guns = own.some((q) => isGun(q.kind) && q.engine);
  const opened = s.tiles.includes('r') || s.tiles.some((_, t) => isGate(s, t) && gateGone(s, t));
  const go = s.tick >= sc.stormAfter && (!guns || opened || s.tick > sc.stormAfter + STORM_WAIT);
  const taken = own.filter((q) => (q.kind === 'ladders' || q.kind === 'tower') && q.order.kind === 'siege').map((q) => q.order.tile!);
  const gates = s.tiles.map((_, t) => t).filter((t) => isGate(s, t) && !gateGone(s, t));
  for (const q of own) {
    const field = fieldTo(s, tileAt(s, q.x, q.y) + (q.l ? s.tiles.length : 0), 'atk', isHeavy(q.kind));
    // Nobody waits for the storm under fire from the walls.
    if (!go && !isGun(q.kind) && !q.job && underFire(s, q.x, q.y, foes)) {
      const t = nearestTile(s, q.x, q.y, (u) => canStand(s, u, 'atk', isHeavy(q.kind)) && field[u] < Infinity && !underFire(s, cx(s, u), cy(s, u), foes)
        && own.every((v) => v === q || Math.hypot(v.order.x - cx(s, u), v.order.y - cy(s, u)) > 2.5 * T));
      if (t >= 0) { give(s, q, 'back', moveTo(s, q, cx(s, t), cy(s, t))); continue; }
    }
    const inside = q.l || s.depth[tileAt(s, q.x, q.y)] > 0;
    if (q.kind === 'ram') {
      if (!go || (q.order.kind === 'siege' && q.job.startsWith('r'))) continue;
      const t = gates.filter((g) => { const u = outerFoot(s, g, true); return u >= 0 && field[u] < Infinity; }).sort((a, b) => field[outerFoot(s, a, true)] - field[outerFoot(s, b, true)])[0];
      if (t != null) give(s, q, `r${t}`, { kind: 'siege', x: cx(s, t), y: cy(s, t), l: 0, tile: t });
      continue;
    }
    if (isGun(q.kind)) {
      if (q.order.kind === 'siege') continue;
      const t = gunTarget(s, q);
      if (t >= 0) give(s, q, `g${t}`, { kind: 'siege', x: cx(s, t), y: cy(s, t), l: 0, tile: t });
      else if (q.job !== 'fire' + q.aim && q.aim >= 0) q.job = 'fire' + q.aim;
      continue;
    }
    if ((q.kind === 'ladders' || q.kind === 'tower') && !inside) {
      if (q.order.kind === 'siege' || (q.kind === 'tower' && !q.engine)) { if (q.engine || q.kind === 'ladders') continue; }
      // Up his own ladders if they stand, otherwise raise new ones.
      if (q.kind === 'ladders' && q.order.l === 1 && !isWaiting(q)) continue;
      if (!go) continue;
      const t = ladderSpot(s, q, taken);
      if (t >= 0) {
        taken.push(t);
        q.job = '';
        give(s, q, `s${t}`, { kind: 'siege', x: cx(s, t), y: cy(s, t), l: 0, tile: t });
        continue;
      }
    }
    if (isShooter(q.kind)) {
      if (q.order.kind === 'attack' && s.tick % 100 > 10) continue;
      const v = foes.filter((e) => e.l || s.depth[tileAt(s, e.x, e.y)] === s.depth[tileAt(s, q.x, q.y)]).sort((a, b) => dist(a, q) - dist(b, q))[0];
      if (v && go && dist(v, q) > rangeOf(s, q) * 0.9) give(s, q, `a${v.id}`, attack(v));
      else if (!v && go) give(s, q, 'in', moveTo(s, q, flag.x, flag.y + T));
      continue;
    }
    // Foot and horse: wait out of bowshot until there is a way in, then go for the flag and whoever stands in the way.
    const open = fieldTo(s, s.flag, 'atk');
    const here = tileAt(s, q.x, q.y) + (q.l ? s.tiles.length : 0);
    if (open[here] < Infinity) {
      const near = foes.filter((v) => dist(v, q) < 3.6 * T && v.l === q.l).sort((a, b) => dist(a, q) - dist(b, q))[0];
      if (near && dist(q, flag) > 2 * T && q.fighting < 3) give(s, q, `f${near.id}`, attack(near));
      else if (!near || q.order.kind === 'hold') give(s, q, near ? `flag${s.tick}` : 'flag', moveTo(s, q, flag.x, flag.y));
      continue;
    }
    if (q.l) {
      // On the wall with no way down: fight along it.
      const v = foes.filter((e) => e.l).sort((a, b) => dist(a, q) - dist(b, q))[0];
      if (v) give(s, q, `f${v.id}`, attack(v));
      continue;
    }
    // Nothing opened for a long time: axes on the nearest gate.
    const late = go && !own.some((v) => v.kind === 'ram' || v.kind === 'ladders' || isGun(v.kind) || (v.kind === 'tower' && v.engine));
    if (late && gates.length) {
      const t = gates.map((g) => [g, field[outerFoot(s, g)] ?? Infinity]).filter((v) => v[1] < Infinity).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (t != null) give(s, q, `x${t}`, { kind: 'siege', x: cx(s, t), y: cy(s, t), l: 0, tile: t });
      continue;
    }
    if ((!q.job || q.job === 'back') && go) {
      // Close up behind the engines, out of bowshot.
      const t = nearestTile(s, q.x, q.y, (u) => canStand(s, u, 'atk') && field[u] < Infinity && nearWall(s, u) > 9 * T && nearWall(s, u) < 11.5 * T);
      if (t >= 0) give(s, q, 'stage', moveTo(s, q, cx(s, t), cy(s, t)));
    }
  }
}

const underFire = (s: TacState, x: number, y: number, foes: Squad[]): boolean => foes.some((v) => isShooter(v.kind) && Math.hypot(v.x - x, v.y - y) < rangeOf(s, v) + T);

function nearWall(s: TacState, u: number): number {
  let d = Infinity;
  for (let t = 0; t < s.tiles.length; t++) if (isUp(s, t)) d = Math.min(d, Math.hypot(cx(s, t) - cx(s, u), cy(s, t) - cy(s, u)));
  return d;
}

/** Guns look for the wall that opens the shortest way to the flag; two guns work on the same hole. */
function gunTarget(s: TacState, q: Squad): number {
  const mates = s.squads.filter((v) => v !== q && v.side === q.side && isGun(v.kind) && v.order.kind === 'siege' && v.state === 'ok');
  const E = K.engines[q.kind as 'catapult' | 'cannon'];
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  const holes = s.tiles.filter((c) => c === 'r').length;
  if (holes >= 5) return -1;
  let best = -1;
  let bs = Infinity;
  for (let t = 0; t < s.tiles.length; t++) {
    if (!isUp(s, t) || s.tiles[t] === 'O' || (isGate(s, t) && gateGone(s, t))) continue;
    const foot = outerFoot(s, t);
    if (foot < 0) continue;
    const p = { x: cx(s, t), y: cy(s, t) };
    const mate = mates.some((v) => v.order.tile === t);
    // Skip walls next to a hole: one more way in is worth more than a wider one.
    const beside = s.tiles.some((c, u) => c === 'r' && Math.hypot(cx(s, u) - p.x, cy(s, u) - p.y) < 3 * T);
    const score = dist(p, q) * 0.7 + dist(p, flag) * 0.6 + (dist(p, q) < E.min ? 500 : 0) + s.depth[foot] * 60 + (beside ? 160 : 0) - (mate ? 130 : 0) + s.hp[t] * 0.1;
    if (score < bs) { bs = score; best = t; }
  }
  return best;
}

// ---------- open field ----------

function attackField(s: TacState, sc: TacScenario): void {
  const own = able(s, 'atk');
  const foes = able(s, 'def');
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  if (s.tick < sc.stormAfter && !own.some((q) => foes.some((v) => dist(q, v) < 7 * T))) return;
  const line = own.filter((q) => !isShooter(q.kind) && q.kind !== 'knights');
  // The line keeps together: nobody runs far ahead of the slowest third.
  const ds = line.map((q) => dist(q, flag)).sort((a, b) => b - a);
  const pace = ds.length ? ds[Math.floor(ds.length / 4)] : 0;
  own.forEach((q, i) => {
    const near = foes.filter((v) => !(isShooter(v.kind) && q.kind !== 'knights')).sort((a, b) => dist(a, q) - dist(b, q))[0] ?? foes.sort((a, b) => dist(a, q) - dist(b, q))[0];
    if (!near) return give(s, q, 'flag', moveTo(s, q, flag.x, flag.y));
    if (isShooter(q.kind)) {
      if (dist(near, q) < rangeOf(s, q) + 2 * T) return give(s, q, `a${near.id}`, attack(near));
      const lead = line.length ? line.reduce((a, v) => (dist(v, q) < dist(a, q) ? v : a)) : null;
      if (!lead) return give(s, q, `a${near.id}`, attack(near));
      const a = Math.atan2(flag.y - lead.y, flag.x - lead.x);
      return give(s, q, `b${Math.floor(s.tick / 40)}`, moveTo(s, q, lead.x - Math.cos(a) * 2.4 * T, lead.y - Math.sin(a) * 2.4 * T));
    }
    if (q.kind === 'knights') {
      // Horsemen look for shooters and for squads already busy, never for standing spears.
      const prey = foes.filter((v) => v.kind !== 'spearmen').sort((a, b) => score(a) - score(b))[0] ?? near;
      function score(v: Squad): number { return dist(v, q) - (isShooter(v.kind) ? 160 : 0) - (v.fighting ? 70 : 0); }
      if (dist(q, flag) < pace + 5 * T || dist(prey, q) < 9 * T) return give(s, q, `f${prey.id}`, attack(prey));
      return give(s, q, `w${Math.floor(s.tick / 60)}`, moveTo(s, q, q.x + (flag.x - q.x) * 0.12, q.y));
    }
    if (dist(near, q) < 7 * T) return give(s, q, `f${near.id}`, attack(near));
    if (dist(q, flag) < pace - 2 * T) return;
    const k = Math.min(1, (4 * T) / dist(q, flag));
    const off = ((i % 5) - 2) * 1.2 * T;
    give(s, q, `m${Math.floor(s.tick / 40)}`, moveTo(s, q, q.x + (flag.x - q.x) * k, q.y + (flag.y + off - q.y) * k));
  });
}

function guardField(s: TacState): void {
  const own = able(s, 'def');
  const foes = able(s, 'atk');
  const flag = { x: cx(s, s.flag), y: cy(s, s.flag) };
  for (const q of own) {
    const reach = q.kind === 'knights' ? 11 * T : isShooter(q.kind) ? rangeOf(s, q) : 6 * T;
    const prey = foes.filter((v) => dist(v, q.post) < reach || dist(v, flag) < 5 * T)
      .sort((a, b) => dist(a, q) - (q.kind === 'knights' && a.kind !== 'spearmen' ? 90 : 0) - dist(b, q) + (q.kind === 'knights' && b.kind !== 'spearmen' ? 90 : 0))[0];
    if (prey) {
      if (!isShooter(q.kind)) give(s, q, `f${prey.id}`, attack(prey));
    } else if (q.job && q.job !== 'post' && !q.fighting) give(s, q, 'post', moveTo(s, q, q.post.x, q.post.y));
  }
}
