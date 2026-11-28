// Procedural 64x64 map from a seed: value noise layers for water, forest, rock and fertile soil.

import { BALANCE } from '../config/balance';
import { T } from '../config/terrain';
import { createRng, nextFloat, type RngState } from './rng';
import type { MapState } from './state';

function makeNoise(rng: RngState, w: number, h: number, cell: number): (x: number, y: number) => number {
  const gw = Math.ceil(w / cell) + 2;
  const gh = Math.ceil(h / cell) + 2;
  const grid: number[] = [];
  for (let i = 0; i < gw * gh; i++) grid.push(nextFloat(rng));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell;
    const fy = y / cell;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const g = (gx: number, gy: number) => grid[gy * gw + gx];
    const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * tx;
    const b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
}

function octaves(rng: RngState, w: number, h: number, cell: number): (x: number, y: number) => number {
  const n1 = makeNoise(rng, w, h, cell);
  const n2 = makeNoise(rng, w, h, cell / 2);
  return (x, y) => n1(x, y) * 0.7 + n2(x, y) * 0.3;
}

/** Centre of the start area (keep position is derived from it). */
export function startCenter(size: number): { x: number; y: number } {
  return { x: Math.floor(size / 2), y: Math.floor(size / 2) };
}

export function generateMap(seed: number, size = BALANCE.map.size): MapState {
  const rng = createRng(seed ^ 0x9e3779b9);
  const w = size;
  const h = size;
  const water = octaves(rng, w, h, 16);
  const forest = octaves(rng, w, h, 10);
  const rock = octaves(rng, w, h, 8);
  const fertile = octaves(rng, w, h, 9);
  const c = startCenter(size);
  const terrain: number[] = new Array(w * h);
  const logs: number[] = new Array(w * h).fill(0);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const d = Math.hypot(x - c.x, y - c.y);
      const clear = d <= BALANCE.map.startClearRadius;
      let t: number = T.grass;
      if (!clear && water(x, y) < 0.27) t = T.water;
      else if (!clear && rock(x, y) > 0.72) t = T.rock;
      else if (!clear && forest(x, y) > 0.58) t = T.forest;
      else if (fertile(x, y) > 0.64 && d > 4) t = T.fertile;
      terrain[i] = t;
      if (t === T.forest) logs[i] = BALANCE.map.logsPerTree;
    }
  }

  // Guarantee every resource near the start so the opening is always playable.
  const ensure = (type: number, ox: number, oy: number, r: number) => {
    for (let y = oy - r; y <= oy + r; y++)
      for (let x = ox - r; x <= ox + r; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (Math.hypot(x - ox, y - oy) > r) continue;
        const i = y * w + x;
        terrain[i] = type;
        logs[i] = type === T.forest ? BALANCE.map.logsPerTree : 0;
      }
  };
  const r0 = BALANCE.map.startClearRadius;
  ensure(T.forest, c.x - r0 - 3, c.y - 2, 3);
  ensure(T.rock, c.x + r0 + 3, c.y - 5, 2);
  ensure(T.fertile, c.x + 2, c.y + r0 + 1, 3);

  return { w, h, terrain, logs };
}
