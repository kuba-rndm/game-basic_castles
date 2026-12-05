// Procedural city panorama for crisis mode (G5 pixel style): sky, hills, castle, wall, roofs and a church,
// redrawn every week with signs of the crisis (marked doors, burning pits, smoke, frozen river, snow).

import { DOOR, GOLD, LORD, R, SNOW, WIN } from './palette';
import { dith, pick, Px, rng, vnoise, type RGB } from './pixel';

const mud = vnoise(11, 9);
import { roof, snowCap, wall, windowAt } from './sprites';

export const PANO_W = 256;
export const PANO_H = 120;

export interface PanoState {
  kind: 'plague' | 'frost' | 'famine' | 'fire' | 'siege';
  /** Siege: wall strength 0..1. */
  walls?: number;
  /** Fire: share of houses alight and share already lost (0..1). */
  burning?: number;
  burned?: number;
  /** 0..1 share of sick people (plague). */
  sick: number;
  /** 0..1 share of the population that died so far. */
  dead: number;
  /** Fuel left relative to the start (frost), 0..1+. */
  warmth: number;
  /** Order 0..100. */
  order: number;
  gatesClosed: boolean;
  fires: boolean;
  pits: boolean;
  /** Week index, varies the seed of small details. */
  week: number;
}

const SKY: Record<PanoState['kind'], RGB[]> = {
  plague: [[58, 52, 98], [104, 78, 118], [170, 108, 112], [222, 150, 112], [246, 196, 136]],
  frost: [[64, 92, 150], [104, 138, 190], [152, 184, 222], [196, 218, 238], [236, 244, 250]],
  famine: [[58, 62, 82], [86, 92, 110], [118, 124, 138], [150, 154, 162], [184, 186, 188]],
  siege: [[70, 78, 120], [120, 124, 150], [176, 164, 160], [224, 196, 160], [246, 226, 180]],
  fire: [[46, 34, 52], [92, 52, 58], [156, 78, 56], [214, 122, 62], [246, 180, 96]],
};

interface House {
  x: number;
  w: number;
  h: number;
  roofH: number;
  wallR: RGB[];
  roofR: RGB[];
}

function layout(): House[] {
  const r = rng('pano-houses');
  const out: House[] = [];
  let x = 70;
  while (x < 246) {
    const w = 12 + Math.floor(r() * 10);
    if (x > 136 && x < 162) {
      x = 162;
      continue;
    }
    const roofR = [R.red, R.slate, R.thatch, R.red, R.wood][Math.floor(r() * 5)];
    out.push({ x, w, h: 10 + Math.floor(r() * 9), roofH: 7 + Math.floor(r() * 6), wallR: r() < 0.6 ? R.wall : R.wood, roofR });
    x += w + 1 + Math.floor(r() * 3);
  }
  return out;
}
const HOUSES = layout();
const CHAR: RGB[] = [[30, 24, 34], [48, 38, 48], [66, 54, 62], [84, 70, 76], [104, 88, 90]];
const haze = vnoise(5, 14);
const GROUND_Y = 96;
const WALL_TOP = 82;

export function drawPanorama(st: PanoState): HTMLCanvasElement {
  const g = new Px(PANO_W, PANO_H);
  const winter = st.kind === 'frost';
  const r = rng(`pano-${st.week}`);

  // Sky: dithered bands, darker and redder as order falls in the plague.
  const sky = SKY[st.kind];
  const gloom = st.kind === 'plague' ? Math.min(0.35, st.dead * 1.2) : 0;
  for (let y = 0; y < GROUND_Y; y++) for (let x = 0; x < PANO_W; x++) g.set(x, y, pick(sky, y / GROUND_Y - gloom * (1 - y / GROUND_Y), x, y));
  // Sun low on the horizon.
  const sx = winter ? 210 : 40;
  if (st.kind !== 'famine')
    for (let y = 0; y < GROUND_Y; y++)
      for (let x = sx - 12; x < sx + 12; x++) if (Math.hypot(x - sx, y - 30) < 9) g.set(x, y, winter ? [250, 250, 240] : [255, 226, 160]);

  // Far hills.
  for (let x = 0; x < PANO_W; x++) {
    const hgt = 18 + Math.sin(x / 23) * 6 + Math.sin(x / 9 + 2) * 2;
    for (let y = Math.floor(GROUND_Y - hgt); y < GROUND_Y; y++) g.set(x, y, winter ? pick(R.ice, 0.55 - (y - 60) / 120, x, y) : pick(R.conifer, 0.3 + (GROUND_Y - y) / 80, x, y));
  }

  // Castle on its hill (left).
  for (let x = 0; x < 74; x++) {
    const top = GROUND_Y - Math.max(0, 26 - ((x - 32) * (x - 32)) / 40);
    for (let y = Math.floor(top); y < GROUND_Y; y++) g.set(x, y, winter ? pick(SNOW, 0.7 - (y - top) / 60, x, y) : pick(R.grass[st.kind === 'famine' ? 2 : 1], 0.5 - (y - top) / 50, x, y));
  }
  wall(g, 14, 50, 40, 22, R.stone);
  for (let x = 14; x < 54; x += 4) { g.set(x, 49, R.stone[4]); g.set(x + 1, 49, R.stone[2]); g.set(x, 48, R.stone[4]); }
  wall(g, 26, 28, 16, 22, R.stone);
  roof(g, 26, 28, 16, 12, R.slate);
  windowAt(g, 32, 34, true);
  for (let y = 6; y < 16; y++) g.set(34, y, DOOR);
  for (let y = 6; y < 9; y++) for (let x = 35; x < 40; x++) g.set(x, y, y === 7 ? GOLD : LORD);
  windowAt(g, 18, 56, true);
  windowAt(g, 46, 56, true);

  // Houses behind the wall.
  const lostHouses = st.kind === 'fire' ? Math.round(Math.min(1, st.burned ?? 0) * HOUSES.length) : 0;
  HOUSES.forEach((h, i) => {
    const yb = WALL_TOP + 2;
    if ((i * 7) % HOUSES.length < lostHouses) {
      // Burned out: charred walls and a few roof beams.
      wall(g, h.x, yb - h.h + 2, h.w, h.h - 2, CHAR);
      for (let k = 0; k < h.roofH; k += 2) { g.set(h.x + k, yb - h.h - k, CHAR[0]); g.set(h.x + h.w - 1 - k, yb - h.h - k, CHAR[0]); }
      return;
    }
    wall(g, h.x, yb - h.h, h.w, h.h, h.wallR);
    roof(g, h.x, yb - h.h, h.w, h.roofH, h.roofR);
    if (h.w > 13) windowAt(g, h.x + 3, yb - h.h + 3, st.order > 30 || r() < 0.4);
  });
  // Church with spire in the middle.
  wall(g, 140, 56, 18, 28, R.wall);
  roof(g, 140, 56, 18, 8, R.slate, 2);
  wall(g, 145, 34, 8, 22, R.wall);
  for (let i = 0; i < 22; i++) {
    const hw = Math.round(5 * (1 - i / 22));
    for (let x = 149 - hw; x <= 149 + hw - 1; x++) g.set(x, 33 - i, pick(R.slate, 0.8 - (x - 149 + hw) / 10, x, i));
  }
  g.set(148, 10, GOLD); g.set(149, 10, GOLD); g.set(148, 9, GOLD);
  windowAt(g, 147, 40, true);

  // Chimney smoke: plenty while there is fuel.
  const chimneys = winter ? Math.round(3 + 10 * Math.min(1, st.warmth)) : 5;
  for (let i = 0; i < chimneys; i++) {
    const h = HOUSES[(i * 5) % HOUSES.length];
    const cx = h.x + h.w - 3;
    const cy = WALL_TOP + 2 - h.h - h.roofH;
    for (let k = 0; k < 6; k++) {
      const px = cx + Math.round(Math.sin(k * 0.8 + i) * 1.5) + Math.floor(k / 2);
      const py = cy - k * 2;
      if (dith(px, py, 0.7 - k * 0.1)) g.set(px, py, R.stone[k < 3 ? 3 : 4]);
    }
  }

  // Town wall with towers and the gate.
  for (let x = 62; x < PANO_W; x++) for (let y = WALL_TOP; y < GROUND_Y; y++) g.set(x, y, pick(R.stone, 0.75 - (y - WALL_TOP) / 30 - (x % 9 === 0 ? 0.1 : 0), x, y));
  for (let x = 62; x < PANO_W; x += 4) { g.set(x, WALL_TOP - 1, R.stone[4]); g.set(x + 1, WALL_TOP - 1, R.stone[3]); g.set(x, WALL_TOP - 2, R.stone[4]); }
  for (const tx of [62, 120, 186, 240]) {
    wall(g, tx, WALL_TOP - 14, 12, 14 + GROUND_Y - WALL_TOP, R.stone);
    roof(g, tx, WALL_TOP - 14, 12, 9, R.red);
    windowAt(g, tx + 4, WALL_TOP - 8, false);
  }
  // Gate: open (dark arch, a trickle of people) or shut (planks).
  const gx = 160;
  for (let y = 86; y < GROUND_Y; y++) for (let x = gx; x < gx + 10; x++) if (y > 87 || (x > gx && x < gx + 9)) g.set(x, y, st.gatesClosed ? pick(R.wood, 0.5 + (x % 3 === 0 ? 0.25 : 0), x, y) : DOOR);
  if (st.gatesClosed) for (let x = gx; x < gx + 10; x++) g.set(x, 91, R.stone[1]);

  // Ground: grass or snow; frozen river in the frost.
  for (let y = GROUND_Y; y < PANO_H; y++)
    for (let x = 0; x < PANO_W; x++) {
      if (winter && y > 104 && y < 114) g.set(x, y, pick(R.ice, 0.7 + ((x * 7 + y * 3) % 11 === 0 ? 0.2 : 0) - (y - 104) / 40, x, y));
      else if (st.kind === 'famine') {
        // Drowned fields: furrows of rotten grain and puddles.
        const furrow = (y - GROUND_Y) % 3 === 0;
        const puddle = mud(x, y * 2.2) > 0.68;
        g.set(x, y, puddle ? pick(R.slate, 0.5 + (y - GROUND_Y) / 80, x, y) : furrow ? pick(R.soil, 0.15, x, y) : pick(R.soil, 0.38 - (y - GROUND_Y) / 90, x, y));
      } else g.set(x, y, winter ? pick(SNOW, 0.85 - (y - GROUND_Y) / 70, x, y) : pick(R.grass[1], 0.55 - (y - GROUND_Y) / 40, x, y));
    }
  // Road from the gate.
  for (let y = GROUND_Y; y < PANO_H; y++) for (let x = gx + 1 - (y - GROUND_Y); x < gx + 9 + (y - GROUND_Y) / 2; x++) if (!(winter && y > 104 && y < 114)) g.set(x, y, pick(winter ? R.pathSnow : R.path, 0.5, x, y));
  if (!st.gatesClosed) for (let i = 0; i < 4; i++) person(g, gx + 2 + i * 5 - i * 2, GROUND_Y + 4 + i * 4, i % 2 ? R.red : R.slate);

  if (st.kind === 'siege') {
    // Breaches in the wall grow as it weakens; a camp with tents, guns and powder smoke lies in front.
    const holes = Math.round((1 - (st.walls ?? 1)) * 9);
    for (let i = 0; i < holes; i++) {
      const bx = 70 + ((i * 53) % 170);
      if (bx > 150 && bx < 176) continue;
      const depth = 4 + (i % 3) * 3;
      for (let y = WALL_TOP - 2; y < WALL_TOP + depth; y++) for (let x = bx - 3 + ((y * 7 + i) % 3); x < bx + 4 - ((y * 5 + i) % 3); x++) g.set(x, y, pick(R.soil, 0.2 + ((x + y) % 3) * 0.08, x, y));
      for (let k = 0; k < 4; k++) g.set(bx - 4 + k * 3, GROUND_Y - 1 - (k % 2), R.stone[2]);
    }
    for (let i = 0; i < 9; i++) {
      const tx = 6 + i * 27 + (i % 2) * 6;
      const ty = 108 + (i % 3) * 4;
      if (tx > 150 && tx < 185) continue;
      for (let k = 0; k < 6; k++) for (let x = tx - k; x <= tx + k; x++) g.set(x, ty - 6 + k, x === tx - k || k === 5 ? R.wall[2] : pick(R.wall, 0.85 - (x - tx + k) / 14, x, ty));
      g.set(tx, ty - 7, [226, 190, 60]); g.set(tx + 1, ty - 7, [44, 80, 160]);
    }
    for (const cx of [48, 118, 214]) {
      for (let x = cx; x < cx + 7; x++) { g.set(x, 101, R.stone[0]); g.set(x, 102, R.stone[1]); }
      g.set(cx + 1, 103, DOOR); g.set(cx + 5, 103, DOOR);
      for (let k = 0; k < 14; k++) if (dith(cx + 8 + k, 99 - Math.floor(k / 2), 0.7 - k * 0.04)) { g.set(cx + 8 + k, 99 - Math.floor(k / 2), R.wall[4]); g.set(cx + 8 + k, 98 - Math.floor(k / 2), R.wall[3]); }
    }
  }
  if (st.kind === 'fire') {
    // Burned-out houses go dark, burning ones carry flames; smoke hangs over the town.
    const lost = Math.round(Math.min(1, st.burned ?? 0) * HOUSES.length);
    const alight = Math.min(HOUSES.length - lost, Math.max(st.burning ? 1 : 0, Math.round((st.burning ?? 0) * HOUSES.length * 2.2)));
    HOUSES.forEach((h, i) => {
      const order = (i * 7) % HOUSES.length;
      const yb = WALL_TOP + 2;
      if (order >= lost && order < lost + alight) bigFlames(g, h.x, yb - h.h - h.roofH, h.w, h.roofH + 4, r);
    });
    const smoke = Math.min(1, (st.burning ?? 0) * 3 + (st.burned ?? 0));
    for (let y = 0; y < 60; y++) for (let x = 56; x < PANO_W; x++) if (dith(x, y, smoke * haze(x, y * 1.6) * (1.1 - y / 70))) { const c = g.get(x, y); if (c && c[2] < 140 && c[0] > 40 && y < 58) g.set(x, y, [62, 50, 62]); }
  }
  if (st.kind === 'plague') {
    // Doors marked with a cross: more as the sickness spreads.
    const marked = Math.round(Math.min(1, st.sick * 12) * HOUSES.length);
    for (let i = 0; i < marked; i++) {
      const h = HOUSES[(i * 7) % HOUSES.length];
      const cx = h.x + Math.floor(h.w / 2);
      const cy = WALL_TOP - 4;
      for (let k = -2; k <= 2; k++) { g.set(cx + k, cy, [210, 40, 40]); g.set(cx, cy + k, [210, 40, 40]); }
    }
    // Burial pits outside the walls (white lime), burning houses inside.
    if (st.pits) for (let x = 200; x < 232; x++) for (let y = 100; y < 106; y++) if (dith(x, y, 0.75)) g.set(x, y, x % 6 < 3 ? R.wall[4] : R.soil[1]);
    if (st.fires) flames(g, HOUSES[3].x + 4, WALL_TOP - 10, r);
    // A cart with the dead on the road when many die.
    if (st.dead > 0.02) cart(g, 106, GROUND_Y + 10);
  } else if (st.kind === 'famine') {
    // Rain streaks over everything.
    for (let i = 0; i < 160; i++) {
      const x0 = Math.floor(r() * PANO_W);
      const y0 = Math.floor(r() * PANO_H);
      for (let k = 0; k < 3; k++) g.set(x0 + k, y0 + k * 2, [176, 188, 210]);
    }
    if (st.dead > 0.02) cart(g, 106, GROUND_Y + 10);
  } else if (winter) {
    // Icicles under the wall top, deeper snow on every roof.
    snowCap(g, 2);
    for (let x = 64; x < PANO_W; x += 3) for (let k = 0; k < 1 + (x % 7) % 3; k++) g.set(x, WALL_TOP + 1 + k, R.ice[5]);
    if (st.warmth < 0.15) for (let i = 0; i < 3; i++) person(g, 90 + i * 9, GROUND_Y + 6, R.stone);
  }
  // Unrest: a crowd with torches in front of the gate when order is low.
  if (st.order < 25) for (let i = 0; i < 7; i++) {
    const px = gx - 20 + i * 5;
    person(g, px, GROUND_Y + 2 + (i % 2) * 2, R.wood);
    g.set(px + 2, GROUND_Y - 3 + (i % 2) * 2, i % 2 ? WIN : [255, 140, 60]);
  }
  return g.toCanvas(2);
}

function person(g: Px, x: number, y: number, body: RGB[]): void {
  g.set(x, y - 5, [242, 198, 160]);
  for (let k = -4; k < -1; k++) g.set(x, y + k, body[2]);
  g.set(x - 1, y - 1, DOOR);
  g.set(x + 1, y - 1, DOOR);
}

/** A roof on fire: tongues of flame rising from the whole width of the house. */
function bigFlames(g: Px, x: number, y: number, w: number, h: number, r: () => number): void {
  for (let i = 0; i < w; i++) {
    const tall = 3 + Math.floor(r() * (h + 3));
    for (let k = 0; k < tall; k++) {
      const t = k / tall;
      g.set(x + i + Math.round(Math.sin(k * 0.9 + i) * 0.8), y + h - k, t > 0.75 ? [255, 236, 150] : t > 0.4 ? [255, 160, 60] : [226, 84, 46]);
    }
  }
}

function flames(g: Px, x: number, y: number, r: () => number): void {
  for (let i = 0; i < 14; i++) {
    const fx = x + Math.floor(r() * 8);
    const fy = y + Math.floor(r() * 8);
    g.set(fx, fy, i % 3 ? [255, 120, 50] : [255, 220, 90]);
  }
  for (let k = 0; k < 10; k++) if (dith(x + 3 + k % 3, y - k * 2, 0.6)) g.set(x + 3 + (k % 3), y - k * 2, R.stone[1]);
}

function cart(g: Px, x: number, y: number): void {
  for (let xx = x; xx < x + 12; xx++) for (let yy = y - 4; yy < y; yy++) g.set(xx, yy, pick(R.wood, 0.4 + (yy === y - 4 ? 0.3 : 0), xx, yy));
  for (let xx = x + 1; xx < x + 11; xx += 2) g.set(xx, y - 5, R.wall[3]);
  for (const wx of [x + 2, x + 9]) { g.set(wx, y, DOOR); g.set(wx + 1, y, DOOR); g.set(wx, y + 1, DOOR); g.set(wx + 1, y + 1, DOOR); }
  person(g, x + 15, y + 1, R.stone);
}
