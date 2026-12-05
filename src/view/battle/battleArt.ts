// Battle art in the procedural G5 pixel style: map tiles (top-down with baked shadows), squads as little
// formations of pixel soldiers, missiles and fire. Everything is drawn at art resolution (16 px per tile)
// and scaled up by CSS with nearest-neighbour sampling.

import { battleById } from '../../config/battles';
import { DOOR, GOLD, LORD, R, SKIN } from '../procgen/palette';
import { dith, pick, Px, rng, vnoise, type RGB } from '../procgen/pixel';

const noiseRaw = vnoise(7, 22);
const noise = (x: number, y: number) => noiseRaw(x, y) - 0.5;
import { createBattle, men, Tile, type BattleState, type Fx, type Squad } from '../../sim/battle/battle';
import { BATTLE } from '../../config/balance';

export const TS = 16;

const FRIEND: RGB[] = [[28, 40, 92], [44, 72, 150], [63, 111, 196], [120, 160, 230], [200, 220, 250]];
const FOE: RGB[] = [[70, 24, 40], [139, 47, 70], [198, 64, 63], [236, 106, 69], [255, 170, 120]];

// ---------- map ----------
/** Connected blocks of house tiles, so each block gets one roof with a ridge along its long side. */
function houseBlocks(s: BattleState): Map<number, { id: number; x0: number; y0: number; w: number; h: number; horiz: boolean }> {
  const out = new Map<number, { id: number; x0: number; y0: number; w: number; h: number; horiz: boolean }>();
  let id = 0;
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== Tile.House || out.has(i)) continue;
    const stack = [i];
    const cells: number[] = [];
    const seen = new Set<number>([i]);
    while (stack.length) {
      const c = stack.pop()!;
      cells.push(c);
      const x = c % s.w;
      const y = Math.floor(c / s.w);
      for (const n of [x > 0 ? c - 1 : -1, x < s.w - 1 ? c + 1 : -1, c - s.w, c + s.w])
        if (n >= 0 && n < s.tiles.length && !seen.has(n) && s.tiles[n] === Tile.House) { seen.add(n); stack.push(n); }
    }
    const xs = cells.map((c) => c % s.w);
    const ys = cells.map((c) => Math.floor(c / s.w));
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const w = Math.max(...xs) - x0 + 1;
    const h = Math.max(...ys) - y0 + 1;
    const b = { id: id++ * 3 + x0 + y0, x0, y0, w, h, horiz: w >= h };
    for (const c of cells) out.set(c, b);
  }
  return out;
}

export function renderMap(s: BattleState): HTMLCanvasElement {
  const g = new Px(s.w * TS, s.h * TS);
  const blocks = houseBlocks(s);
  const t = (x: number, y: number) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : s.tiles[y * s.w + x]);
  const isWall = (v: number) => v === Tile.Wall || v === Tile.Tower || v === Tile.Gate || v === Tile.BrokenGate || v === Tile.Hidden;
  for (let ty = 0; ty < s.h; ty++)
    for (let tx = 0; tx < s.w; tx++) {
      const v = t(tx, ty);
      const r = rng(`bt${tx},${ty}`);
      const ox = tx * TS;
      const oy = ty * TS;
      const each = (f: (x: number, y: number) => RGB | null) => {
        for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) g.set(ox + x, oy + y, f(ox + x, oy + y));
      };
      const grass = (x: number, y: number) => pick(R.grass[1], 0.5 + noise(x, y) * 0.22 + (r() - 0.5) * 0.1, x, y);
      switch (v) {
        case Tile.Grass:
          each(grass);
          if (r() < 0.3) g.set(ox + 3 + Math.floor(r() * 10), oy + 3 + Math.floor(r() * 10), R.grass[1][6]);
          break;
        case Tile.Rough:
          each((x, y) => (dith(x, y, 0.45) ? pick(R.soil, 0.45 + (r() - 0.5) * 0.2, x, y) : grass(x, y)));
          break;
        case Tile.Trees:
          each(grass);
          canopy(g, ox + 8, oy + 8, 7, r);
          break;
        case Tile.Road:
        case Tile.Court:
        case Tile.Flag:
          each((x, y) => {
            if (v === Tile.Road) return pick(R.path, 0.5 + (r() - 0.5) * 0.15, x, y);
            const cob = (x % 4 === 0) !== (y % 4 === 0);
            return pick(R.stone, cob ? 0.55 : 0.72 + (r() - 0.5) * 0.1, x, y);
          });
          break;
        case Tile.Water:
          each((x, y) => pick(R.water, 0.35 + Math.sin(x * 0.5 + y * 0.9) * 0.06 + ((x * 3 + y * 7) % 23 === 0 ? 0.4 : 0), x, y));
          break;
        case Tile.House: {
          const b = blocks.get(ty * s.w + tx)!;
          const roofR = [R.red, R.slate, R.thatch, R.red, R.wood][b.id % 5];
          each((x, y) => {
            const lx = x - b.x0 * TS;
            const ly = y - b.y0 * TS;
            const along = b.horiz ? ly : lx;
            const span = (b.horiz ? b.h : b.w) * TS;
            const mid = span / 2;
            if (along < 1 || along > span - 2) return roofR[0];
            const lit = along < mid;
            const d = Math.abs(along - mid) / mid;
            const tile = (b.horiz ? lx : ly) % 4 === 0 ? -0.08 : 0;
            if (Math.abs(along - mid) < 1) return roofR[roofR.length - 1];
            return pick(roofR, (lit ? 0.78 : 0.38) - d * 0.18 + tile, x, y);
          });
          break;
        }
        case Tile.Cliff:
          // Steep rocky slope: dark strata falling away to the north.
          each((x, y) => pick(R.stone, 0.18 + ((y + Math.floor(noise(x, y) * 6)) % 5) * 0.07 + (r() - 0.5) * 0.06, x, y));
          if (r() < 0.4) canopy(g, ox + 4 + Math.floor(r() * 8), oy + 5 + Math.floor(r() * 6), 3, r);
          break;
        case Tile.Rubble:
          each((x, y) => pick(R.soil, 0.4 + (r() - 0.5) * 0.2, x, y));
          for (let k = 0; k < 9; k++) {
            const bx = ox + 1 + Math.floor(r() * 12);
            const by = oy + 1 + Math.floor(r() * 12);
            for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 3; xx++) g.set(bx + xx, by + yy, pick(R.stone, 0.85 - (xx + yy) / 6, bx + xx, by + yy));
          }
          break;
        default:
          break;
      }
      if (isWall(v)) drawWall(g, s, tx, ty, v, r);
    }
  // Long shadows of walls and houses on the ground to the south-east.
  for (let ty = 0; ty < s.h; ty++)
    for (let tx = 0; tx < s.w; tx++) {
      const v = t(tx, ty);
      const tall = v === Tile.Wall || v === Tile.Tower || v === Tile.Gate || v === Tile.House || v === Tile.Hidden;
      if (!tall) continue;
      const len = v === Tile.Tower ? 7 : v === Tile.House ? 4 : 5;
      for (let k = 1; k <= len; k++)
        for (let x = 0; x < TS; x++) {
          const px = tx * TS + x + Math.floor(k * 0.6);
          const py = (ty + 1) * TS + k - 1;
          const under = t(Math.floor(px / TS), Math.floor(py / TS));
          if (under < 0 || isWall(under) || under === Tile.House || under === Tile.Water) continue;
          if (dith(px, py, 0.75 - k * 0.06)) shade(g, px, py);
        }
    }
  return g.toCanvas(1);
}

function shade(g: Px, x: number, y: number): void {
  const c = g.get(x, y);
  if (c) g.set(x, y, [Math.round(c[0] * 0.62), Math.round(c[1] * 0.6), Math.round(c[2] * 0.75)]);
}

function canopy(g: Px, cx: number, cy: number, rad: number, r: () => number): void {
  for (let y = -rad - 1; y <= rad + 3; y++)
    for (let x = -rad - 1; x <= rad + 3; x++) if (Math.hypot(x - 2, y - 2) <= rad && dith(cx + x, cy + y, 0.7)) shade(g, cx + x, cy + y);
  for (let y = -rad; y <= rad; y++)
    for (let x = -rad; x <= rad; x++) {
      const d = Math.hypot(x, y) + (r() - 0.5) * 1.5;
      if (d > rad) continue;
      g.set(cx + x, cy + y, pick(R.leafSummer, 0.75 - (x + y) / (rad * 3) - d / (rad * 4), cx + x, cy + y));
    }
}

function drawWall(g: Px, s: BattleState, tx: number, ty: number, v: number, r: () => number): void {
  const timber = !!battleById(s.scenario)?.wood;
  // Log forts and palisades are drawn in timber, everything else in stone.
  const W = timber ? R.wood : R.stone;
  const ox = tx * TS;
  const oy = ty * TS;
  const wallAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false;
    const n = s.tiles[y * s.w + x];
    return n === Tile.Wall || n === Tile.Tower || n === Tile.Gate || n === Tile.BrokenGate || n === Tile.Hidden;
  };
  const hpShare = v === Tile.BrokenGate ? 0 : s.hp[ty * s.w + tx] / (v === Tile.Tower ? BATTLE.hp.tower : v === Tile.Gate ? BATTLE.hp.gate : BATTLE.hp.wall);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const px = ox + x;
      const py = oy + y;
      const brick = timber ? (x % 4 === 0 ? -2 : (x >> 2) % 2) : (Math.floor((x + (Math.floor(y / 4) % 2) * 3) / 6) + Math.floor(y / 4)) % 3;
      g.set(px, py, pick(W, 0.62 + brick * 0.06 - y * 0.008 + (r() - 0.5) * 0.08, px, py));
    }
  // Crenellations along edges that face away from other wall pieces.
  const edge = (dx: number, dy: number) => !wallAt(tx + dx, ty + dy);
  for (let i = 0; i < TS; i++) {
    const m = Math.floor(i / 3) % 2 === 0;
    if (edge(0, -1)) { g.set(ox + i, oy, m ? W[4] : W[1]); g.set(ox + i, oy + 1, m ? W[3] : W[1]); }
    if (edge(0, 1)) { g.set(ox + i, oy + TS - 1, m ? W[2] : W[0]); g.set(ox + i, oy + TS - 2, m ? W[3] : W[1]); }
    if (edge(-1, 0)) { g.set(ox, oy + i, m ? W[4] : W[1]); g.set(ox + 1, oy + i, m ? W[3] : W[1]); }
    if (edge(1, 0)) { g.set(ox + TS - 1, oy + i, m ? W[2] : W[0]); g.set(ox + TS - 2, oy + i, m ? W[3] : W[1]); }
  }
  if (v === Tile.Tower) {
    for (let y = -7; y <= 7; y++)
      for (let x = -7; x <= 7; x++) {
        const d = Math.hypot(x, y);
        if (d > 7.5) continue;
        const px = ox + 8 + x;
        const py = oy + 8 + y;
        g.set(px, py, d > 6 ? (Math.floor(Math.atan2(y, x) * 4) % 2 ? W[4] : W[1]) : pick(timber ? R.thatch : R.red, 0.8 - (x + y) / 20 - d / 30, px, py));
      }
    g.set(ox + 8, oy + 8, GOLD);
  }
  if (v === Tile.Gate || v === Tile.BrokenGate) {
    for (let y = 3; y < 13; y++)
      for (let x = 3; x < 13; x++) {
        const px = ox + x;
        const py = oy + y;
        if (v === Tile.BrokenGate) {
          if (r() < 0.35) g.set(px, py, pick(R.wood, 0.3 + r() * 0.4, px, py));
          else g.set(px, py, pick(R.path, 0.35, px, py));
        } else g.set(px, py, y === 5 || y === 10 ? W[1] : pick(R.wood, x % 3 === 0 ? 0.3 : 0.65, px, py));
      }
  }
  if (v === Tile.Hidden) {
    // A dark chute in the wall with a wooden frame and a stain below it.
    for (let y = 4; y < 12; y++) for (let x = 5; x < 11; x++) g.set(ox + x, oy + y, x === 5 || x === 10 || y === 4 ? R.wood[1] : DOOR);
    for (let y = 12; y < 16; y++) for (let x = 6; x < 10; x++) if (dith(ox + x, oy + y, 0.6 - (y - 12) * 0.12)) g.set(ox + x, oy + y, R.soil[0]);
  }
  // Cracks as the wall takes damage.
  if (hpShare < 0.75 && v !== Tile.BrokenGate) {
    const n = Math.round((1 - hpShare) * 10);
    let cx = ox + 4 + Math.floor(r() * 8);
    let cy = oy + 2;
    for (let k = 0; k < n * 2; k++) {
      g.set(cx, cy, W[0]);
      cy++;
      cx += Math.floor(r() * 3) - 1;
    }
  }
}

// ---------- squads ----------
interface Fig {
  w: number;
  h: number;
  px: (number | null)[][];
}

type Pal = { body: RGB[]; skin: RGB };
/** A soldier, 5x8, two walk frames; detail differs by kind. */
function soldier(kind: string, pal: Pal, frame: number): Px {
  const g = new Px(7, 9);
  const B = pal.body;
  const legL = frame ? 7 : 8;
  const legR = frame ? 8 : 7;
  g.set(2, legL, DOOR); g.set(4, legR, DOOR);
  for (let y = 3; y < 7; y++) for (let x = 1; x < 5; x++) g.set(x, y, x < 3 ? B[3] : B[2]);
  g.set(2, 7, B[1]); g.set(3, 7, B[1]);
  for (let y = 1; y < 3; y++) for (let x = 2; x < 4; x++) g.set(x, y, pal.skin);
  const helmet: RGB = kind === 'militia' ? R.wood[2] : kind === 'archers' ? R.moss[2] : R.stone[3];
  g.set(2, 0, helmet); g.set(3, 0, helmet);
  if (kind === 'infantry' || kind === 'ladders' || kind === 'militia') for (let y = 0; y < 8; y++) g.set(5, y - 1, R.wood[1]);
  if (kind === 'infantry' || kind === 'ladders') g.set(5, -1, R.stone[4]);
  if (kind === 'archers') { g.set(5, 2, R.wood[2]); g.set(6, 3, R.wood[2]); g.set(6, 4, R.wood[2]); g.set(5, 5, R.wood[2]); }
  if (kind === 'gunners') { for (let x = 3; x < 7; x++) g.set(x, 3, R.stone[0]); g.set(2, 0, DOOR); g.set(3, 0, DOOR); g.set(1, 0, DOOR); g.set(4, 0, DOOR); }
  if (kind === 'ladders') for (let y = 1; y < 8; y++) { g.set(0, y, R.wood[3]); if (y % 2) g.set(1, y, R.wood[2]); }
  return g;
}

function rider(pal: Pal, frame: number): Px {
  const g = new Px(10, 10);
  for (let x = 1; x < 9; x++) for (let y = 5; y < 8; y++) g.set(x, y, pick(R.wood, 0.35 + (y === 5 ? 0.2 : 0), x, y));
  g.set(9, 4, R.wood[1]); g.set(9, 5, R.wood[1]);
  for (const [lx, on] of [[2, frame], [7, 1 - frame]] as [number, number][]) { g.set(lx, 8, R.wood[0]); g.set(lx, 9, on ? R.wood[0] : null); }
  for (let y = 1; y < 5; y++) for (let x = 4; x < 7; x++) g.set(x, y, x < 5 ? pal.body[3] : pal.body[2]);
  g.set(5, 0, R.stone[3]); g.set(4, 0, R.stone[3]);
  for (let y = 5; y < 8; y++) g.set(4 + (y % 2), y, pal.body[4]);
  for (let y = -1; y < 6; y++) g.set(8, y - 1, R.wood[2]);
  return g;
}

function engine(kind: string, pal: Pal): Px {
  const g = new Px(14, 10);
  if (kind === 'ram') {
    for (let y = 2; y < 9; y++) for (let x = 1; x < 13; x++) g.set(x, y, pick(R.wood, 0.75 - (y - 2) * 0.06 - (x % 4 === 0 ? 0.15 : 0), x, y));
    for (let x = 0; x < 14; x++) g.set(x, 1, pal.body[2]);
    g.set(13, 5, R.stone[3]); g.set(13, 6, R.stone[3]);
  } else if (kind === 'catapult') {
    for (let x = 1; x < 13; x++) { g.set(x, 7, R.wood[1]); g.set(x, 8, R.wood[0]); }
    g.line(3, 7, 7, 3, () => R.wood[2]);
    g.line(11, 7, 7, 3, () => R.wood[2]);
    g.line(7, 3, 12, 0, () => R.wood[3]);
    g.set(12, 0, R.stone[3]); g.set(13, 0, R.stone[3]);
    g.set(2, 9, DOOR); g.set(11, 9, DOOR);
    g.set(1, 6, pal.body[2]); g.set(13, 6, pal.body[2]);
  } else {
    for (let x = 2; x < 13; x++) for (let y = 3; y < 6; y++) g.set(x, y, pick(R.stone, 0.15 + (y === 3 ? 0.25 : 0) + (x === 12 ? 0.1 : 0), x, y));
    for (let y = 5; y < 10; y++) for (let x = 3; x < 7; x++) if (Math.hypot(x - 4.5, y - 7.5) < 2.3) g.set(x, y, R.wood[1]);
    g.set(4, 7, R.wood[3]);
    g.set(0, 4, pal.body[2]); g.set(1, 4, pal.body[3]);
  }
  return g;
}

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, make: () => Px): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) {
    c = make().toCanvas(1);
    cache.set(key, c);
  }
  return c;
}

/** Formation offsets (pixels) for n figures around the squad centre. */
function formation(n: number, kind: string): [number, number][] {
  const out: [number, number][] = [];
  const perRow = kind === 'knights' ? 3 : 4;
  const sx = kind === 'knights' ? 8 : 5;
  const sy = kind === 'knights' ? 6 : 5;
  const rows = Math.ceil(n / perRow);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    const col = i % perRow;
    out.push([Math.round((col - (inRow - 1) / 2) * sx + (row % 2) * 1.5), Math.round((row - (rows - 1) / 2) * sy)]);
  }
  return out;
}

/** Draws a squad at pixel position (px, py) on an art-resolution context. */
export function drawSquad(ctx: CanvasRenderingContext2D, q: Squad, px: number, py: number, friend: boolean, moving: boolean, tick: number): void {
  const pal: Pal = { body: friend ? FRIEND : FOE, skin: SKIN };
  const side = friend ? 'f' : 'e';
  if (q.kind === 'ram' || q.kind === 'catapult' || q.kind === 'cannon') {
    const c = sprite(`${q.kind}${side}`, () => engine(q.kind, pal));
    ctx.drawImage(c, Math.round(px - 7), Math.round(py - 6));
    const crew = Math.min(4, Math.ceil(men(q) / 3));
    for (let i = 0; i < crew; i++) {
      const fc = sprite(`militia${side}${(i + tick / 6) % 2 | 0}`, () => soldier('militia', pal, (i + Math.floor(tick / 6)) % 2));
      ctx.drawImage(fc, Math.round(px - 9 + i * 5), Math.round(py + (q.kind === 'ram' ? -1 : 3)));
    }
    return;
  }
  const n = Math.max(1, Math.min(12, Math.ceil(men(q) / (q.kind === 'knights' ? 1 : 2.5))));
  const offs = formation(n, q.kind);
  offs.forEach(([dx, dy], i) => {
    const frame = moving ? (Math.floor(tick / 4) + i) % 2 : 0;
    const c = q.kind === 'knights'
      ? sprite(`k${side}${frame}`, () => rider(pal, frame))
      : sprite(`${q.kind}${side}${frame}`, () => soldier(q.kind, pal, frame));
    const jitterY = q.routed ? ((tick + i * 3) % 6 < 3 ? -1 : 0) : 0;
    ctx.drawImage(c, Math.round(px + dx - c.width / 2), Math.round(py + dy - c.height + 3 + jitterY));
  });
}

export function drawFx(ctx: CanvasRenderingContext2D, f: Fx, tick: number, alpha: number): void {
  const age = tick - f.t + alpha;
  const life = f.k === 'ball' || f.k === 'stone' ? 10 : f.k === 'hit' ? 6 : 5;
  if (age > life || age < 0) return;
  const p = age / life;
  const X = (a: number) => Math.round(a * TS);
  if (f.k === 'hit') {
    ctx.fillStyle = '#f6f1ea';
    for (let i = 0; i < 4; i++) ctx.fillRect(X(f.x0) + Math.round(Math.cos(i * 1.6 + age) * age * 2), X(f.y0) + Math.round(Math.sin(i * 1.6 + age) * age * 2), 1, 1);
    return;
  }
  const x = f.x0 + (f.x1 - f.x0) * p;
  const lift = f.k === 'ball' || f.k === 'stone' ? Math.sin(p * Math.PI) * 1.4 : Math.sin(p * Math.PI) * 0.3;
  const y = f.y0 + (f.y1 - f.y0) * p - lift;
  if (f.k === 'arrow') {
    const dx = (f.x1 - f.x0) / Math.hypot(f.x1 - f.x0, f.y1 - f.y0 || 1e-6);
    const dy = (f.y1 - f.y0) / Math.hypot(f.x1 - f.x0, f.y1 - f.y0 || 1e-6);
    ctx.fillStyle = '#3a2a3e';
    ctx.fillRect(X(x), X(y), 1, 1);
    ctx.fillRect(X(x) - Math.round(dx * 2), X(y) - Math.round(dy * 2), 1, 1);
    ctx.fillStyle = '#f6f1ea';
    ctx.fillRect(X(x) - Math.round(dx * 3), X(y) - Math.round(dy * 3), 1, 1);
  } else if (f.k === 'shot') {
    if (p < 0.4) {
      ctx.fillStyle = '#fff4b4';
      ctx.fillRect(X(f.x0), X(f.y0) - 2, 2, 2);
      ctx.fillStyle = 'rgba(246,241,234,0.7)';
      ctx.fillRect(X(f.x0) + 2, X(f.y0) - 4, 3, 2);
    }
  } else {
    ctx.fillStyle = f.k === 'ball' ? '#2c335e' : '#aaa6bc';
    ctx.fillRect(X(x) - 1, X(y) - 1, 3, 3);
    if (p > 0.9) {
      ctx.fillStyle = '#d6a46a';
      for (let i = 0; i < 6; i++) ctx.fillRect(X(f.x1) + Math.round(Math.cos(i) * 4), X(f.y1) + Math.round(Math.sin(i) * 3), 2, 2);
    }
  }
}

export function drawFire(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
  const bx = Math.round(x * TS);
  const by = Math.round(y * TS);
  for (let i = 0; i < 10; i++) {
    const fx = bx + ((i * 5 + tick) % 9) - 4;
    const fy = by - ((tick * 0.6 + i * 7) % 14);
    ctx.fillStyle = i % 3 ? '#ff7a32' : '#ffd36b';
    ctx.fillRect(fx, fy, 2, 2);
  }
  ctx.fillStyle = 'rgba(60,50,70,0.35)';
  for (let i = 0; i < 4; i++) ctx.fillRect(bx - 3 + i * 2, by - 18 - ((tick + i * 9) % 12), 3, 3);
}

export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number, share: number, attackerIsFriend: boolean): void {
  const bx = Math.round(x * TS);
  const by = Math.round(y * TS) + 4;
  ctx.fillStyle = '#3a2a3e';
  ctx.fillRect(bx, by - 16, 1, 16);
  const wave = Math.floor(tick / 6) % 2;
  const def = attackerIsFriend ? FOE : FRIEND;
  const atk = attackerIsFriend ? FRIEND : FOE;
  for (let yy = 0; yy < 6; yy++)
    for (let xx = 0; xx < 8; xx++) {
      const c = xx / 8 < share ? atk : def;
      ctx.fillStyle = `rgb(${c[yy === 2 ? 4 : 2].join(',')})`;
      ctx.fillRect(bx + 1 + xx, by - 16 + yy + (xx > 3 ? wave : 0), 1, 1);
    }
  ctx.fillStyle = `rgb(${GOLD.join(',')})`;
  ctx.fillRect(bx, by - 17, 1, 1);
  void LORD;
}

/** Thumbnail for the menu: the starting position of a battle. */
export function drawBattlePreview(id: string): HTMLCanvasElement {
  const s = createBattle(id, 1);
  const map = renderMap(s);
  const c = document.createElement('canvas');
  c.width = map.width;
  c.height = map.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(map, 0, 0);
  const player = battleById(id)!.player;
  for (const q of Object.values(s.squads)) drawSquad(ctx, q, q.x * TS, q.y * TS, q.side === player, false, 0);
  drawFlag(ctx, s.flag.x, s.flag.y, 0, 0, player === 'atk');
  return c;
}
