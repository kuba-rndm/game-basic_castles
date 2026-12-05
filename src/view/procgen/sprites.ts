// Procedural sprites (G5 "živá mapa"): every texture is generated in code at load, once per season.
// Art is drawn at 32 px per tile and shown at 2x. Seasons: 0 spring, 1 summer, 2 autumn, 3 winter.

import type { SpriteEntry } from '../assets';
import { DOOR, FLOWERS, GOLD, LORD, R, SKIN, SNOW, SUN_LEN, WIN } from './palette';
import { dith, pick, Px, rng, type RGB } from './pixel';

const SEASONS = [0, 1, 2, 3];
type Gen = (season: number) => Px;

// ---------- building kit ----------
export function wall(g: Px, x: number, y: number, w: number, h: number, r: RGB[]): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const v = 0.85 - (0.6 * (xx - x)) / Math.max(1, w - 1) - (yy >= y + h - 2 ? 0.15 : 0);
      g.set(xx, yy, pick(r, v, xx, yy));
    }
}

export function roof(g: Px, x: number, yb: number, w: number, h: number, r: RGB[], hip = 0): void {
  for (let i = 0; i < h; i++) {
    const y = yb - 1 - i;
    const inset = hip ? Math.min(i, hip) : Math.round((i * (w / 2)) / h);
    const x0 = x - 1 + inset;
    const x1 = x + w + 1 - inset;
    for (let xx = x0; xx < x1; xx++) {
      const t = (xx - x0) / Math.max(1, x1 - x0 - 1);
      g.set(xx, y, pick(r, 0.85 - 0.65 * t + 0.1 * (i / h), xx, y));
    }
    g.set(x0, y, r[r.length - 1]); // warm rim light on the lit edge
  }
  for (let xx = x - 1; xx < x + w + 1; xx++) g.set(xx, yb - 1, pick(r, 0.15, xx, yb - 1));
}

export function windowAt(g: Px, x: number, y: number, night = false): void {
  for (let yy = y; yy < y + 3; yy++) for (let xx = x; xx < x + 3; xx++) g.set(xx, yy, yy === y + 2 || xx === x + 1 ? WIN : night ? WIN : R.slate[1]);
}

export function door(g: Px, cx: number, yb: number, w = 4, h = 6): void {
  for (let yy = yb - h; yy < yb; yy++) for (let xx = cx - Math.floor(w / 2); xx < cx - Math.floor(w / 2) + w; xx++) g.set(xx, yy, DOOR);
  g.set(cx + Math.floor(w / 2) + 1, yb - h + 1, GOLD);
}

export function smoke(g: Px, x: number, y: number, r: () => number): void {
  const n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const cx = x + Math.round(Math.sin(i * 0.9) * 2) + Math.floor(i / 2);
    const cy = y - i * 3;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dith(cx + dx, cy + dy, 0.65 - i * 0.08)) g.set(cx + dx, cy + dy, R.stone[i < 3 ? 3 : 4]);
  }
}

/** Snow on the top-most pixels of every column (roofs, walls, crowns). */
export function snowCap(g: Px, depth = 2): void {
  for (let x = 0; x < g.w; x++) {
    let top = -1;
    for (let y = 0; y < g.h; y++) if (g.opaque(x, y)) { top = y; break; }
    if (top < 0) continue;
    for (let y = top; y < top + depth + (x % 3 === 0 ? 1 : 0); y++) if (g.opaque(x, y)) g.set(x, y, pick(SNOW, 0.95 - 0.25 * (x / g.w), x, y));
  }
}

function simple(seed: string, n: number, w: number, h: number, wr: RGB[], rr: RGB[], extra?: (g: Px, x: number, yb: number) => void): Px {
  const r = rng(seed);
  const W = n * 32;
  const g = new Px(W, n * 32 + 32);
  const x = Math.floor((W - w) / 2);
  const yb = n * 32 + 28;
  wall(g, x, yb - h, w, h, wr);
  roof(g, x, yb - h, w, 10 + Math.floor(r() * 5), rr, w > 30 ? 4 : 0);
  door(g, Math.floor(W / 2), yb, 4, 7);
  windowAt(g, x + 3, yb - h + 4);
  extra?.(g, x, yb);
  return g;
}

// ---------- trees ----------
const TREE_W = 80;
const TREE_H = 56;
const TREE_BX = 24;
const TREE_BY = 53;

export function growTree(seed: string, season: number, scale = 1, conifer?: boolean): Px {
  const r = rng(`tree${seed}`);
  const o = new Px(TREE_W, TREE_H);
  const isConifer = conifer ?? r() < 0.28;
  if (isConifer) {
    const hgt = Math.floor((26 + r() * 10) * scale);
    o.line(TREE_BX, TREE_BY, TREE_BX, TREE_BY - 6, () => R.bark[1], 2);
    for (let i = 0; i < hgt; i++) {
      const y = TREE_BY - 6 - i;
      const hw = Math.max(1, Math.round((hgt - i) * 0.42));
      for (let x = TREE_BX - hw; x <= TREE_BX + hw; x++) {
        const t = (x - (TREE_BX - hw)) / Math.max(1, 2 * hw);
        let c = pick(R.conifer, 0.85 - 0.7 * t - 0.15 * ((i % 6) / 6), x, y);
        if (season === 3 && i % 6 < 2 && dith(x, y, 0.75 - t * 0.4)) c = pick(SNOW, 0.9 - t * 0.5, x, y);
        o.set(x, y, c);
      }
    }
  } else {
    const tips: [number, number][] = [];
    const branch = (x: number, y: number, ang: number, ln: number, depth: number) => {
      const x1 = x + Math.cos(ang) * ln;
      const y1 = y + Math.sin(ang) * ln;
      o.line(x, y, x1, y1, (px, py) => pick(R.bark, 0.25 + 0.4 * (depth / 5), px, py), depth === 0 ? 2 : 1);
      if (season === 3 && depth >= 1) o.line(x, y - 1, x1, y1 - 1, (px, py) => (dith(px, py, 0.55) ? pick(SNOW, 0.95, px, py) : null));
      if (depth >= 4 || ln < 2.5) {
        tips.push([x1, y1]);
        return;
      }
      const kids = r() < 0.66 ? 2 : 3;
      for (let k = 0; k < kids; k++) {
        const spread = (0.35 + r() * 0.3) * (k % 2 ? 1 : -1) + (r() - 0.5) * 0.24;
        branch(x1, y1, ang + spread, ln * (0.66 + r() * 0.12), depth + 1);
      }
    };
    branch(TREE_BX, TREE_BY, -Math.PI / 2 + (r() - 0.5) * 0.16, (10 + r() * 4) * scale, 0);
    if (season !== 3) {
      const cx = tips.reduce((n, t) => n + t[0], 0) / tips.length;
      const cy = tips.reduce((n, t) => n + t[1], 0) / tips.length;
      const rad = [3.2, 4.6, 3.8][season] * scale;
      const leaf = [R.leafSpring, R.leafSummer, R.leafAutumn][season];
      const keepTip = [0.85, 1, 0.7][season];
      const blossomTree = season === 0 && r() < 0.45;
      for (const [tx, ty] of tips) {
        if (r() > keepTip) continue;
        const rr = rad * (0.8 + r() * 0.4);
        for (let yy = Math.floor(ty - rr - 1); yy <= ty + rr + 1; yy++)
          for (let xx = Math.floor(tx - rr - 1); xx <= tx + rr + 1; xx++) {
            const d = Math.hypot(xx - tx, yy - ty);
            if (d > rr) continue;
            const lit = 0.62 + (cx - xx + (cy - yy)) / (6 * rad) - d / (3 * rr);
            o.set(xx, yy, pick(blossomTree && r() < 0.7 ? R.blossom : leaf, lit, xx, yy));
          }
      }
      if (season === 1 || blossomTree)
        for (let i = 0; i < 6 * scale; i++) {
          const [tx, ty] = tips[Math.floor(r() * tips.length)];
          o.set(tx + Math.floor(r() * 5) - 2, ty - Math.floor(r() * 4), season === 1 ? [255, 248, 200] : [255, 255, 255]);
        }
    }
  }
  o.castShadow(TREE_BY, SUN_LEN[season] * 0.7);
  return o;
}

// ---------- buildings ----------
function withSeason(base: (s: number) => Px, capRoof = true): Gen {
  return (s) => {
    const g = base(s);
    if (s === 3 && capRoof) snowCap(g, 2);
    return g;
  };
}

function finish(g: Px, s: number, baseY: number): Px {
  g.castShadow(baseY, SUN_LEN[s] * 0.45);
  return g;
}

function hovel(s: number): Px {
  const r = rng('hovel');
  const g = new Px(32, 64);
  const w = 20;
  const h = 11;
  const yb = 60;
  const x = 6;
  wall(g, x, yb - h, w, h, R.wall);
  roof(g, x, yb - h, w, 12, R.thatch);
  door(g, 16, yb);
  windowAt(g, x + 2, yb - h + 3);
  for (let i = 0; i < 4 && s < 2; i++) g.set(x + 2 + i, yb - h + 6, FLOWERS[s][i % FLOWERS[s].length]);
  const cx = x + w - 5;
  for (let yy = yb - h - 12; yy < yb - h - 4; yy++) {
    g.set(cx, yy, R.stone[3]);
    g.set(cx + 1, yy, R.stone[1]);
  }
  smoke(g, cx, yb - h - 14, r);
  if (s === 3) snowCap(g, 2);
  return finish(g, s, yb);
}

function keep(s: number): Px {
  const g = new Px(96, 128);
  const yb = 124;
  wall(g, 16, yb - 30, 64, 30, R.stone);
  for (let xx = 16; xx < 80; xx += 4)
    for (let yy = yb - 33; yy < yb - 30; yy++) {
      g.set(xx, yy, R.stone[4]);
      g.set(xx + 1, yy, R.stone[2]);
    }
  const th = 58;
  const tw = 26;
  const tx = 48 - tw / 2;
  wall(g, tx, yb - th, tw, th - 30, R.stone);
  roof(g, tx, yb - th, tw, 16, R.slate);
  windowAt(g, 46, yb - th + 10);
  for (const x0 of [6, 74]) {
    const h2 = x0 === 6 ? 46 : 50;
    wall(g, x0, yb - h2, 16, h2, R.stone);
    for (let i = 0; i < 14; i++) {
      const hw = Math.round(9 * (1 - i / 14));
      for (let xx = x0 + 8 - hw; xx <= x0 + 8 + hw; xx++) g.set(xx, yb - h2 - 1 - i, pick(R.slate, 0.85 - (0.65 * (xx - (x0 + 8 - hw))) / Math.max(1, 2 * hw), xx, i));
    }
    windowAt(g, x0 + 6, yb - h2 + 10);
  }
  door(g, 48, yb, 10, 14);
  const fx = 48;
  const fy = yb - th - 20;
  for (let yy = fy; yy < fy + 12; yy++) g.set(fx, yy, DOOR);
  for (let yy = fy; yy < fy + 4; yy++) for (let xx = fx + 1; xx < fx + 7; xx++) g.set(xx, yy, yy !== fy + 2 ? LORD : GOLD);
  if (s === 3) snowCap(g, 2);
  return finish(g, s, yb);
}

function stockpile(s: number): Px {
  const g = new Px(96, 128);
  const ground = s === 3 ? SNOW : R.soil;
  for (let y = 44; y < 122; y++) for (let x = 6; x < 90; x++) g.set(x, y, pick(ground, s === 3 ? 0.7 : 0.62 - ((x + y) % 7 === 0 ? 0.15 : 0), x, y));
  wall(g, 12, 46, 40, 14, R.wood);
  roof(g, 12, 46, 40, 10, R.red, 6);
  for (let i = 0; i < 6; i++)
    for (let x = 18; x < 44 - i * 3; x++) {
      g.set(x, 84 - i * 3, R.wood[x % 3 ? 3 : 2]);
      g.set(x, 85 - i * 3, R.wood[1]);
    }
  for (const [x, y] of [[60, 80], [68, 80], [64, 75], [72, 86]])
    for (let yy = y; yy < y + 6; yy++) for (let xx = x; xx < x + 6; xx++) g.set(xx, yy, pick(R.stone, 0.9 - (xx - x + yy - y) / 12, xx, yy));
  // Fence posts so the yard reads as a building even under snow.
  for (let x = 6; x < 90; x += 6) for (let yy = 117; yy < 122; yy++) g.set(x, yy, R.wood[1]);
  if (s === 3) snowCap(g, 1);
  return finish(g, s, 122);
}

function field(s: number): Px {
  const g = new Px(96, 128);
  for (let y = 40; y < 124; y++)
    for (let x = 4; x < 92; x++) {
      const furrow = Math.floor(y / 3) % 2;
      let c: RGB;
      if (s === 3) c = pick(SNOW, furrow ? 0.75 : 0.45, x, y);
      else if (s === 0) c = furrow && dith(x, y, 0.5) ? pick(R.leafSpring, 0.5, x, y) : pick(R.soil, furrow ? 0.55 : 0.4, x, y);
      else if (s === 1) c = pick(R.wheat, (furrow ? 0.75 : 0.55) - (y - 40) / 300, x, y);
      else c = pick(R.path, furrow ? 0.7 : 0.45, x, y);
      g.set(x, y, c);
    }
  const shed = simple('fh', 1, 20, 11, R.wall, R.thatch);
  if (s === 3) snowCap(shed, 2);
  g.blit(shed, 64, 40);
  return finish(g, s, 124);
}

function orchard(s: number): Px {
  const g = new Px(96, 128);
  for (let y = 40; y < 124; y++) for (let x = 4; x < 92; x++) g.set(x, y, pick(R.grass[s], 0.45 + 0.1 * Math.sin(x * 0.7 + y), x, y));
  for (let k = 0; k < 6; k++) {
    const t = growTree(`orch${k}`, s, 0.42, false);
    g.blit(t, 4 + (k % 3) * 28 - 10, 46 + Math.floor(k / 3) * 34 - 20);
  }
  if (s === 1 || s === 2) for (let i = 0; i < 18; i++) g.set(10 + ((i * 37) % 76), 50 + ((i * 53) % 60), [214, 58, 52]);
  return finish(g, s, 124);
}

function mill(s: number): Px {
  return finish(
    withSeason(() =>
      simple('mill', 2, 18, 34, R.wall, R.red, (g, _x, yb) => {
        const cx = 32;
        const cy = yb - 34 - 14;
        for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]])
          for (let i = 2; i < 22; i++) {
            g.set(cx + dx * i, cy + dy * i, R.wood[1]);
            if (i > 7) {
              g.set(cx + dx * i + dx, cy + dy * i, R.wall[4]);
              g.set(cx + dx * i + 2 * dx, cy + dy * i, R.wall[3]);
            }
          }
      }),
    )(s),
    s,
    92,
  );
}

function barracks(s: number): Px {
  return finish(
    withSeason(() =>
      simple('bar', 2, 36, 20, R.stone, R.slate, (g, _x, yb) => {
        wall(g, 44, yb - 52, 16, 52, R.stone);
        for (let yy = yb - 66; yy < yb - 54; yy++) g.set(52, yy, DOOR);
        for (let yy = yb - 66; yy < yb - 62; yy++) for (let xx = 53; xx < 59; xx++) g.set(xx, yy, LORD);
        windowAt(g, 50, yb - 40);
      }),
    )(s),
    s,
    92,
  );
}

function bakery(s: number): Px {
  const r = rng('bakery');
  return finish(
    withSeason(() =>
      simple('bak', 2, 30, 18, R.wall, R.red, (g, x, yb) => {
        const cx = x + 22;
        for (let yy = yb - 18 - 16; yy < yb - 18 - 2; yy++) {
          g.set(cx, yy, R.stone[3]);
          g.set(cx + 1, yy, R.stone[3]);
          g.set(cx + 2, yy, R.stone[1]);
        }
        smoke(g, cx + 1, yb - 18 - 18, r);
        for (let xx = x + 12; xx < x + 18; xx++) g.set(xx, yb - 5, [255, 150, 70]);
      }),
    )(s),
    s,
    92,
  );
}

function granary(s: number): Px {
  return finish(withSeason(() => simple('gran', 2, 32, 20, R.wood, R.thatch, (g, x, yb) => {
    for (const ox of [4, 26]) for (let yy = yb - 3; yy < yb; yy++) g.set(x + ox, yy, R.stone[1]);
  }))(s), s, 92);
}

function woodcutter(s: number): Px {
  return finish(withSeason(() => simple('wc', 1, 18, 11, R.wood, R.red, (g, x, yb) => {
    for (let i = 0; i < 3; i++) for (let xx = x + 15; xx < x + 22; xx++) g.set(xx, yb - 2 - i * 2, R.wood[i % 2 ? 3 : 2]);
  }))(s), s, 60);
}

function hunterLodge(s: number): Px {
  return finish(withSeason(() => simple('hl', 1, 16, 10, R.wood, R.moss, (g, _x, yb) => {
    const cx = 16;
    const y = yb - 22;
    for (const d of [-1, 1]) {
      g.line(cx, y, cx + d * 5, y - 4, () => R.wall[4]);
      g.line(cx + d * 3, y - 2, cx + d * 3, y - 5, () => R.wall[4]);
    }
  }))(s), s, 60);
}

function quarry(s: number): Px {
  const g = new Px(64, 96);
  for (let y = 40; y < 92; y++) for (let x = 4; x < 60; x++) g.set(x, y, pick(R.stone, 0.3 + 0.25 * ((x * 7 + y * 3) % 5) / 5, x, y));
  for (const [x, y, w, h] of [[10, 50, 10, 7], [26, 46, 12, 9], [40, 58, 12, 8], [16, 66, 14, 9], [36, 74, 10, 7]])
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g.set(xx, yy, pick(R.stone, 0.95 - ((xx - x) / w + (yy - y) / h) * 0.4, xx, yy));
  g.line(50, 40, 44, 22, () => R.wood[1], 2);
  g.line(44, 22, 34, 34, () => R.wood[2]);
  if (s === 3) snowCap(g, 1);
  return finish(g, s, 92);
}

function well(s: number): Px {
  const g = new Px(32, 64);
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    for (let rr = 6; rr <= 8; rr++) g.set(16 + Math.round(Math.cos(ang) * rr), 54 + Math.round(Math.sin(ang) * rr * 0.5), pick(R.stone, 0.4 + 0.4 * Math.cos(ang - 2.3), a, rr));
  }
  for (let x = 11; x <= 21; x++) for (let y = 52; y <= 56; y++) if (((x - 16) / 5) ** 2 + ((y - 54) / 2.5) ** 2 <= 1) g.set(x, y, s === 3 ? R.ice[2] : R.water[1]);
  g.line(9, 54, 9, 38, () => R.wood[1], 2);
  g.line(23, 54, 23, 38, () => R.wood[1], 2);
  roof(g, 8, 38, 16, 7, s === 3 ? R.slate : R.red);
  g.line(16, 38, 16, 47, () => R.wood[0]);
  g.set(16, 48, R.stone[3]);
  if (s === 3) snowCap(g, 1);
  return finish(g, s, 58);
}

function bathhouse(s: number): Px {
  const r = rng('bath');
  return finish(withSeason(() => simple('bath', 2, 34, 18, R.wall, R.slate, (g, x, yb) => {
    for (let k = 0; k < 2; k++) smoke(g, x + 8 + k * 16, yb - 18 - 12, r);
    for (let xx = x + 2; xx < x + 32; xx += 3) g.set(xx, yb - 1, R.water[3]);
  }))(s), s, 92);
}

function campfire(s: number): Px {
  const g = new Px(32, 64);
  for (let a = 0; a < 10; a++) {
    const x = 16 + Math.round(Math.cos((a / 10) * Math.PI * 2) * 7);
    const y = 54 + Math.round(Math.sin((a / 10) * Math.PI * 2) * 3);
    g.set(x, y, R.stone[2]);
    g.set(x + 1, y, R.stone[1]);
  }
  for (let i = 0; i < 9; i++) for (let x = 12 + Math.floor(i / 2); x < 21 - Math.floor(i / 2); x++) g.set(x, 54 - i, i < 3 ? [255, 120, 50] : i < 6 ? [255, 190, 70] : [255, 240, 160]);
  return finish(g, s, 56);
}

// ---------- terrain ----------
export function terrainTile(kind: string, variant: number, s: number): Px {
  const g = new Px(32, 32);
  const r = rng(`${kind}${variant}`);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const n = r();
      let c: RGB;
      if (kind === 'grass') c = pick(R.grass[s], 0.42 + (n - 0.5) * 0.12, x, y);
      else if (kind === 'forest') c = pick(R.forestFloor[s], 0.45 + (n - 0.5) * 0.2, x, y);
      else if (kind === 'rock') c = pick(s === 3 ? SNOW : R.stone, (s === 3 ? 0.58 : 0.5) + (n - 0.5) * 0.08, x, y);
      else if (kind === 'fertile') {
        const furrow = Math.floor(y / 4) % 2;
        c = s === 3 ? pick(SNOW, furrow ? 0.7 : 0.45, x, y) : pick(R.soil, (furrow ? 0.5 : 0.32) + (n - 0.5) * 0.1, x, y);
      } else {
        c = s === 3 ? pick(R.ice, 0.55 + (n - 0.5) * 0.15, x, y) : pick(R.water, 0.35 + (n - 0.5) * 0.12, x, y);
      }
      g.set(x, y, c);
    }
  // Small clumps and season flowers; tiny so nothing repeats visibly on the grid.
  const clumps = kind === 'grass' ? 5 : kind === 'forest' ? 4 : 3;
  for (let i = 0; i < clumps; i++) {
    const x = Math.floor(r() * 30);
    const y = Math.floor(r() * 30);
    const base = kind === 'grass' ? R.grass[s] : kind === 'forest' ? R.forestFloor[s] : kind === 'rock' ? R.stone : kind === 'fertile' ? R.soil : R.water;
    g.set(x, y, pick(base, 0.75, x, y));
    g.set(x + 1, y, pick(base, 0.6, x + 1, y));
  }
  if (kind === 'grass' && FLOWERS[s].length)
    for (let i = 0; i < (s === 0 ? 4 : 2); i++) g.set(Math.floor(r() * 32), Math.floor(r() * 32), FLOWERS[s][Math.floor(r() * FLOWERS[s].length)]);
  if (kind === 'water' && s !== 3)
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(r() * 26);
      const y = Math.floor(r() * 30);
      for (let k = 0; k < 4; k++) g.set(x + k, y, R.water[5]);
    }
  return g;
}

// ---------- decals ----------
function boulder(seed: string, size: number, s: number): Px {
  const r = rng(seed);
  const g = new Px(size + 10, Math.round(size * 0.65) + 4);
  const w = size;
  const h = Math.round(size * 0.6);
  const x0 = 1;
  const base = g.h - 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if ((x - w / 2) ** 2 / (w / 2) ** 2 + (y - h / 2) ** 2 / (h / 2) ** 2 <= 1) g.set(x0 + x, base - h + y, pick(R.stone, 0.95 - ((x / w + y / h) / 2) * 0.9 + (r() - 0.5) * 0.05, x, y));
  if (s === 3) snowCap(g, 1);
  g.castShadow(base, SUN_LEN[s] * 0.5);
  return g;
}

function patch(ramp: RGB[], v: number, seed: string): Px {
  const r = rng(seed);
  const g = new Px(24, 14);
  for (let y = 0; y < 14; y++)
    for (let x = 0; x < 24; x++) {
      const d = ((x - 12) / 12) ** 2 + ((y - 7) / 7) ** 2;
      if (d < 1 && dith(x, y, 1 - d) && r() < 0.9) g.set(x, y, pick(ramp, v, x, y));
    }
  return g;
}

function tuft(seed: string, s: number): Px {
  const r = rng(seed);
  const g = new Px(6, 6);
  const ramp = R.grass[s];
  for (let i = 0; i < 3; i++) {
    const x = 1 + i * 2;
    const h = 2 + Math.floor(r() * 3);
    for (let y = 5; y > 5 - h; y--) g.set(x, y, pick(ramp, 0.25 + (5 - y) * 0.12, x, y));
  }
  return g;
}

// ---------- units ----------
function unitSheet(kind: 'peasant' | 'hunter' | 'soldier'): Px {
  const sheet = new Px(64, 64);
  const dirs = ['s', 'w', 'e', 'n'];
  dirs.forEach((d, row) => {
    for (let f = 0; f < 4; f++) {
      const ox = f * 16;
      const oy = row * 16;
      const bob = f % 2 === 1 ? -1 : 0;
      const set = (x: number, y: number, c: RGB) => sheet.set(ox + x, oy + y, c);
      const legs: [number, number][] = [[6, 15], [6, 14], [9, f % 2 ? 14 : 15], [9, f % 2 ? 13 : 14]];
      for (const [x, y] of legs) set(x, y, DOOR);
      const body = kind === 'peasant' ? R.thatch : kind === 'hunter' ? R.moss : R.slate;
      for (let y = 7 + bob; y < 14 + bob; y++)
        for (let x = 5; x < 11; x++) set(x, y, kind === 'soldier' ? (x < 9 ? LORD : R.slate[1]) : pick(body, 0.85 - (x - 5) / 8, x, y));
      const hx = d === 'e' ? 7 : d === 'w' ? 5 : 6;
      for (let y = 2 + bob; y < 7 + bob; y++) for (let x = hx; x < hx + 4; x++) set(x, y, d !== 'n' ? SKIN : R.wood[1]);
      for (let x = hx; x < hx + 4; x++) set(x, 1 + bob, kind === 'soldier' ? R.stone[3] : kind === 'hunter' ? R.moss[1] : R.wall[4]);
      if (d === 's') {
        set(hx + 1, 4 + bob, DOOR);
        set(hx + 2, 4 + bob, DOOR);
      } else if (d === 'e' || d === 'w') set(hx + (d === 'e' ? 3 : 0), 4 + bob, DOOR);
      if (kind === 'soldier') {
        const sx = d === 's' || d === 'w' ? 3 : 12;
        for (let y = 0; y < 15; y++) set(sx, y + bob, R.wood[1]);
        set(sx, bob, R.stone[4]);
      }
      if (kind === 'hunter') {
        const bx = d === 'e' ? 4 : 11;
        for (let y = 7; y < 13; y++) set(bx + (y === 7 || y === 12 ? 0 : 1), y + bob, R.wood[1]);
      }
    }
  });
  return sheet;
}

// ---------- icons ----------
function icon(id: string): Px {
  const g = new Px(16, 16);
  const disc = (cx: number, cy: number, rad: number, ramp: RGB[]) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - cx, y - cy) <= rad) g.set(x, y, pick(ramp, 0.85 - ((x - cx + y - cy) / (2 * rad)) * 0.5 - 0.1, x, y));
  };
  switch (id) {
    case 'wood':
      for (let i = 0; i < 3; i++) for (let x = 2 + i; x < 14 - i; x++) { g.set(x, 11 - i * 3, R.wood[3]); g.set(x, 12 - i * 3, R.wood[1]); }
      break;
    case 'stone': disc(8, 9, 5.5, R.stone); break;
    case 'apple': disc(8, 9, 5, R.red); g.line(8, 4, 9, 2, () => R.wood[1]); g.set(10, 3, R.leafSummer[3]); break;
    case 'meat': disc(9, 8, 4.5, R.red); g.line(4, 13, 7, 10, () => R.wall[4], 2); break;
    case 'wheat': for (let k = 0; k < 3; k++) { g.line(5 + k * 3, 14, 6 + k * 2, 3, () => R.wheat[1]); for (let y = 3; y < 8; y++) g.set(6 + k * 2, y, R.wheat[3]); } break;
    case 'flour': disc(8, 10, 5, R.wall); g.line(6, 4, 10, 4, () => R.wood[2]); break;
    case 'bread': for (let y = 6; y < 13; y++) for (let x = 2; x < 14; x++) if (((x - 8) / 6) ** 2 + ((y - 9.5) / 3.6) ** 2 <= 1) g.set(x, y, pick(R.wheat, 0.9 - (y - 6) / 10, x, y)); break;
    case 'gold': disc(8, 8, 5.5, R.wheat); g.set(7, 6, R.wall[4]); break;
  }
  return g;
}

// ---------- registry ----------
interface Spec {
  entry: SpriteEntry;
  /** One canvas per season (4) or a single season-independent one. */
  make: (season: number) => Px;
  seasonal: boolean;
}

const B = (n: number, make: Gen): Spec => ({
  entry: { kind: 'building', file: null, w: n * 64, h: n * 64 + 64, anchor: [0.5, (n * 32 + 28) / (n * 32 + 32)] },
  make,
  seasonal: true,
});

function specs(): Record<string, Spec> {
  const out: Record<string, Spec> = {
    keep: B(3, keep),
    stockpile: B(3, stockpile),
    orchard: B(3, orchard),
    wheat_farm: B(3, field),
    granary: B(2, granary),
    mill: B(2, mill),
    bakery: B(2, bakery),
    barracks: B(2, barracks),
    quarry: B(2, quarry),
    hovel: B(1, hovel),
    woodcutter: B(1, woodcutter),
    hunter_lodge: B(1, hunterLodge),
    campfire: B(1, campfire),
    well: B(1, well),
    bathhouse: B(2, bathhouse),
  };
  out.well.entry.anchor = [0.5, 58 / 64];
  out.keep.entry.anchor = [0.5, 124 / 128];
  out.stockpile.entry.anchor = [0.5, 122 / 128];
  out.hovel.entry.anchor = [0.5, 60 / 64];
  out.campfire.entry.anchor = [0.5, 58 / 64];
  for (const t of ['grass', 'forest', 'rock', 'fertile', 'water'])
    for (let v = 0; v < 4; v++)
      out[v === 0 ? t : `${t}_v${v}`] = { entry: { kind: 'terrain', file: null, w: 64, h: 64, anchor: [0, 0] }, make: (s) => terrainTile(t, v, s), seasonal: true };
  const treeEntry = (): SpriteEntry => ({ kind: 'decal', file: null, w: TREE_W * 2, h: TREE_H * 2, anchor: [TREE_BX / TREE_W, TREE_BY / TREE_H] });
  for (let i = 1; i <= 4; i++) out[`decal_tree_${i}`] = { entry: treeEntry(), make: (s) => growTree(String(i), s, 1, i === 4), seasonal: true };
  for (let i = 1; i <= 2; i++) out[`decal_bush_${i}`] = { entry: treeEntry(), make: (s) => growTree(`b${i}`, s, 0.5, false), seasonal: true };
  [16, 12, 9, 6].forEach((sz, k) => {
    const probe = boulder(`bo${k}`, sz, 0);
    out[`decal_boulder_${k + 1}`] = { entry: { kind: 'decal', file: null, w: probe.w * 2, h: probe.h * 2, anchor: [(1 + sz / 2) / probe.w, (probe.h - 2) / probe.h] }, make: (s) => boulder(`bo${k}`, sz, s), seasonal: true };
  });
  const flat = (w: number, h: number, make: (s: number) => Px): Spec => ({ entry: { kind: 'decal', file: null, w: w * 2, h: h * 2, anchor: [0.5, 0.5] }, make, seasonal: true });
  for (let i = 1; i <= 4; i++) out[`decal_patch_grass_${i}`] = flat(24, 14, (s) => patch(R.grass[s], [0.6, 0.3, 0.7, 0.25][i - 1], `pg${i}`));
  for (let i = 1; i <= 3; i++) out[`decal_patch_forest_${i}`] = flat(24, 14, (s) => patch(R.forestFloor[s], [0.25, 0.6, 0.15][i - 1], `pf${i}`));
  for (let i = 1; i <= 3; i++) out[`decal_patch_rock_${i}`] = flat(24, 14, (s) => patch(s === 3 ? SNOW : R.stone, [0.55, 0.3, 0.65][i - 1], `pr${i}`));
  for (let i = 1; i <= 3; i++) out[`decal_tuft_${i}`] = flat(6, 6, (s) => tuft(`t${i}`, s));
  out.decal_flower_1 = flat(4, 4, (s) => {
    const g = new Px(4, 4);
    const f = FLOWERS[s];
    if (f.length) { g.set(1, 1, f[0]); g.set(2, 2, f[1 % f.length]); }
    return g;
  });
  out.decal_pebbles_1 = flat(8, 6, (s) => {
    const g = new Px(8, 6);
    for (const [x, y] of [[1, 3], [4, 1], [6, 4], [3, 4]]) g.set(x, y, s === 3 ? SNOW[3] : R.stone[x % 2 ? 1 : 3]);
    return g;
  });
  // Desire paths: 3 wear levels, dithered so neighbouring tiles blend; snow-trodden in winter.
  for (let lvl = 1; lvl <= 3; lvl++)
    out[`path_${lvl}`] = {
      entry: { kind: 'decal', file: null, w: 64, h: 64, anchor: [0, 0] },
      make: (s) => {
        const g = new Px(32, 32);
        const r = rng(`path${lvl}`);
        const ramp = s === 3 ? R.pathSnow : R.path;
        for (let y = 0; y < 32; y++)
          for (let x = 0; x < 32; x++) {
            const edge = Math.min(x, y, 31 - x, 31 - y) / 6;
            if (dith(x, y, Math.min(1, edge) * [0.35, 0.65, 0.95][lvl - 1]) && r() < 0.92) g.set(x, y, pick(ramp, 0.45 + (r() - 0.5) * 0.3, x, y));
          }
        return g;
      },
      seasonal: true,
    };
  // Weather particle: pollen, light mote, leaf, snowflake.
  out.weather = {
    entry: { kind: 'decal', file: null, w: 8, h: 8, anchor: [0.5, 0.5] },
    make: (s) => {
      const g = new Px(4, 4);
      const c: RGB[] = [[255, 236, 150], [255, 250, 210], [232, 128, 60], [250, 252, 255]];
      g.set(1, 1, c[s]);
      if (s !== 1) g.set(2, 1, c[s]);
      if (s === 2) g.set(2, 2, [190, 90, 40]);
      if (s === 3) { g.set(1, 2, c[s]); g.set(2, 2, c[s]); }
      return g;
    },
    seasonal: true,
  };
  for (const u of ['peasant', 'hunter', 'soldier'] as const)
    out[u] = { entry: { kind: 'unit', file: null, w: 32, h: 32, anchor: [0.5, 0.97], sheet: { cols: 4, rows: 4, rowOrder: ['s', 'w', 'e', 'n'] } }, make: () => unitSheet(u), seasonal: false };
  for (const r of ['wood', 'stone', 'apple', 'meat', 'wheat', 'flour', 'bread', 'gold'])
    out[r] = { entry: { kind: 'icon', file: null, w: 32, h: 32, anchor: [0.5, 0.5] }, make: () => icon(r), seasonal: false };
  return out;
}

export const PIXEL_SPECS = specs();

/** Manifest entries (sizes, anchors) of the procedural style. */
export function pixelEntries(): Record<string, SpriteEntry> {
  const out: Record<string, SpriteEntry> = {};
  for (const [id, sp] of Object.entries(PIXEL_SPECS)) out[id] = sp.entry;
  return out;
}

/** Generates every texture: id -> canvases per season (index 0..3; non-seasonal ids repeat the same canvas). */
export function generateAll(): Map<string, HTMLCanvasElement[]> {
  const out = new Map<string, HTMLCanvasElement[]>();
  for (const [id, sp] of Object.entries(PIXEL_SPECS)) {
    if (!sp.seasonal) {
      const c = sp.make(0).toCanvas(2);
      out.set(id, [c, c, c, c]);
    } else out.set(id, SEASONS.map((s) => sp.make(s).toCanvas(2)));
  }
  return out;
}
