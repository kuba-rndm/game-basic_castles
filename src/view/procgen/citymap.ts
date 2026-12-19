// Procedural city map for crisis mode (G5 pixel style, top-down): wall, gates, quarters of houses, church and
// castle, redrawn every turn from the state of each quarter (sim/crisis/districts.ts). Layout: config/citymap.ts.

import { CITY_MAP, MAP_H, MAP_W, MAP_WALL as W, type CityMapDef, type District } from '../../config/citymap';
import type { DistrictLoad } from '../../sim/crisis/districts';
import { DOOR, GOLD, LORD, R, SNOW } from './palette';
import { dith, pick, Px, rng, vnoise, type RGB } from './pixel';

export interface CityMapState {
  kind: 'plague' | 'frost' | 'famine' | 'fire' | 'siege';
  load: Record<string, DistrictLoad>;
  /** Share of the starting population that died so far (graves by the church). */
  dead: number;
  order: number;
  /** Siege: enemy strength relative to the start (size of the camp). */
  enemy: number;
  /** Famine: the harvest is in (fields turn gold). */
  harvested: boolean;
  /** Frost: share of mill capacity that runs (1 = all wheels turn). */
  milled: number;
  /** Decrees in force (map details: quarantine huts, burial pits, sleds, bucket chain...). */
  decrees: string[];
}

const CHAR: RGB[] = [[30, 24, 34], [48, 38, 48], [66, 54, 62], [84, 70, 76]];
const SICK: RGB = [214, 44, 44];
const noise = vnoise(7, 13);
const fine = vnoise(3, 5);

/** Inside the town wall, `shrink` pixels from its outer face. */
function inTown(x: number, y: number, shrink = 0): boolean {
  const x0 = W.x0 + shrink, y0 = W.y0 + shrink, x1 = W.x1 - shrink, y1 = W.y1 - shrink;
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const c = W.cut;
  return x - x0 + (y - y0) >= c && x1 - x + (y - y0) >= c && x - x0 + (y1 - y) >= c && x1 - x + (y1 - y) >= c;
}

function gateXY(g: { side: string; at: number }): [number, number] {
  return g.side === 'n' ? [g.at, W.y0 + 1] : g.side === 's' ? [g.at, W.y1 - 1] : g.side === 'w' ? [W.x0 + 1, g.at] : [W.x1 - 1, g.at];
}

function riverAt(def: CityMapDef, x: number, y: number): boolean {
  if (def.river === 'south') return Math.abs(y - (132 + Math.sin(x / 19) * 2)) < 4.5;
  if (def.river === 'east') return Math.abs(x - (231 + Math.sin(y / 15) * 3)) < 6;
  return false;
}

function box(g: Px, x: number, y: number, w: number, h: number, c: (x: number, y: number) => RGB): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, c(x + i, y + j));
}

/** A roof seen from above: light ridge side, dark eaves, a shadow on the ground to the south-east. */
function house(g: Px, x: number, y: number, w: number, h: number, r: RGB[]): void {
  for (let i = 1; i <= w; i++) g.set(x + i, y + h, [52, 44, 70]);
  for (let j = 1; j <= h; j++) g.set(x + w, y + j, [52, 44, 70]);
  box(g, x, y, w, h, (_px, py) => r[py - y < h / 2 ? 3 : 2]);
  for (let i = 0; i < w; i++) g.set(x + i, y + h - 1, r[1]);
  g.set(x, y, r[4]);
}

function tower(g: Px, cx: number, cy: number, roof: RGB[]): void {
  box(g, cx - 3, cy - 3, 7, 7, (x, y) => (x === cx - 3 || y === cy - 3 ? R.stone[4] : x === cx + 3 || y === cy + 3 ? R.stone[1] : R.stone[3]));
  box(g, cx - 1, cy - 1, 3, 3, (x, y) => roof[x === cx - 1 || y === cy - 1 ? 4 : 2]);
}

function tent(g: Px, x: number, y: number): void {
  for (let k = 0; k < 3; k++) for (let i = -k; i <= k; i++) g.set(x + i, y + k, i === k ? R.wall[1] : R.wall[4 - (k % 2)]);
  g.set(x, y - 1, [226, 190, 60]);
}

function tree(g: Px, x: number, y: number, winter: boolean, r: RGB[]): void {
  g.set(x + 1, y + 2, [52, 44, 70]);
  g.set(x, y, r[winter ? 4 : 3]); g.set(x + 1, y, r[2]); g.set(x, y + 1, r[2]); g.set(x + 1, y + 1, r[1]);
  if (winter) g.set(x, y, SNOW[5]);
}

interface Lot { x: number; y: number; w: number; h: number; key: number; roof: RGB[] }

/** House lots of a quarter in the order trouble reaches them (closest to `from` first, with some scatter). */
function lots(id: string, d: District, from: [number, number], scatter: number, blocked: (x: number, y: number) => boolean): Lot[] {
  const r = rng(`lots-${id}-${d.id}`);
  const out: Lot[] = [];
  for (let y = d.y; y + 4 <= d.y + d.h; y += 6)
    for (let x = d.x + ((y / 6) % 2 ? 1 : 0); x + 5 <= d.x + d.w; x += 7) {
      const w = 4 + (r() < 0.55 ? 1 : 0);
      const h = 3 + (r() < 0.4 ? 1 : 0);
      const roof = [R.red, R.red, R.slate, R.thatch, R.wood][Math.floor(r() * 5)];
      const key = Math.hypot(x - from[0], y - from[1]) + r() * scatter;
      if (r() < 0.07 || blocked(x, y) || blocked(x + w, y + h)) continue;
      out.push({ x, y, w, h, key, roof });
    }
  return out.sort((a, b) => a.key - b.key);
}

export function drawCityMap(id: string, def: CityMapDef, st: CityMapState): HTMLCanvasElement {
  const g = new Px(MAP_W, MAP_H);
  const winter = st.kind === 'frost';
  const r = rng(`map-${id}`);
  const on = (d: string) => st.decrees.includes(d);
  const church = def.church;
  const castleD = def.districts.find((d) => d.outside);

  // Ground outside: meadows, snow, or the drowned fields of the famine year.
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      const n = noise(x, y);
      if (st.kind === 'famine') {
        const strip = Math.floor((x + Math.floor(y / 24) * 9) / 26) % 2;
        const furrow = (strip ? x : y) % 3 === 0;
        const puddle = !st.harvested && fine(x, y * 1.6) > 0.7;
        g.set(x, y, st.harvested ? pick(R.wheat, 0.35 + n * 0.4 - (furrow ? 0.15 : 0), x, y) : puddle ? pick(R.slate, 0.45 + n * 0.2, x, y) : pick(R.soil, (furrow ? 0.12 : 0.3) + n * 0.15, x, y));
      } else g.set(x, y, winter ? pick(SNOW, 0.6 + n * 0.35, x, y) : pick(R.grass[1], 0.38 + n * 0.3, x, y));
    }

  // River or frozen river.
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++)
      if (riverAt(def, x, y)) g.set(x, y, winter ? pick(R.ice, 0.55 + fine(x, y) * 0.4, x, y) : pick(R.water, 0.3 + fine(x * 0.6, y) * 0.45, x, y));

  // Spilberk: a hill outside the walls.
  if (castleD) {
    const cx = castleD.x + castleD.w / 2, cy = castleD.y + castleD.h / 2;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < W.x0 - 2; x++) {
      const dd = Math.hypot((x - cx) / 1.25, y - cy);
      if (dd < 26) g.set(x, y, pick(R.grass[2], 0.75 - dd / 60 + (Math.round(dd) % 8 === 0 ? -0.18 : 0), x, y));
    }
  }

  // Roads from the gates to the edge of the map (bridge over the river).
  const road = (x: number, y: number) => g.set(x, y, riverAt(def, x, y) ? pick(R.wood, 0.55 + ((x + y) % 2) * 0.2, x, y) : pick(winter ? R.pathSnow : R.path, 0.45 + fine(x, y) * 0.3, x, y));
  for (const gt of def.gates) {
    const [gx, gy] = gateXY(gt);
    if (gt.side === 'n') for (let y = 0; y < gy; y++) for (let k = -1; k <= 1; k++) road(gx + k + Math.round(Math.sin(y / 6)), y);
    if (gt.side === 's') for (let y = gy; y < MAP_H; y++) for (let k = -1; k <= 1; k++) road(gx + k + Math.round(Math.sin(y / 6)), y);
    if (gt.side === 'w') for (let x = castleD ? castleD.x + castleD.w : 0; x < gx; x++) for (let k = -1; k <= 1; k++) road(x, gy + k + Math.round(Math.sin(x / 7)));
    if (gt.side === 'e') for (let x = gx; x < MAP_W; x++) for (let k = -1; k <= 1; k++) road(x, gy + k + Math.round(Math.sin(x / 7)));
  }

  // Trees and woods outside (the frost town has its forest in the north-west; felling leaves stumps).
  const freeOutside = (x: number, y: number) => !inTown(x, y, -5) && !riverAt(def, x, y) && !riverAt(def, x + 2, y + 2) && !(castleD && Math.hypot(x - castleD.x - 13, y - castleD.y - 11) < 24);
  if (st.kind !== 'famine' && st.kind !== 'siege')
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(r() * MAP_W), y = Math.floor(r() * MAP_H);
      const forest = winter && x < 44 && y < 60;
      if (!freeOutside(x, y) || (!forest && r() < 0.6)) continue;
      const p = g.get(x, y);
      if (p && p[0] > 180 && !winter) continue; // keep the roads clear
      if (forest && on('woodcut') && i % 2) { g.set(x, y + 1, R.wood[2]); g.set(x + 1, y + 1, R.wood[1]); } else tree(g, x, y, winter, forest ? R.conifer : R.leafSummer);
    }
  if (winter) for (let i = 0; i < 60; i++) {
    const x = 2 + Math.floor(r() * 42), y = 2 + Math.floor(r() * 60);
    if (!freeOutside(x, y)) continue;
    if (on('woodcut') && i % 2) { g.set(x, y + 1, R.wood[2]); g.set(x + 1, y + 1, R.wood[1]); } else tree(g, x, y, true, R.conifer);
  }

  // Town ground and streets.
  for (let y = W.y0; y <= W.y1; y++) for (let x = W.x0; x <= W.x1; x++) if (inTown(x, y)) g.set(x, y, pick(winter ? R.pathSnow : R.path, 0.3 + fine(x, y) * 0.35, x, y));
  // Paved square around the church.
  box(g, church.x - 4, church.y - 3, 34, 22, (x, y) => pick(R.stone, 0.62 + ((x + y) % 2) * 0.08 + fine(x, y) * 0.1, x, y));

  // Quarters: houses in the order trouble reaches them.
  const start = def.districts.reduce((a, b) => (b.rank < a.rank ? b : a));
  const from: [number, number] = [start.x + start.w / 2, start.y + start.h / 2];
  const blocked = (x: number, y: number) =>
    (x >= church.x - 5 && x <= church.x + 30 && y >= church.y - 4 && y <= church.y + 19) || (x >= def.castle.x - 2 && x <= def.castle.x + 23 && y >= def.castle.y - 2 && y <= def.castle.y + 19) || !inTown(x, y, 6);
  let fr = 0;
  const flamesAt: [number, number][] = [];
  for (const d of def.districts) {
    if (d.outside) continue;
    const L = st.load[d.id] ?? { weight: 0, hit: 0, lost: 0 };
    const list = lots(id, d, d === start ? [d.x + d.w / 2, d.y + d.h / 2] : from, st.kind === 'fire' ? 6 : 40, blocked);
    const nLost = Math.round(L.lost * list.length);
    const share = st.kind === 'plague' ? Math.min(1, L.hit * CITY_MAP.household) : L.hit;
    const nHit = L.hit > 0 ? Math.max(1, Math.round(share * list.length)) : 0;
    list.forEach((h, i) => {
      if (st.kind === 'siege') return house(g, h.x, h.y, h.w, h.h, h.roof);
      if (i < nLost) {
        box(g, h.x, h.y, h.w, h.h, (x, y) => CHAR[(x * 3 + y * 5) % 3]);
        g.set(h.x + 1, h.y + 1, CHAR[3]);
        return;
      }
      const hit = i < nLost + nHit;
      if (winter) {
        // Snow on every roof; a house with firewood smokes, a cold one lies blue and dead.
        house(g, h.x, h.y, h.w, h.h, hit ? R.ice : h.roof);
        for (let k = 0; k < h.w; k++) g.set(h.x + k, h.y, hit ? R.slate[3] : SNOW[5]);
        if (hit) box(g, h.x + 1, h.y + 1, h.w - 2, h.h - 2, () => R.slate[2]);
        else { g.set(h.x + h.w - 2, h.y - 1, R.stone[3]); g.set(h.x + h.w - 1, h.y - 2, R.stone[4]); g.set(h.x + h.w - 2, h.y + 1, [255, 170, 70]); }
        return;
      }
      house(g, h.x, h.y, h.w, h.h, hit && st.kind === 'famine' ? R.stone : h.roof);
      if (!hit) return;
      if (st.kind === 'plague') {
        box(g, h.x, h.y, h.w, h.h, (x, y) => (x === h.x + 2 || y === h.y + 1 ? SICK : [250, 240, 228]));
      } else if (st.kind === 'famine') {
        box(g, h.x + 1, h.y + 1, h.w - 2, h.h - 2, () => R.stone[0]);
      } else if (st.kind === 'fire') {
        box(g, h.x, h.y, h.w, h.h, (x, y) => ((x * 7 + y * 3 + fr++) % 3 === 0 ? [255, 236, 150] : (x + y) % 2 ? [255, 160, 60] : [226, 84, 46]));
        flamesAt.push([h.x + 2, h.y]);
      }
    });
  }

  // Church with its tower and the graveyard: one cross for every part of the town that died.
  house(g, church.x, church.y, 9, 14, R.slate);
  box(g, church.x + 1, church.y - 3, 7, 6, (x, y) => (x === church.x + 1 || y === church.y - 3 ? R.wall[4] : R.wall[2]));
  g.set(church.x + 4, church.y - 1, GOLD); g.set(church.x + 4, church.y, GOLD); g.set(church.x + 3, church.y - 1, GOLD); g.set(church.x + 5, church.y - 1, GOLD);
  const gy0 = church.y + 1;
  box(g, church.x + 12, gy0, 16, 13, (x, y) => (x === church.x + 12 || x === church.x + 27 || y === gy0 || y === gy0 + 12 ? R.wood[1] : winter ? pick(SNOW, 0.7, x, y) : pick(R.grass[2], 0.45, x, y)));
  const graves = Math.min(18, Math.round(st.dead * 110));
  for (let i = 0; i < graves; i++) {
    const x = church.x + 14 + (i % 6) * 2 + (i % 6 > 2 ? 1 : 0), y = gy0 + 2 + Math.floor(i / 6) * 4;
    g.set(x, y, R.wall[4]); g.set(x, y + 1, R.wall[3]); g.set(x, y + 2, R.soil[0]);
  }
  if (on('warmrooms')) for (let k = 0; k < 5; k++) g.set(church.x + 8 + Math.floor(k / 2), church.y + 4 - k * 2, R.stone[k < 3 ? 3 : 4]);

  // Castle: keep with the lord's banner inside its own wall.
  const cx = def.castle.x, cy = def.castle.y;
  const hurt = castleD ? st.load[castleD.id]?.hit ?? 0 : 0;
  box(g, cx, cy, 22, 18, (x, y) => {
    const edge = x < cx + 2 || y < cy + 2 || x > cx + 19 || y > cy + 15;
    if (edge && hurt > 0 && fine(x * 2.3, y * 2.3) < hurt * 0.75) return pick(R.soil, 0.25 + ((x + y) % 3) * 0.1, x, y);
    return edge ? R.stone[(x + y) % 4 === 0 ? 4 : 3] : pick(R.stone, 0.42 + fine(x, y) * 0.15, x, y);
  });
  for (const [tx, ty] of [[cx, cy], [cx + 21, cy], [cx, cy + 17], [cx + 21, cy + 17]]) box(g, tx - 1, ty - 1, 3, 3, () => R.stone[4]);
  house(g, cx + 6, cy + 5, 10, 8, R.slate);
  g.set(cx + 11, cy + 2, DOOR); g.set(cx + 11, cy + 3, DOOR); g.set(cx + 12, cy + 2, LORD); g.set(cx + 13, cy + 2, GOLD); g.set(cx + 12, cy + 3, LORD);

  // Town wall with towers; in a siege every sector crumbles as much as its quarter says.
  const sectors = def.districts.filter((d) => !d.outside);
  const breach = (x: number, y: number) => {
    if (st.kind !== 'siege') return false;
    let best = sectors[0], bd = 1e9;
    for (const d of sectors) {
      const dd = Math.hypot(Math.max(d.x - x, 0, x - d.x - d.w), Math.max(d.y - y, 0, y - d.y - d.h));
      if (dd < bd) { bd = dd; best = d; }
    }
    return noise(x * 1.7 + 40, y * 1.7) < 0.14 + (st.load[best.id]?.hit ?? 0) * 0.66 && (st.load[best.id]?.hit ?? 0) > 0.02;
  };
  for (let y = W.y0; y <= W.y1; y++)
    for (let x = W.x0; x <= W.x1; x++) {
      if (!inTown(x, y) || inTown(x, y, 4)) continue;
      if (breach(x, y)) g.set(x, y, (x * 7 + y * 13) % 5 === 0 ? R.stone[1] : pick(R.soil, 0.3 + fine(x, y) * 0.3, x, y));
      else g.set(x, y, !inTown(x, y, 1) ? R.stone[0] : inTown(x, y, 3) ? R.stone[1] : (x + y) % 4 === 0 ? R.stone[3] : R.stone[4]);
    }
  for (const [tx, ty] of [[W.x0 + 5, W.y0 + 5], [W.x1 - 5, W.y0 + 5], [W.x0 + 5, W.y1 - 5], [W.x1 - 5, W.y1 - 5], [128, W.y0 + 1], [W.x0 + 1, 96], [W.x1 - 1, 40]])
    if (!breach(tx, ty) && !def.gates.some((gt) => Math.hypot(gateXY(gt)[0] - tx, gateXY(gt)[1] - ty) < 12)) tower(g, tx, ty, R.red);
  // Gates: two small towers and the gateway (planks when shut).
  const shut = on('gates') || st.kind === 'siege';
  for (const gt of def.gates) {
    const [gx, gy] = gateXY(gt);
    const vert = gt.side === 'n' || gt.side === 's';
    box(g, gx - (vert ? 2 : 1), gy - (vert ? 1 : 2), vert ? 5 : 3, vert ? 3 : 5, (x, y) => (shut ? pick(R.wood, 0.4 + ((vert ? x : y) % 2) * 0.3, x, y) : pick(R.path, 0.5, x, y)));
    for (const s of [-1, 1]) box(g, (vert ? gx + s * 4 : gx) - 1, (vert ? gy : gy + s * 4) - 1, 3, 3, (x, y) => (x === (vert ? gx + s * 4 : gx) && y === (vert ? gy : gy + s * 4) ? R.red[2] : R.stone[4]));
  }

  // What the decrees and the crisis add to the map.
  if (st.kind === 'plague') {
    if (on('quarantine')) for (let i = 0; i < 6; i++) { house(g, 92 + i * 7 - (i > 2 ? -22 : 0), 139, 4, 3, R.thatch); }
    if (on('burials')) for (let i = 0; i < 3; i++) box(g, 216, 84 + i * 9, 14, 6, (x, y) => (x === 216 || y === 84 + i * 9 ? R.soil[0] : dith(x, y, 0.7) ? R.wall[4] : R.soil[2]));
  }
  if (winter) {
    // Mills on the river: wheels frozen in, or kept free by the ice cutters; sleds run on the ice.
    [36, 66, 100].forEach((my, i) => {
      const mx = 216 + (i % 2) * 2;
      house(g, mx, my, 6, 5, R.wood);
      for (let k = 0; k < 6; k++) g.set(mx + 7, my + k, SNOW[5]);
      const runs = (i + 1) / 3 <= st.milled + 0.01 || on('ice');
      box(g, mx + 8, my, 3, 5, (x, y) => (runs ? ((x + y) % 2 ? R.water[1] : R.wood[3]) : (x + y) % 2 ? R.ice[1] : R.wood[1]));
    });
    if (on('sleds')) for (let y = 4; y < MAP_H; y += 3) { const x = Math.round(233 + Math.sin(y / 15) * 3); g.set(x, y, R.ice[0]); if (y % 39 < 3) box(g, x - 1, y - 1, 3, 2, () => R.wood[2]); }
  }
  if (st.kind === 'fire') {
    // Smoke drifts uphill with the wind; the bucket chain runs from the river gate.
    for (const [fx, fy] of flamesAt) for (let k = 1; k < 9; k++) {
      const x = fx - k * 2 + ((k * 5) % 3), y = fy - k - ((k * 3) % 2);
      if (dith(x, y, 0.75 - k * 0.07)) g.set(x, y, k < 4 ? [84, 70, 82] : [128, 116, 126]);
    }
    if (on('buckets')) { const [gx, gy] = gateXY(def.gates[0]); for (let x = gx - 44; x < gx + 16; x += 3) g.set(x, gy + Math.round(Math.sin(x / 5)), x % 2 ? LORD : R.red[3]); }
  }
  if (st.kind === 'siege') {
    // Swedish camp around the town, guns and trenches in the west, the covered way up to Spilberk.
    const tents = Math.round(60 * Math.max(0, Math.min(1.2, st.enemy)));
    const tr = rng(`camp-${id}`);
    for (let i = 0, n = 0; i < 900 && n < tents; i++) {
      const x = 3 + Math.floor(tr() * (MAP_W - 6)), y = 2 + Math.floor(tr() * (MAP_H - 6));
      if (inTown(x, y, -8) || !inTown(x, y, -40) || (castleD && Math.hypot(x - castleD.x - 13, y - castleD.y - 11) < 24)) continue;
      const p = g.get(x, y + 1);
      if (p && p[0] > 180) continue; // not on a road or another tent
      tent(g, x, y);
      n++;
    }
    for (let y = 16; y < 44; y++) g.set(40 + ((y >> 2) % 2) * 2, y, R.soil[0]);
    for (let y = 82; y < 122; y++) g.set(40 + ((y >> 2) % 2) * 2, y, R.soil[0]);
    for (const [bx, by] of [[36, 24], [36, 34], [36, 96], [36, 108]]) {
      box(g, bx - 3, by, 3, 2, () => R.stone[0]);
      for (let k = 0; k < 5; k++) if (dith(bx + k, by - k, 0.8)) g.set(bx + 1 + k, by - Math.floor(k / 2), R.wall[4]);
    }
    if (castleD) for (let x = castleD.x + castleD.w; x < W.x0; x += 2) { g.set(x, gateXY(def.gates[0])[1] - 2, R.wood[1]); g.set(x, gateXY(def.gates[0])[1] + 2, R.wood[1]); }
  }
  // Unrest: a crowd with torches on the square.
  if (st.order < 25) for (let i = 0; i < 9; i++) {
    const x = church.x + 11 + (i % 5) * 3, y = church.y + 15 + Math.floor(i / 5) * 2;
    g.set(x, y, R.wood[1]); g.set(x, y - 1, i % 2 ? [255, 220, 90] : [255, 140, 60]);
  }
  return g.toCanvas(2);
}
