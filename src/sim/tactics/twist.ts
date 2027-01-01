// What makes the campaign versions play differently. One of three rules can be added to a battle:
//   ink    the player draws on the map: on land a thicket only his men walk through, on water a bridge; it dries up
//   light  a sunbeam the player moves: in it his men fight better and the enemy loses courage
//   feast  the fallen are food: a squad resting among fallen enemies gets its men back
import { TACTICS as K } from '../../config/balance';
import { nextFloat } from '../rng';
import { cx, cy, isUp, T, tileAt } from './map';
import type { Side, Squad, TacState, Twist, TwistName } from './types';

export function newTwist(s: TacState, k: TwistName): Twist {
  if (k === 'ink') return { k, left: K.twist.ink.pot, bridges: [] };
  if (k === 'feast') return { k, food: [], eaten: {} };
  const own = s.squads.filter((q) => q.side === s.player);
  const x = own.length ? own.reduce((a, q) => a + q.x, 0) / own.length : cx(s, s.flag);
  const y = own.length ? own.reduce((a, q) => a + q.y, 0) / own.length : cy(s, s.flag);
  return { k, x, y, tx: x, ty: y };
}

/** One touch of the pen. */
export function drawInk(s: TacState, x: number, y: number): 'ok' | 'no' | 'poor' {
  const w = s.tw;
  const t = tileAt(s, x, y);
  if (w?.k !== 'ink' || s.phase !== 'play' || t < 0 || t === s.flag) return 'no';
  const until = s.tick + K.twist.ink.lasts;
  const c = s.tiles[t];
  if (s.works.some((v) => v.tile === t) || w.bridges.some((b) => b.t === t)) return 'no';
  const water = c === '~';
  if (!water && !'.,=+hrm%T'.includes(c)) return 'no';
  // Nobody gets a thicket grown under his feet.
  if (!water && s.men.some((m) => !m.l && tileAt(s, m.x, m.y) === t && s.squads.find((q) => q.id === m.q)!.side !== s.player)) return 'no';
  if (w.left < 1) return 'poor';
  w.left--;
  if (water) { s.tiles[t] = '='; w.bridges.push({ t, until }); } else s.works.push({ kind: 'stakes', tile: t, side: s.player, hp: K.twist.ink.hp, seen: true, until });
  s.version++;
  return 'ok';
}

export function aimLight(s: TacState, x: number, y: number): 'ok' | 'no' {
  const w = s.tw;
  if (w?.k !== 'light' || s.phase === 'over') return 'no';
  w.tx = Math.max(0, Math.min(s.w * T, x));
  w.ty = Math.max(0, Math.min(s.h * T, y));
  if (s.phase === 'deploy') { w.x = w.tx; w.y = w.ty; }
  return 'ok';
}

const inLight = (s: TacState, x: number, y: number): boolean => s.tw?.k === 'light' && Math.hypot(x - s.tw.x, y - s.tw.y) < K.twist.light.radius * T;
/** Blows and shots of the player's men standing in the light are harder. */
export const litBonus = (s: TacState, side: Side, x: number, y: number): number => (side === s.player && inLight(s, x, y) ? K.twist.light.blow : 1);

export function addFood(s: TacState, q: Squad, x: number, y: number): void {
  if (s.tw?.k === 'feast') s.tw.food.push({ x: Math.round(x), y: Math.round(y), side: q.side, kind: q.kind });
}

export function twistTick(s: TacState): void {
  const w = s.tw;
  if (!w) return;
  if (w.k === 'ink') {
    const I = K.twist.ink;
    if (s.tick % I.refill === 0) w.left = Math.min(I.pot, w.left + 1);
    const dry = s.works.filter((v) => v.until && v.until <= s.tick);
    if (dry.length) { s.works = s.works.filter((v) => !dry.includes(v)); s.version++; }
    // A bridge waits until the last man is off it.
    const old = w.bridges.filter((b) => b.until <= s.tick && !s.men.some((m) => tileAt(s, m.x, m.y) === b.t));
    if (old.length) {
      for (const b of old) s.tiles[b.t] = '~';
      w.bridges = w.bridges.filter((b) => !old.includes(b));
      s.version++;
    }
  } else if (w.k === 'light') {
    const L = K.twist.light;
    const d = Math.hypot(w.tx - w.x, w.ty - w.y);
    const v = Math.min(1, L.speed / Math.max(d, 0.001));
    w.x += (w.tx - w.x) * v;
    w.y += (w.ty - w.y) * v;
    for (const q of s.squads) if (q.state === 'ok' && inLight(s, q.x, q.y)) q.morale = q.side === s.player ? Math.min(q.moraleMax, q.morale + L.cheer) : q.morale - L.fear;
  } else if (s.tick % K.twist.feast.every === 0) {
    const F = K.twist.feast;
    for (const q of s.squads) {
      if (q.state !== 'ok' || q.engine || q.fighting || q.n >= q.men0) continue;
      const near = w.food.findIndex((f) => f.side !== q.side && Math.hypot(f.x - q.x, f.y - q.y) < F.reach * T);
      if (near < 0) continue;
      const [f] = w.food.splice(near, 1);
      const n = (w.eaten[q.id] ?? 0) + 1;
      s.ev.push({ k: 'eat', x: f.x, y: f.y, q: q.id, side: q.side, n: n >= F.portion ? 1 : 0 });
      w.eaten[q.id] = n % F.portion;
      if (n < F.portion) continue;
      const mate = s.men.find((m) => m.q === q.id && !isUp(s, tileAt(s, m.x, m.y)));
      if (!mate) continue;
      s.men.push({ ...mate, id: s.nextMan++, x: mate.x + 3, hp: K.units[q.kind].hp * (0.9 + nextFloat(s.rng) * 0.2), cd: 6, tg: -1, run: 0, act: -99, down: 0, mv: 0, wt: 0 });
      s.lost[q.side] = Math.max(0, s.lost[q.side] - 1);
    }
  }
}
