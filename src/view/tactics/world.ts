// Ground, walls, houses and trees of the tactics mode, painted once and kept as canvases.
import { gateGone, gateOpen, isGate, isUp, near4 } from '../../sim/tactics/map';
import type { Link, TacState } from '../../sim/tactics/types';
import { C, clamp, css, dith, fbm, GRASS, hash2, hex, mixc, mkCanvas, Pix, pick, ramp, vnoise, type RGB } from './pix';

export const T = 24;
/** Painted tiles beyond the edge of the map. */
export const PAD = 7;
export const wallH = (c: string): number => (c === 'O' ? 25 : c === 'G' ? 18 : 14);

export interface Sprite {
  cv: HTMLCanvasElement;
  /** Anchor: the point of the picture that stands on the ground. */
  ax: number;
  ay: number;
  /** Map pixels per picture pixel, 1 when missing. */
  k?: number;
}
export interface Item extends Sprite {
  x: number;
  y: number;
  /** Order of drawing (ground line). */
  z: number;
  tile: number;
  /** Battlements that stand between the viewer and the men on the wall. */
  front?: Sprite;
}

export interface World {
  ground: HTMLCanvasElement;
  /** Map pixels per ground pixel, 1 when missing. */
  k?: number;
  items: Item[];
  /** Wall pieces by tile, repainted when damaged. */
  walls: Map<number, Item>;
}

const charAt = (s: TacState, x: number, y: number): string => {
  const tx = clamp(Math.floor(x / T), 0, s.w - 1);
  const ty = clamp(Math.floor(y / T), 0, s.h - 1);
  return s.tiles[ty * s.w + tx];
};

export function paintWorld(s: TacState, o: { season: number; wood: boolean; tents: boolean }): World {
  const W = (s.w + 2 * PAD) * T;
  const H = (s.h + 2 * PAD) * T;
  const off = PAD * T;
  const p = new Pix(W, H);
  const hgt = new Uint8Array(W * H);
  const G = GRASS[o.season];
  const winter = o.season === 3;
  const seed = s.w * 7 + s.h * 13 + s.id.length * 31;
  const yardDepth = (x: number, y: number) => {
    const t = clamp(Math.floor(y / T), 0, s.h - 1) * s.w + clamp(Math.floor(x / T), 0, s.w - 1);
    return s.depth[t] > 0;
  };
  // Distance-like masks from noise-shifted tile lookups give the terrain ragged edges.
  const soft = (x: number, y: number, k: number) => {
    const a = (vnoise(x / 9, y / 9, seed) - 0.5) * k + (vnoise(x / 3.4, y / 3.4, seed + 3) - 0.5) * k * 0.4;
    const b = (vnoise(x / 9, y / 9, seed + 9) - 0.5) * k + (vnoise(x / 3.4, y / 3.4, seed + 13) - 0.5) * k * 0.4;
    return charAt(s, x + a, y + b);
  };
  const isRoad = (x: number, y: number) => {
    const c = charAt(s, x, y);
    return c === '=' || c === '%';
  };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = px - off;
    const y = py - off;
    let c = soft(x, y, 13);
    const hard = charAt(s, x, y);
    if ('#OGLH'.includes(c)) c = '#OGLH'.includes(hard) ? (yardDepth(x, y) || !'H'.includes(hard) ? '+' : '.') : hard;
    if ('#OGL'.includes(hard)) c = '+';
    const n = fbm(x / 58, y / 58, seed + 20);
    const m = fbm(x / 15, y / 15, seed + 30);
    const g = hash2(px, py, 8);
    let col: RGB = pick(G, 0.14 + n * 0.5 + m * 0.26 + (g - 0.5) * 0.06, px, py);
    if (!winter && g > 0.994) col = G[5];
    else if (g < 0.006) col = G[0];
    else if (!winter && g > 0.988 && n > 0.52 && o.season < 2) col = [hex('#f2e6b0'), hex('#e8c25a'), hex('#d8d0ea')][(px + py) % 3];
    if (c === ',') {
      // Ditch and rough ground: churned earth with tufts.
      const e = pick(C.trod, 0.22 + m * 0.6 + (g - 0.5) * 0.2, px, py);
      if (m + (g - 0.5) * 0.3 > 0.42) col = winter ? mixc(e, G[3], 0.35) : e;
      else if (g > 0.9) col = G[1];
    } else if (c === '=') {
      col = pick(C.trod, 0.52 + (m - 0.5) * 0.7 + (g > 0.97 ? -0.3 : 0) + (winter ? 0.2 : 0), px, py);
      if (!isRoad(x - 5, y) || !isRoad(x + 5, y) || !isRoad(x, y - 5) || !isRoad(x, y + 5)) { if (dith(px, py, 0.35)) col = pick(G, 0.3 + n * 0.4, px, py); }
      if (charAt(s, x, y - T) === '~' || charAt(s, x, y + T) === '~' || charAt(s, x - T, y) === '~' || charAt(s, x + T, y) === '~') {
        // Bridge planks.
        const across = charAt(s, x - T, y) === '~' || charAt(s, x + T, y) === '~';
        const u = across ? py : px;
        if (hard === '=') { col = pick(C.wood, 0.72 + (hash2((u / 4) | 0, 3) - 0.5) * 0.3 - (u % 4 === 0 ? 0.4 : 0), px, py); hgt[py * W + px] = 2; }
      }
    } else if (c === '+') {
      const by = (py / 4) | 0;
      const bx = ((px + (by & 1) * 3) / 6) | 0;
      const e = py % 4 === 0 || (px + (by & 1) * 3) % 6 === 0;
      if (o.wood) col = pick(C.trod, 0.5 + (m - 0.5) * 0.7 + (g - 0.5) * 0.15, px, py);
      else col = pick(n > 0.5 ? C.cobble : C.yard, 0.5 + (hash2(bx, by, 5) - 0.5) * 0.32 + (m - 0.5) * 0.5 - (e ? 0.15 : 0), px, py);
      if (winter && m > 0.5 && dith(px, py, (m - 0.5) * 4)) col = G[3];
    } else if (c === '~') {
      const land = ['.', ',', '='].includes(soft(x, y - 6, 13)) || soft(x - 5, y, 13) !== '~' || soft(x + 5, y, 13) !== '~' || soft(x, y + 4, 13) !== '~';
      col = land && dith(px, py, 0.7) ? C.water[4] : pick(C.water, 0.32 + (n - 0.5) * 0.5 + (hash2((px / 7) | 0, py, 2) > 0.92 ? 0.38 : 0), px, py);
      if (winter && n > 0.55) col = mixc(col, G[4], 0.4);
    } else if (c === '%') {
      col = pick(C.water, 0.55 + (m - 0.5) * 0.4 + (hash2((px / 5) | 0, py, 2) > 0.86 ? 0.3 : 0), px, py);
      if (hash2((px / 6) | 0, (py / 4) | 0, 6) > 0.72 && (px % 6) < 4 && (py % 4) < 3) col = pick(C.rock, 0.75 - (py % 4) * 0.2, px, py);
    } else if (c === 'm') {
      const wet = fbm(x / 8, y / 8, seed + 44);
      col = wet > 0.56 ? pick(C.water, 0.2 + (g > 0.95 ? 0.4 : 0), px, py) : pick(C.marsh, 0.3 + wet + (g - 0.5) * 0.3, px, py);
    } else if (c === 'h') {
      // Hills: lighter turf, a lit rim to the north west and a shaded one to the south east.
      const inUp = soft(x - 3, y - 4, 13) === 'h';
      const inDown = soft(x + 4, y + 7, 13) === 'h' || charAt(s, x, y + 7) !== '.';
      col = pick(G, 0.36 + n * 0.45 + m * 0.24, px, py);
      if (!inUp && charAt(s, x - 3, y - 4) !== 'h') col = pick(G, 0.95, px, py);
      if (!inDown) col = dith(px, py, 0.75) ? mixc(G[0], C.trod[0], 0.5) : G[1];
      hgt[py * W + px] = 3;
    } else if (c === '^') {
      const st = vnoise(x / 13, y / 5, seed + 5);
      const up = soft(x, y - 5, 13) === '^';
      col = pick(C.rock, 0.3 + st * 0.7 + (g - 0.5) * 0.15 - ((py + Math.round(st * 9)) % 9 === 0 ? 0.35 : 0), px, py);
      if (!up) col = pick(G, 0.75, px, py);
      if (m > 0.62) col = pick(C.leaf, 0.2 + g * 0.4, px, py);
    } else if (c === 'T') {
      if (dith(px, py, 0.35)) col = G[0];
    } else if (c === 'r') col = pick(C.rock, 0.4 + m * 0.6, px, py);
    p.s(px, py, col);
  }
  // Things that cast a shadow.
  for (let t = 0; t < s.tiles.length; t++) {
    const c = s.tiles[t];
    if (!isUp(s, t) && c !== 'H') continue;
    const h = c === 'H' ? 15 : wallH(c) + 3;
    const x0 = off + (t % s.w) * T;
    const y0 = off + Math.floor(t / s.w) * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) hgt[(y0 + y) * W + x0 + x] = h;
  }
  const dark = hex(winter ? '#7f86b4' : '#6a5a92');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const h0 = hgt[y * W + x];
    let sh = false;
    for (let k = 2; k < 34 && !sh; k += 2) {
      const xx = x - k;
      const yy = y - Math.round(k * 0.42);
      if (xx < 0 || yy < 0) break;
      const h = hgt[yy * W + xx];
      if (h > h0 + 2 && h * 1.35 > k) sh = true;
    }
    if (sh) p.mul(x, y, dark, 0.6);
    else if (dith(x, y, 0.22)) p.mix(x, y, hex('#ffd9a0'), 0.09);
  }
  const ground = p.canvas();
  const g = ground.getContext('2d')!;
  const items: Item[] = [];
  const shadow = (sp: Sprite, x: number, y: number) => {
    const c = silhouette(sp.cv);
    g.save();
    g.globalAlpha = 0.28;
    g.imageSmoothingEnabled = false;
    g.setTransform(0.5, 0.18, -0.62, -0.26, x + off, y + off);
    g.scale(1, 1);
    g.drawImage(c, -sp.ax, -sp.ay);
    g.restore();
  };
  // Trees, also a few beyond the edge so the map does not end with a line.
  for (let ty = -PAD; ty < s.h + PAD; ty++) for (let tx = -PAD; tx < s.w + PAD; tx++) {
    const inside = tx >= 0 && ty >= 0 && tx < s.w && ty < s.h;
    const c = inside ? s.tiles[ty * s.w + tx] : charAt(s, tx * T + 12, ty * T + 12);
    const r = hash2(tx, ty, 41);
    const n = inside ? (c === 'T' ? 2 : 0) : (c === '.' || c === 'T' || c === ',' || c === 'h') && vnoise(tx / 3.1, ty / 3.1, seed) > 0.42 && r > 0.25 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const x = tx * T + 4 + hash2(tx, ty, 50 + k) * 16;
      const y = ty * T + (k ? 13 : 3) + hash2(tx, ty, 60 + k) * 9;
      const a = hash2(tx, ty, 70 + k);
      const kind = o.season === 2 ? (a < 0.45 ? 'gold' : a < 0.7 ? 'leaf' : 'pine') : winter ? (a < 0.25 ? 'bare' : 'snowpine') : a < 0.72 ? 'leaf' : 'pine';
      const sp = tree(kind, 1 + Math.floor(hash2(tx, ty, 80 + k) * 4));
      shadow(sp, x, y);
      items.push({ ...sp, x: Math.round(x), y: Math.round(y), z: y, tile: -1 });
    }
  }
  // Houses: every block of H tiles is filled with roofs two to three tiles wide.
  const done = new Set<number>();
  for (let t = 0; t < s.tiles.length; t++) {
    if (s.tiles[t] !== 'H' || done.has(t)) continue;
    let w = 1;
    while (w < 3 && t % s.w + w < s.w && s.tiles[t + w] === 'H' && !done.has(t + w)) w++;
    let run = w;
    while (t % s.w + run < s.w && s.tiles[t + run] === 'H' && !done.has(t + run)) run++;
    if (run === 4) w = 2;
    let h = 1;
    while (h < 2 && t + h * s.w < s.tiles.length && Array.from({ length: w }, (_, i) => s.tiles[t + h * s.w + i]).every((c, i) => c === 'H' && !done.has(t + h * s.w + i))) h++;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) done.add(t + j * s.w + i);
    const x = (t % s.w) * T + (w * T) / 2;
    const y = (Math.floor(t / s.w) + h) * T;
    const sp = o.tents ? tent(w * T, h * T, t) : house(w * T, h * T, t, winter, o.wood);
    items.push({ ...sp, x, y, z: y - 1, tile: t });
  }
  // Reeds in the marsh.
  for (let t = 0; t < s.tiles.length; t++) if (s.tiles[t] === 'm') for (let k = 0; k < 2; k++) {
    const x = (t % s.w) * T + hash2(t, k, 5) * T;
    const y = Math.floor(t / s.w) * T + hash2(t, k, 6) * T;
    for (let i = 0; i < 4; i++) { g.fillStyle = css(i % 2 ? C.thatch[2] : C.leaf[2]); g.fillRect(Math.round(x + off + i * 2), Math.round(y + off - 4 - (i % 3) * 2), 1, 5 + (i % 3) * 2); }
  }
  const walls = new Map<number, Item>();
  for (let t = 0; t < s.tiles.length; t++) if (isUp(s, t)) walls.set(t, wallItem(s, t, o.wood, winter));
  return { ground, items, walls };
}

const sil = new Map<HTMLCanvasElement, HTMLCanvasElement>();
export function silhouette(src: HTMLCanvasElement, color = '#2a1c40'): HTMLCanvasElement {
  let c = sil.get(src);
  if (!c) {
    c = mkCanvas(src.width, src.height);
    const g = c.getContext('2d')!;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    sil.set(src, c);
  }
  return c;
}

// ---------- walls ----------

/** One tile of a wall: its top with battlements on the outer sides and the face below it. */
export function wallItem(s: TacState, t: number, wood: boolean, winter: boolean): Item {
  const c = s.tiles[t];
  const h = wallH(c);
  const M = 6; // room for battlements around the tile
  const p = new Pix(T + 2 * M, T + h + 2 * M);
  const tx = t % s.w;
  const ty = Math.floor(t / s.w);
  const at = (dx: number, dy: number) => (tx + dx < 0 || tx + dx >= s.w || ty + dy < 0 || ty + dy >= s.h ? t : (ty + dy) * s.w + tx + dx);
  const nb = (dx: number, dy: number) => at(dx, dy) !== t && isUp(s, at(dx, dy)) && wallH(s.tiles[at(dx, dy)]) >= h - 4;
  const edge = (dx: number, dy: number) => at(dx, dy) === t;
  const [n, so, w, e] = [nb(0, -1) || edge(0, -1), nb(0, 1) || edge(0, 1), nb(-1, 0) || edge(-1, 0), nb(1, 0) || edge(1, 0)];
  // Battlements stand on the sides from which the enemy comes.
  const ds = near4(s, t).filter((u) => !isUp(s, u)).map((u) => s.depth[u]);
  const hi = Math.max(0, ...ds);
  const lo = Math.min(...ds, 99);
  const outer = (dx: number, dy: number) => { const u = at(dx, dy); return u !== t && !isUp(s, u) && (c === 'O' || lo === hi || s.depth[u] < hi); };
  const topR = wood ? C.wood.slice(2) : C.top;
  const faceR = wood ? C.wood : C.face;
  const X = tx * T;
  const Y = ty * T;
  const wear = 1 - s.hp[t] / Math.max(1, s.hpMax[t]);
  const inset = c === 'O' ? -2 : 0;
  const x0 = M + inset;
  const x1 = M + T - inset;
  const yt = M; // top surface starts here
  for (let y = yt + inset; y < yt + T - (so ? 0 : inset); y++) for (let x = x0; x < x1; x++) {
    const gx = X + x;
    const gy = Y + y;
    const m = fbm(gx / 9, gy / 9, 77);
    const joint = wood ? (w || e ? gx : gy) % 5 === 0 : (gx + ((gy / 5) | 0) * 3) % 7 === 0 || gy % 5 === 0;
    let v = 0.58 + (m - 0.5) * 0.4 - (joint ? 0.14 : 0);
    if (!w && x === x0) v = 1;
    if (!e && x === x1 - 1) v = 0.1;
    p.s(x, y, winter && m > 0.5 && !joint ? C.snow[3] : pick(topR, v, gx, gy));
  }
  if (!so) {
    const fy = yt + T - inset;
    for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) {
      const gx = X + x;
      if (wood) {
        const log = gx % 5;
        p.s(x, fy + y, pick(faceR, 0.75 - log * 0.13 - y * 0.012 + (hash2((gx / 5) | 0, 1, 2) - 0.5) * 0.15, gx, y));
      } else {
        const row = (y / 4) | 0;
        const joint = y % 4 === 3 || (gx + row * 4) % 9 === 0;
        const v = 0.78 - y * 0.022 + (hash2(((gx + row * 4) / 9) | 0, row + ty * 7, 6) - 0.5) * 0.2 - (joint ? 0.2 : 0);
        p.s(x, fy + y, y === 0 ? C.top[4] : pick(faceR, v, gx, y));
      }
      if (y === h - 1) p.s(x, fy + y, C.ink);
      if (wear > 0.12 && fbm(gx / 6, (y + ty * 30) / 6, 19) > 0.86 - wear * 0.5) p.s(x, fy + y, y % 3 ? C.ink : faceR[0]);
    }
    if (!e) for (let y = 0; y < h; y++) p.s(x1 - 1, fy + y, faceR[0]);
    if (!wood && c === '#' && hash2(tx, ty, 9) > 0.55) p.r(M + 11, fy + 4, 1, 5, C.ink);
    if (!wood && hash2(tx, ty, 12) > 0.62) for (let i = 0; i < 26; i++) { const ix = M + 3 + ((hash2(i, t, 1) * 12) | 0); const iy = (hash2(i, t, 2) * h * 0.8) | 0; p.s(ix, fy + iy, pick(C.leaf, 0.3 + hash2(i, t, 3) * 0.5, ix, iy)); }
  }
  if (wear > 0.35) for (let i = 0; i < wear * 90; i++) { const x = M + 2 + ((hash2(i, t, 21) * 20) | 0); const y = yt + 2 + ((hash2(i, t, 22) * 20) | 0); p.s(x, y, i % 3 ? faceR[0] : C.ink); }
  const merlon = (x: number, y: number, ww: number, hh: number, lit: number) => {
    if (wood) { p.r(x, y - 1, ww, hh + 1, C.wood[lit > 0.5 ? 4 : 2]); p.r(x, y - 1, 1, hh + 1, C.wood[5]); } else {
      p.r(x, y, ww, hh, lit > 0.5 ? C.top[2] : C.face[3]);
      p.r(x, y, ww, 1, C.top[4]);
      p.s(x + ww - 1, y + hh - 1, C.face[1]);
    }
    for (let i = 0; i < ww; i++) p.s(x + i, y - (wood ? 2 : 1), C.ink);
  };
  const hit = (k: number) => wear > 0.25 && hash2(k, t, 33) < wear * 0.8;
  if (outer(0, -1)) for (let k = 0; k < 3; k++) if (!hit(k)) merlon(M + 1 + k * 8, yt + inset - 3, 5, 5, 1);
  if (outer(-1, 0)) for (let k = 0; k < 3; k++) if (!hit(k + 3)) merlon(x0 - 1, yt + 1 + k * 8, 3, 5, 1);
  if (outer(1, 0)) for (let k = 0; k < 3; k++) if (!hit(k + 6)) merlon(x1 - 2, yt + 1 + k * 8, 3, 5, 0);
  if (outer(0, 1)) for (let k = 0; k < 3; k++) if (!hit(k + 9)) merlon(M + 1 + k * 8, yt + T - inset - 4, 5, 5, 1);
  if (c === 'O') { p.r(M + 9, yt + 9, 7, 6, wood ? C.wood[1] : C.wood[2]); p.r(M + 9, yt + 9, 7, 1, C.wood[4]); p.r(M + 12, yt + 10, 1, 5, C.ink); }
  if (c === 'L') for (let i = 0; i < 10; i++) p.s(M + 9 + (i % 2), yt + T + 2 + i, C.wood[4]);
  if (isGate(s, t)) gateFront(p, s, t, M, yt, h, wood, so, n);
  return { cv: p.canvas(), ax: M, ay: h + M, x: X, y: Y, z: Y, tile: t };
}

/** The doorway: seen from the south as an arch in the face, from the north as a hatch behind the battlements. */
function gateFront(p: Pix, s: TacState, t: number, M: number, yt: number, h: number, wood: boolean, south: boolean, north: boolean): void {
  if (south && north) { // gate in a wall that runs up and down: a wooden bridge over the passage
    for (let y = 0; y < 12; y++) for (let x = 0; x < T; x++) p.s(M + x, yt + 6 + y, pick(C.wood, 0.6 - (x % 4 === 0 ? 0.3 : 0), x, y));
    return;
  }
  const gone = gateGone(s, t);
  const ajar = !gone && gateOpen(s, t);
  // An open gate is a dark passage with the leaves pushed aside, a broken one keeps only splinters.
  const plank = (x: number, y: number, w: number): boolean => (gone ? hash2(x >> 1, y >> 2, t) < 0.14 : !ajar || x < 3 || x >= w - 3);
  for (let y = 4; y < T - 5; y++) for (let x = 3; x < T - 3; x++) p.s(M + x, yt + y, plank(x - 3, y, T - 6) ? pick(C.wood, 0.55 - (x % 4 === 0 ? 0.3 : 0) + (y === 4 ? 0.3 : 0), x, y) : C.ink);
  if (south) return;
  const fy = yt + T;
  p.r(M + 2, fy + 1, 20, h - 1, wood ? C.wood[1] : C.face[1]);
  p.r(M + 2, fy + 1, 20, 1, C.top[4]);
  for (let y = 0; y < h - 2; y++) for (let x = 0; x < 16; x++) {
    if (y < 3 && (x < 3 - y || x > 12 + y)) continue;
    p.s(M + 4 + x, fy + 3 + y, plank(x, y, 16) ? pick(C.wood, 0.62 - (x % 4 === 0 ? 0.35 : 0) - (y % 6 === 2 ? 0.3 : 0), x, y) : C.ink);
  }
  if (!gone && !ajar) { p.r(M + 12, fy + 3, 1, h - 3, C.ink); p.s(M + 10, fy + 11, C.gold[4]); p.s(M + 14, fy + 11, C.gold[4]); }
}

export function rubbleSprite(t: number, wood: boolean): Sprite {
  const p = new Pix(T + 12, T + 10);
  for (let k = 0; k < 30; k++) {
    const x = 3 + hash2(k, t, 1) * (T + 2);
    const y = 8 + hash2(k, t, 2) * (T - 6);
    const w = 3 + hash2(k, t, 3) * 5;
    const h = 2 + hash2(k, t, 4) * 3;
    const r = wood || k % 9 === 0 ? C.wood : k % 2 ? C.top : C.face;
    for (let j = 0; j < h + 1; j++) for (let i = 0; i < w; i++) p.s(x + i, y + j, j >= h ? C.ink : pick(r, (j < 1 ? 0.95 : 0.5) - (i / w) * 0.3, i, j));
  }
  return { cv: p.canvas(), ax: 6, ay: 6 };
}

/** Stairs and ladders lie between the ground and the top; the picture hangs from the wall's edge. */
export function linkSprite(s: TacState, k: Link): Item | null {
  const [gx, gy] = [k.g % s.w, Math.floor(k.g / s.w)];
  const [wx, wy] = [k.w % s.w, Math.floor(k.w / s.w)];
  const dx = gx - wx;
  const dy = gy - wy;
  const h = wallH(s.tiles[k.w]);
  const W = C.wood;
  if (k.kind === 'stairs') {
    if (dy === 1) { // seen from the front, against the face
      const p = new Pix(16, h + 13);
      for (let j = 0; j < h + 10; j++) for (let i = 0; i < 12; i++) p.s(2 + i, 2 + j, j % 4 === 0 ? W[5] : j % 4 === 1 ? W[4] : W[2]);
      p.r(1, 1, 1, h + 11, W[1]);
      p.r(14, 1, 1, h + 11, W[1]);
      return { cv: p.canvas(), ax: 8, ay: h + 2, x: gx * T + T / 2, y: gy * T, z: gy * T - 0.5, tile: k.w };
    }
    if (dy === -1) { // behind the wall only the head shows
      const p = new Pix(16, 14);
      for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) p.s(2 + i, 1 + j, j % 4 === 0 ? W[5] : W[2]);
      return { cv: p.canvas(), ax: 8, ay: 14, x: wx * T + T / 2, y: wy * T, z: wy * T - 13, tile: k.w };
    }
    const p = new Pix(24, h + 14);
    for (let i = 0; i < 16; i++) { const top = Math.round((i / 16) * h); for (let j = 0; j < h - top + 9; j++) p.s(dx > 0 ? 2 + i : 21 - i, 2 + top + j, j === 0 ? W[5] : i % 4 === 0 ? W[1] : j < 9 ? W[3] : W[2]); }
    p.outline();
    return { cv: p.canvas(), ax: dx > 0 ? 2 : 22, ay: h + 5, x: dx > 0 ? gx * T : wx * T, y: gy * T + T / 2, z: gy * T + 13, tile: k.w };
  }
  if (k.kind === 'secret') return null;
  // Ladder: from the foot to a little above the top.
  const x0 = gx * T + T / 2 - dx * 4;
  const y0 = gy * T + T / 2 - (dy < 0 ? -6 : 0);
  const x1 = wx * T + T / 2 + dx * 10;
  const y1 = wy * T + T / 2 + dy * 9 - h - 5;
  const L = Math.min(x0, x1) - 6;
  const Tt = Math.min(y0, y1) - 4;
  const p = new Pix(Math.abs(x0 - x1) + 13, Math.abs(y0 - y1) + 9);
  const side = Math.abs(dx) ? 0 : 3;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n) - L;
    const y = Math.round(y0 + ((y1 - y0) * i) / n) - Tt;
    if (side) { p.s(x - 3, y, W[5]); p.s(x + 3, y, W[4]); p.s(x + 4, y, C.ink); p.s(x - 4, y, C.ink); if (i % 3 === 1) p.r(x - 2, y, 5, 1, W[4]); }
    else { p.s(x, y - 2, W[5]); p.s(x, y + 2, W[4]); p.s(x, y + 3, C.ink); if (i % 3 === 1) p.r(x, y - 1, 1, 3, W[4]); }
  }
  return { cv: p.canvas(), ax: 0, ay: 0, x: L, y: Tt, z: dy > 0 ? gy * T + 1 : dy < 0 ? wy * T - 1 : gy * T + 1, tile: k.w };
}

// ---------- houses and trees ----------

function house(w: number, h: number, seed: number, winter: boolean, wood: boolean): Sprite {
  const roof = winter ? C.snow : [C.tile, C.shingle, C.tile, C.thatch][Math.floor(hash2(seed, 3) * (wood ? 4 : 3.4))];
  const top = 12;
  const p = new Pix(w + 8, h + top + 8);
  const x = 5;
  const y = h + top + 5;
  const ww = w - 3;
  const wh = 11;
  const rh = h - 2;
  const rt = y - wh - rh;
  const wall = wood ? C.wood.slice(1) : C.plaster;
  for (let j = 0; j < wh; j++) for (let i = 0; i < ww; i++) p.s(x + i, y - wh + j, pick(wall, 0.78 - (j < 2 ? 0.4 : 0) - (i / ww) * 0.2 - (wood && i % 4 === 0 ? 0.25 : 0), x + i, j));
  if (!wood) for (let i = 0; i < ww; i += 9) p.r(x + i, y - wh, 1, wh, C.wood[1]);
  for (let j = 0; j < rh; j++) for (let i = -1; i < ww + 1; i++) {
    const ridge = Math.round(rh * 0.42);
    const row = (j / 3) | 0;
    let v = (j < ridge ? 0.98 - (j / ridge) * 0.12 : 0.66 - ((j - ridge) / (rh - ridge)) * 0.36) + (hash2(((i + row * 3) / 4) | 0, row, seed) - 0.5) * 0.2 - (j % 3 === 2 ? 0.16 : 0);
    if (i < 1) v += 0.15;
    if (i > ww - 2) v -= 0.25;
    if (j === ridge) v = 1;
    p.s(x + i, rt + j, pick(roof, v, x + i, rt + j));
  }
  const door = 4 + Math.floor(hash2(seed, 5) * (ww - 14));
  p.r(x + door, y - 8, 5, 8, C.wood[1]);
  p.r(x + door, y - 8, 5, 1, C.wood[3]);
  p.s(x + door + 3, y - 4, C.gold[3]);
  for (let i = 5; i < ww - 4; i += 9) if (Math.abs(i - door - 1) > 6) { p.r(x + i, y - 8, 3, 3, hex('#ffd36b')); p.s(x + i + 1, y - 8, hex('#ffefb0')); p.r(x + i - 1, y - 8, 1, 3, C.wood[1]); }
  const ch = 6 + Math.floor(hash2(seed, 6) * (ww - 16));
  p.r(x + ch, rt - 4, 5, 9, C.rock[2]);
  p.r(x + ch, rt - 4, 1, 9, C.rock[4]);
  p.r(x + ch, rt - 5, 5, 1, C.rock[1]);
  p.outline();
  return { cv: p.canvas(), ax: Math.round((w + 8) / 2), ay: y };
}

function tent(w: number, h: number, seed: number): Sprite {
  const p = new Pix(w + 8, h + 18);
  const y = h + 15;
  const n = Math.max(1, Math.round(w / 26));
  for (let row = 0; row < Math.max(1, Math.round(h / 24)); row++) for (let k = 0; k < n; k++) {
    const cx = 4 + ((k + 0.5) * w) / n;
    const by = y - (Math.max(1, Math.round(h / 24)) - 1 - row) * 22;
    const col = hash2(seed + k, row, 4) > 0.6 ? C.red : C.canvas;
    for (let j = 0; j < 20; j++) {
      const q = 2 + Math.round(j * 0.5);
      for (let i = -q; i <= q; i++) p.s(cx + i, by - 20 + j, pick(col, 0.85 - ((i + q) / (2 * q)) * 0.6 - (i % 5 === 0 ? 0.12 : 0), cx + i, j));
    }
    for (let j = 0; j < 9; j++) p.r(cx - 1 - (j >> 2), by - 9 + j, 2 + (j >> 1), 1, C.ink);
    p.r(cx, by - 24, 1, 5, C.wood[4]);
    p.r(cx + 1, by - 24, 3, 2, C.gold[3]);
  }
  p.outline();
  return { cv: p.canvas(), ax: Math.round((w + 8) / 2), ay: y };
}

const trees = new Map<string, Sprite>();
function tree(kind: string, v: number): Sprite {
  const had = trees.get(kind + v);
  if (had) return had;
  const p = new Pix(34, 42);
  const m = 17;
  const y = 39;
  if (kind === 'pine' || kind === 'snowpine') {
    p.r(m - 1, y - 6, 2, 7, C.wood[1]);
    for (let t = 0; t < 4; t++) for (let j = 0; j < 11 - t; j++) {
      const q = Math.round((10 - t * 2) * (1 - j / (11 - t)) + (hash2(j, t, v) - 0.5) * 2);
      for (let i = -q; i <= q; i++) {
        const l = 0.72 - ((i + q) / (2 * q + 1)) * 0.6 + (j < 2 ? -0.25 : 0.05);
        p.s(m + i, y - 5 - t * 7 - j, kind === 'snowpine' && j > 3 && hash2(i, j + t * 9, v) > 0.45 ? pick(C.snow, l + 0.3, i + 20, j) : pick(C.pine, l, i + 20, j));
      }
    }
  } else if (kind === 'bare') {
    p.r(m - 1, y - 14, 2, 15, C.wood[1]);
    for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.27 + (hash2(i, v) - 0.5) * 0.3; const l = 9 + hash2(i, v, 2) * 9; p.line(m, y - 12 - (i % 3) * 2, m + Math.cos(a) * l, y - 13 + Math.sin(a) * l, C.wood[i % 2 ? 1 : 2]); }
  } else {
    const r = kind === 'gold' ? C.gold : C.leaf;
    p.r(m - 1, y - 10, 3, 11, C.wood[1]);
    p.r(m - 1, y - 10, 1, 11, C.wood[3]);
    const bl = Array.from({ length: 7 }, (_, k) => [m + (hash2(k, v, 1) - 0.5) * 15, y - 18 - hash2(k, v, 2) * 11, 5 + hash2(k, v, 3) * 3.5]).sort((a, b) => b[1] - a[1]);
    for (const [bx, by, br] of bl) for (let j = -br; j <= br; j++) for (let i = -br; i <= br; i++) {
      if ((i * i + j * j) / (br * br) > 1 - hash2((bx + i) | 0, (by + j) | 0, v) * 0.3) continue;
      p.s(bx + i, by + j, pick(r, 0.6 - (i / br) * 0.3 - (j / br) * 0.3 + (hash2(((bx + i) / 2) | 0, ((by + j) / 2) | 0, 5) - 0.5) * 0.35, (bx + i) | 0, (by + j) | 0));
    }
  }
  p.outline();
  const sp = { cv: p.canvas(), ax: m, ay: y };
  trees.set(kind + v, sp);
  return sp;
}

// ---------- small things drawn every frame ----------

const memo = new Map<string, Sprite>();
const once = (key: string, make: () => Sprite): Sprite => {
  let v = memo.get(key);
  if (!v) memo.set(key, (v = make()));
  return v;
};

/** Banner on a pole, four frames of waving. */
export function flag(col: RGB[], f: number, tall = false): Sprite {
  return once(`flag${col[2].join()}${f}${tall}`, () => {
    const h = tall ? 44 : 24;
    const p = new Pix(20, h);
    p.r(3, 2, 1, h - 3, C.wood[4]);
    p.r(2, 1, 3, 2, C.gold[4]);
    for (let x = 0; x < 13; x++) {
      const a = x * 0.55 - f * 1.57;
      const o = Math.round(Math.sin(a) * (0.4 + x * 0.09));
      for (let j = 0; j < 9; j++) if (!(x > 9 && Math.abs(j - 4) < (x - 9) * 1.5)) p.s(4 + x, 3 + j + o, col[Math.cos(a) > 0.4 ? 3 : Math.cos(a) < -0.4 ? 1 : 2]);
    }
    for (let i = 0; i < 4; i++) p.s(7 + i, 7, C.gold[4]);
    p.outline();
    return { cv: p.canvas(), ax: 3, ay: h - 1 };
  });
}

/** Siege engines; `a` is 0 at rest, 1 just after the shot or blow. Drawn facing right, mirrored for left. */
export function engine(kind: string, a: number, team: RGB[]): Sprite {
  const st = Math.round(a * 3);
  return once(`${kind}${st}${team[2].join()}`, () => {
    const p = new Pix(kind === 'tower' ? 40 : 46, kind === 'tower' ? 62 : 40);
    const W = C.wood;
    const m = 23;
    const y = 36;
    const wheel = (x: number, yy: number, r = 4) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r + 0.2) p.s(x + i, yy + j, d > r - 1.2 ? W[1] : i === 0 || j === 0 ? W[4] : W[2]); }
      p.s(x, yy, C.steel[2]);
    };
    if (kind === 'ram') {
      const push = st * 2;
      p.r(m - 12 + push, y - 8, 30, 4, W[2]);
      p.r(m - 12 + push, y - 8, 30, 1, W[4]);
      p.r(m + 16 + push, y - 9, 4, 6, C.steel[1]);
      p.r(m + 16 + push, y - 9, 4, 1, C.steel[3]);
      for (let j = 0; j < 15; j++) for (let i = -15; i < 13; i++) p.s(m + i, y - 26 + j, pick(j < 7 ? C.wood : C.wood, (j < 7 ? 0.85 : 0.5) - (i % 5 === 0 ? 0.25 : 0) + (hash2((i / 5) | 0, j > 6 ? 1 : 0, 3) - 0.5) * 0.2, i + 20, j));
      p.r(m - 15, y - 20, 28, 1, W[5]);
      p.r(m - 14, y - 11, 1, 9, W[1]);
      p.r(m + 11, y - 11, 1, 9, W[1]);
      p.r(m - 3, y - 25, 5, 4, team[2]);
      wheel(m - 10, y - 2);
      wheel(m + 8, y - 2);
    } else if (kind === 'catapult') {
      p.r(m - 14, y - 7, 28, 3, W[3]);
      p.r(m - 14, y - 7, 28, 1, W[5]);
      p.line(m - 2, y - 7, m + 4, y - 19, W[2]);
      p.line(m - 1, y - 7, m + 5, y - 19, W[4]);
      p.line(m + 11, y - 7, m + 4, y - 19, W[2]);
      const ang = [-2.55, -1.2, -1.5, -2][st];
      const ex = m + 3 + Math.cos(ang) * 19;
      const ey = y - 15 + Math.sin(ang) * 19;
      p.line(m + 6, y - 11, ex, ey, W[5]);
      p.line(m + 6, y - 10, ex, ey + 1, W[3]);
      p.r(ex - 2, ey - 1, 5, 3, W[2]);
      if (st === 0) p.r(ex - 1, ey - 3, 4, 3, C.rock[3]);
      wheel(m - 10, y - 3);
      wheel(m + 10, y - 3);
    } else if (kind === 'cannon') {
      const back = st * 2;
      p.line(m - 14 - back, y - 2, m - 2 - back, y - 8, W[3]);
      p.line(m - 14 - back, y - 1, m - 2 - back, y - 7, W[1]);
      for (let j = 0; j < 6; j++) p.r(m - 8 - back, y - 13 + j, 24, 1, pick(C.steel, 0.55 - j * 0.1, j, 0));
      p.r(m + 14 - back, y - 14, 3, 8, C.steel[1]);
      p.r(m - 9 - back, y - 13, 2, 6, C.gold[2]);
      wheel(m - 1 - back, y - 4, 5);
    } else if (kind === 'ballista') {
      p.line(m - 6, y, m, y - 8, W[2]);
      p.line(m + 6, y, m, y - 8, W[3]);
      p.r(m - 10, y - 10, 21, 2, W[4]);
      const pull = st ? 3 : -4;
      p.line(m + 5, y - 18, m + 8, y - 13, W[5]);
      p.line(m + 8, y - 13, m + 8, y - 6, W[4]);
      p.line(m + 8, y - 6, m + 5, y - 1, W[3]);
      p.line(m + 5, y - 18, m + pull, y - 10, C.cream);
      p.line(m + pull, y - 10, m + 5, y - 1, C.cream);
      if (!st) { p.line(m - 5, y - 11, m + 13, y - 11, C.steel[3]); }
    } else if (kind === 'cauldron') {
      const tilt = st ? 3 : 0;
      p.r(m - 9, y - 13, 2, 14, W[2]);
      p.r(m + 7, y - 13, 2, 14, W[2]);
      p.r(m - 9, y - 14, 18, 2, W[4]);
      for (let j = 0; j < 8; j++) { const q = [6, 6, 6, 6, 5, 5, 4, 2][j]; for (let i = -q; i <= q; i++) p.s(m + i, y - 10 + j + (i > 0 ? (tilt * i) >> 3 : 0), pick(C.slate, 0.7 - (i + q) / (2 * q) * 0.6, i + 9, j)); }
      p.r(m - 5, y - 10, 11, 1, st ? C.slate[1] : hex('#ff9a4a'));
      if (!st) { p.s(m - 2, y - 12, hex('#ffe28a')); p.r(m - 3, y - 1, 6, 2, hex('#e2583f')); p.r(m - 1, y - 2, 3, 2, hex('#ffd36b')); }
    } else if (kind === 'tower') {
      const x = 6;
      const w = 27;
      const base = 58;
      for (let j = 0; j < 42; j++) for (let i = 0; i < w; i++) p.s(x + i, base - 4 - j, pick(C.wood, 0.6 - (i / w) * 0.25 - (j % 7 === 0 ? 0.35 : 0) + (hash2((i / 6) | 0, (j / 7) | 0, 8) - 0.5) * 0.25, i, j));
      for (let j = 0; j < 14; j++) p.r(x, base - 46 - 4 + j, w, 1, pick(C.wood, 0.95 - j * 0.03, 1, j));
      for (let k = 0; k < 4; k++) p.r(x + 1 + k * 7, base - 54, 4, 5, W[4]);
      for (let k = 0; k < 2; k++) p.r(x + 6 + k * 11, base - 30, 3, 5, C.ink);
      p.r(x + 9, base - 22, 9, 10, team[2]);
      p.r(x + 9, base - 22, 9, 1, team[3]);
      p.r(x + 12, base - 19, 3, 4, C.cream);
      if (st) { p.r(x + 5, base - 52, 17, 3, W[5]); }
      wheel(x + 4, base - 2);
      wheel(x + w - 5, base - 2);
      p.outline();
      return { cv: p.canvas(), ax: 19, ay: base };
    }
    p.outline();
    return { cv: p.canvas(), ax: m, ay: y };
  });
}

export function stakes(): Sprite {
  return once('stakes', () => {
    const p = new Pix(32, 26);
    for (let k = 0; k < 6; k++) { const x = 3 + k * 5; const lean = k % 2 ? 2 : -1; p.line(x, 22, x + lean, 6, C.wood[4]); p.line(x + 1, 22, x + 1 + lean, 7, C.wood[2]); p.s(x + lean, 5, C.wood[5]); }
    p.r(2, 15, 28, 1, C.wood[1]);
    p.outline();
    return { cv: p.canvas(), ax: 16, ay: 21 };
  });
}
export function pits(seen: boolean): Sprite {
  return once(`pits${seen}`, () => {
    const p = new Pix(24, 24);
    for (const [x, y] of [[6, 6], [16, 8], [8, 16], [17, 18]]) for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) if ((i * i) / 16 + (j * j) / 9 <= 1) p.s(x + i, y + j, seen ? (j < -1 ? C.trod[1] : C.ink) : (i + j) & 1 ? C.leaf[2] : C.trod[2]);
    if (seen) for (const [x, y] of [[6, 6], [16, 8], [8, 16], [17, 18]]) { p.r(x - 1, y - 3, 1, 4, C.wood[4]); p.r(x + 2, y - 2, 1, 4, C.wood[4]); }
    return { cv: p.canvas(), ax: 12, ay: 12 };
  });
}
export const FIRE = ramp(['#8a2a3c', '#e2583f', '#ff9a4a', '#ffd36b', '#fff3d8']);
