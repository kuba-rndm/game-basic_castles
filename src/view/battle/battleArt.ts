// Battle art in the procedural G5 pixel style, at the campaign's resolution (32 art px per tile).
// Map: terrain tiles and trees from the campaign generators, walls with a lit walkway and a shaded front face,
// shingled roofs, cast shadows. Units: soldiers dressed by era ("look"), with shields, weapons, walk and attack
// frames, riders, siege engines and banners. Everything is drawn 1:1 and scaled up by CSS (nearest neighbour).

import { BATTLE } from '../../config/balance';
import { battleById, type Look, type UnitKind } from '../../config/battles';
import { createBattle, men, Tile, type BattleState, type Fx, type Squad, type Work } from '../../sim/battle/battle';
import { DOOR, GOLD, R, SKIN, SNOW } from '../procgen/palette';
import { dith, pick, Px, rng, vnoise, type RGB } from '../procgen/pixel';
import { growTree, terrainTile } from '../procgen/sprites';

export const TS = 32;

const FRIEND: RGB[] = [[24, 34, 84], [40, 66, 144], [63, 111, 196], [120, 160, 230], [204, 222, 250]];
const FOE: RGB[] = [[66, 20, 36], [132, 42, 62], [198, 64, 63], [236, 106, 69], [255, 176, 124]];
const STEEL = R.stone;
const BRONZE = R.wheat;
const LEATHER = R.wood;
const HAIR: RGB[] = [[70, 48, 40], [150, 100, 50], [40, 36, 44], [196, 160, 90]];
const noiseRaw = vnoise(7, 40);
const noise = (x: number, y: number) => noiseRaw(x, y) - 0.5;

function rectf(g: Px, x: number, y: number, w: number, h: number, c: RGB | ((x: number, y: number) => RGB | null)): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g.set(xx, yy, typeof c === 'function' ? c(xx, yy) : c);
}

// =====================================================================================================
// Map
// =====================================================================================================

interface Block { id: number; x0: number; y0: number; w: number; h: number; horiz: boolean }

/** Connected blocks of house tiles, so each block gets one roof with a ridge along its long side. */
function houseBlocks(s: BattleState): Map<number, Block> {
  const out = new Map<number, Block>();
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
      for (const n of [x > 0 ? c - 1 : -1, x < s.w - 1 ? c + 1 : -1, c - s.w, c + s.w])
        if (n >= 0 && n < s.tiles.length && !seen.has(n) && s.tiles[n] === Tile.House) { seen.add(n); stack.push(n); }
    }
    const xs = cells.map((c) => c % s.w);
    const ys = cells.map((c) => Math.floor(c / s.w));
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const w = Math.max(...xs) - x0 + 1;
    const h = Math.max(...ys) - y0 + 1;
    // A big block is a row of houses, not one hall: cut it into plots two or three tiles wide.
    const nx = Math.max(1, Math.round(w / 2.5));
    const ny = Math.max(1, Math.round(h / 2.6));
    const plots = new Map<number, Block>();
    for (const c of cells) {
      const px = Math.min(nx - 1, Math.floor((((c % s.w) - x0) * nx) / w));
      const py = Math.min(ny - 1, Math.floor(((Math.floor(c / s.w) - y0) * ny) / h));
      let b = plots.get(py * nx + px);
      if (!b) {
        const bx = x0 + Math.ceil((px * w) / nx);
        const by = y0 + Math.ceil((py * h) / ny);
        const bw = x0 + Math.ceil(((px + 1) * w) / nx) - bx;
        const bh = y0 + Math.ceil(((py + 1) * h) / ny) - by;
        b = { id: id++ * 3 + x0 + y0 + px * 3 + py, x0: bx, y0: by, w: bw, h: bh, horiz: bw >= bh };
        plots.set(py * nx + px, b);
      }
      out.set(c, b);
    }
  }
  return out;
}

const tileCache = new Map<string, Px>();
function terrain(kind: string, variant: number, season: number): Px {
  const key = `${kind}${variant}${season}`;
  let t = tileCache.get(key);
  if (!t) {
    t = terrainTile(kind, variant, season);
    tileCache.set(key, t);
  }
  return t;
}

export function renderMap(s: BattleState): HTMLCanvasElement {
  const sc = battleById(s.scenario);
  const season = sc?.season ?? 1;
  const timber = !!sc?.wood;
  const winter = season === 3;
  const g = new Px(s.w * TS, s.h * TS);
  const blocks = houseBlocks(s);
  const t = (x: number, y: number) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : s.tiles[y * s.w + x]);
  const isWall = (v: number) => v === Tile.Wall || v === Tile.Tower || v === Tile.Gate || v === Tile.BrokenGate || v === Tile.Hidden;
  const ground = winter ? SNOW : R.grass[season];
  const pathR = winter ? R.pathSnow : R.path;

  /** 0 at an edge where the neighbouring tile is of another kind, 1 deep inside the patch (corners rounded). */
  const fade = (tx: number, ty: number, lx: number, ly: number, kind: Tile): number => {
    const same = (dx: number, dy: number) => { const n = t(tx + dx, ty + dy); return n === kind || n === -1 || (kind === Tile.Marsh && n === Tile.Water) || (kind === Tile.Hill && (n === Tile.Road || n === Tile.Flag || n === Tile.House || isWall(n) || n === Tile.Cliff)); };
    const dx = lx < 16 ? -1 : 1;
    const dy = ly < 16 ? -1 : 1;
    const ex = lx < 16 ? lx : 31 - lx;
    const ey = ly < 16 ? ly : 31 - ly;
    const sx = same(dx, 0);
    const sy = same(0, dy);
    let d = 16;
    if (!sx && !sy) d = 16 - Math.hypot(16 - ex, 16 - ey);
    else if (!sx) d = ex;
    else if (!sy) d = ey;
    else if (!same(dx, dy)) d = Math.min(16, Math.hypot(ex, ey));
    return Math.max(0, Math.min(1, d / 11));
  };

  /** An uneven bank along the edges of water and fords: grass, a muddy lip, a lighter rim. */
  const shore = (tx: number, ty: number, each: (f: (x: number, y: number, lx: number, ly: number) => RGB | null) => void): void => {
    each((x, y, lx, ly) => {
    const wet = (dx: number, dy: number) => { const n = t(tx + dx, ty + dy); return n === Tile.Water || n === Tile.Ford || n === -1; };
    const d = Math.min(wet(0, -1) ? 99 : ly, wet(0, 1) ? 99 : 31 - ly, wet(-1, 0) ? 99 : lx, wet(1, 0) ? 99 : 31 - lx) - 3 - noise(x * 2.5, y * 2.5) * 9;
    if (d < 0) return pick(ground, 0.5 + noise(x, y) * 0.4, x, y);
    if (d < 2) return winter ? SNOW[4] : pick(R.soil, 0.45, x, y);
    if (d < 3.5) return winter ? R.ice[4] : R.water[5];
    if (d < 7 && dith(x, y, 0.5)) return winter ? R.ice[3] : R.water[4];
    return null;
    });
  };

  // ---- pass 1: ground ----
  for (let ty = 0; ty < s.h; ty++)
    for (let tx = 0; tx < s.w; tx++) {
      const v = t(tx, ty);
      const r = rng(`bt${tx},${ty}`);
      const ox = tx * TS;
      const oy = ty * TS;
      const variant = (tx * 7 + ty * 13) % 4;
      const each = (f: (x: number, y: number, lx: number, ly: number) => RGB | null) => {
        for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) g.set(ox + x, oy + y, f(ox + x, oy + y, x, y));
      };
      g.blit(terrain(v === Tile.Water || v === Tile.Ford ? 'water' : v === Tile.Cliff ? 'rock' : 'grass', variant, season), ox, oy);
      if (v === Tile.Trees) {
        // Forest floor under the trees: a soft round patch, not a square.
        const ff = terrain('forest', variant, season);
        for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (dith(ox + x, oy + y, 1.25 - Math.hypot(x - 16, y - 18) / 15)) g.set(ox + x, oy + y, ff.get(x, y));
      }
      // Soft light and dark patches across tiles, so the grid does not show.
      if (v !== Tile.Water && v !== Tile.Ford && v !== Tile.Trees) each((x, y) => (dith(x, y, Math.abs(noise(x, y)) * 1.6) ? pick(v === Tile.Cliff ? (winter ? SNOW : R.stone) : ground, (v === Tile.Cliff ? 0.5 : 0.42) + noise(x, y) * 0.55, x, y) : null));
      switch (v) {
        case Tile.Rough:
          // Churned earth, stakes and tufts.
          // The patch fades out where the ground next to it is not churned, so no squares show.
          each((x, y, lx, ly) => {
            const f = fade(tx, ty, lx, ly, Tile.Rough) + noise(x * 2, y * 2) * 0.7;
            return dith(x, y, Math.min(0.5, f * 0.62) + noise(x * 3, y * 3) * 0.4) && f > 0.12 ? pick(winter ? SNOW : R.soil, 0.36 + (r() - 0.5) * 0.2, x, y) : null;
          });
          for (let k = 0; k < 3; k++) {
            const bx = ox + 3 + Math.floor(r() * 26);
            const by = oy + 4 + Math.floor(r() * 24);
            g.set(bx, by, R.wood[1]); g.set(bx, by - 1, R.wood[3]); g.set(bx + 1, by, [40, 40, 70]);
          }
          break;
        case Tile.Road:
        case Tile.Court:
        case Tile.Flag:
        case Tile.Rubble:
        case Tile.BrokenGate:
        case Tile.Gate: {
          const road = v === Tile.Road || v === Tile.Gate || v === Tile.BrokenGate;
          const joins = (n: number) => n === Tile.Road || isWall(n) || n === Tile.Court || n === Tile.Flag;
          each((x, y, lx, ly) => {
            if (road || v === Tile.Rubble) {
              // Dirt road with ruts; edges dithered into the grass where no road continues.
              const edge = Math.min(joins(t(tx - 1, ty)) ? 99 : lx, joins(t(tx + 1, ty)) ? 99 : 31 - lx, joins(t(tx, ty - 1)) ? 99 : ly, joins(t(tx, ty + 1)) ? 99 : 31 - ly);
              if (edge < 5 && !dith(x, y, 0.25 + edge * 0.18)) return null;
              const rut = (x + Math.floor(noise(x, y * 2) * 6)) % 11 === 0 || (y + Math.floor(noise(x * 2, y) * 6)) % 13 === 0;
              return pick(pathR, (rut ? 0.3 : 0.52) + (r() - 0.5) * 0.14, x, y);
            }
            // Cobbles: staggered stones with dark joints.
            const row = Math.floor(ly / 4);
            const cx = (lx + (row % 2) * 3) % 6;
            const joint = ly % 4 === 0 || cx === 0;
            return pick(winter ? R.pathSnow : R.stone, joint ? 0.42 : 0.66 + (((row * 5 + Math.floor((lx + (row % 2) * 3) / 6) * 3) % 4) - 1.5) * 0.045, x, y);
          });
          if (v === Tile.Rubble)
            for (let k = 0; k < 14; k++) {
              const bx = ox + 1 + Math.floor(r() * 27);
              const by = oy + 2 + Math.floor(r() * 26);
              const sz = 2 + Math.floor(r() * 4);
              rectf(g, bx, by, sz, Math.max(2, sz - 1), (x, y) => pick(timber ? R.wood : R.stone, 0.85 - (x - bx + y - by) / (sz * 2.2), x, y));
              for (let x = bx; x < bx + sz; x++) g.set(x, by + Math.max(2, sz - 1), [44, 40, 70]);
            }
          break;
        }
        case Tile.Water:
          shore(tx, ty, each);
          for (const side of [-1, 1]) {
            const n = t(tx + side, ty);
            if (n === Tile.Water || n === Tile.Ford || n === -1 || r() < 0.35) continue;
            reeds(g, ox + (side < 0 ? 5 : 26), oy + 12 + Math.floor(r() * 16), winter, r);
          }
          break;
        case Tile.Ford:
          // Shallow water over gravel: the bottom shows through, stepping stones and ripples.
          each((x, y) => {
            const k = noise(x * 3, y * 3);
            if (dith(x, y, 0.58 + k * 0.7)) return pick(winter ? R.pathSnow : R.path, 0.5 + k * 0.3, x, y);
            return dith(x, y, 0.3) ? (winter ? R.ice[4] : R.water[5]) : null;
          });
          for (let k = 0; k < 7; k++) {
            const bx = ox + 1 + Math.floor(r() * 27);
            const by = oy + 2 + Math.floor(r() * 26);
            const sz = 2 + Math.floor(r() * 3);
            rectf(g, bx, by, sz + 1, sz, (x, y) => pick(R.stone, 0.88 - (y - by) * 0.16, x, y));
            for (let x = bx - 1; x < bx + sz + 2; x++) g.set(x, by + sz, winter ? R.ice[2] : R.water[2]);
          }
          shore(tx, ty, each);
          break;
        case Tile.Marsh:
          // Wet moss with dark pools, tussocks and reeds; fades into the meadow at the edges.
          each((x, y, lx, ly) => {
            const f = fade(tx, ty, lx, ly, Tile.Marsh) + noise(x * 2, y * 2) * 0.7 - 0.12;
            if (f < 0.15) return null;
            const pool = noise(x * 2.2 + 90, y * 3.4 + 40);
            if (f > 0.5 && pool > 0.1) return pool < 0.14 ? (winter ? R.ice[4] : R.water[4]) : winter ? pick(R.ice, 0.55 + pool * 0.4, x, y) : pick(R.water, 0.22 + pool * 0.35, x, y);
            return dith(x, y, Math.min(0.85, f)) ? pick(winter ? SNOW : ground, 0.2 + noise(x * 4, y * 4) * 0.35, x, y) : null;
          });
          for (let k = 0; k < 3; k++) if (r() < 0.75) reeds(g, ox + 4 + Math.floor(r() * 24), oy + 12 + Math.floor(r() * 18), winter, r);
          break;
        case Tile.Hill: {
          // Raised ground: lit crest, contour lines, and a shaded slope where the hill ends (south and east).
          each((x, y, lx, ly) => {
            const f = fade(tx, ty, lx, ly, Tile.Hill) + noise(x * 2, y * 2) * 0.35;
            if (f < 0.2) return null;
            if (f < 0.55) {
              // The rim: lit where it faces the light (north and west), a shaded slope on the other sides.
              const lit = (t(tx, ty - 1) !== Tile.Hill && ly < 16) || (t(tx - 1, ty) !== Tile.Hill && lx < 16 && ly < 24);
              return lit ? (f < 0.34 ? pick(ground, 0.8, x, y) : null) : pick(ground, dith(x, y, 0.55) ? 0.16 : 0.3, x, y);
            }
            if ((ly + Math.floor(noise(x, y * 0.5) * 8)) % 12 === 0) return pick(ground, 0.3, x, y);
            return dith(x, y, 0.3) ? pick(ground, 0.68, x, y) : null;
          });
          break;
        }
        case Tile.Cliff:
          // Rock strata falling away, ledges catching the light.
          each((x, y) => {
            const band = (y + Math.floor(noise(x * 2, y) * 14)) % 9;
            if (band === 0) return pick(R.stone, 0.12, x, y);
            if (band === 1) return winter ? SNOW[5] : pick(R.stone, 0.8, x, y);
            return dith(x, y, 0.35) ? pick(R.stone, 0.3 + noise(x, y) * 0.3, x, y) : null;
          });
          break;
        default:
          break;
      }
    }

  // Small things that make the ground lived in: tufts, stones and flowers in the open.
  for (let ty = 0; ty < s.h; ty++)
    for (let tx = 0; tx < s.w; tx++) {
      if (t(tx, ty) !== Tile.Grass && t(tx, ty) !== Tile.Hill) continue;
      const r = rng(`dc${tx},${ty}`);
      const at = () => [tx * TS + 3 + Math.floor(r() * 26), ty * TS + 5 + Math.floor(r() * 24)] as const;
      if (r() < 0.55) { const [x, y] = at(); for (const [dx, h] of [[-2, 2], [-1, 4], [0, 3], [1, 5], [2, 2]]) for (let k = 0; k < h; k++) g.set(x + dx, y - k, pick(ground, k === h - 1 ? 0.85 : 0.2, x, y)); }
      if (r() < 0.13) { const [x, y] = at(); const w = 4 + Math.floor(r() * 4); rectf(g, x, y, w, 3, (xx, yy) => pick(R.stone, 0.85 - (yy - y) * 0.2 - (xx - x) * 0.04, xx, yy)); for (let xx = x; xx < x + w + 2; xx++) g.set(xx, y + 3, pick(ground, 0.1, xx, y)); if (winter) for (let xx = x; xx < x + w; xx++) g.set(xx, y - 1, SNOW[6]); }
      if (!winter && season < 2 && r() < 0.12) { const [x, y] = at(); const c: RGB = r() < 0.5 ? [250, 240, 200] : [240, 190, 90]; for (const [dx, dy] of [[0, 0], [4, 2], [-3, 3], [2, 6], [7, -1]]) { g.set(x + dx, y + dy, c); g.set(x + dx, y + dy + 1, pick(ground, 0.2, x, y)); } }
    }

  // ---- pass 2: cast shadows of everything tall onto the ground ----
  const shade = (x: number, y: number) => {
    const c = g.get(x, y);
    if (c) g.set(x, y, [Math.round(c[0] * 0.6), Math.round(c[1] * 0.58), Math.round(c[2] * 0.74)]);
  };
  for (let ty = 0; ty < s.h; ty++)
    for (let tx = 0; tx < s.w; tx++) {
      const v = t(tx, ty);
      const tall = v === Tile.Wall || v === Tile.Tower || v === Tile.Gate || v === Tile.House || v === Tile.Hidden;
      if (!tall) continue;
      const len = v === Tile.Tower ? 16 : v === Tile.House ? 9 : 11;
      for (let k = 1; k <= len; k++)
        for (let x = 0; x < TS; x++) {
          const px = tx * TS + x + Math.floor(k * 0.6);
          const py = (ty + 1) * TS + k - 1;
          const under = t(Math.floor(px / TS), Math.floor(py / TS));
          if (under < 0 || isWall(under) || under === Tile.House) continue;
          if (dith(px, py, 0.85 - k * 0.035)) shade(px, py);
        }
    }

  // ---- pass 3: buildings, walls and trees, back to front ----
  for (let ty = 0; ty < s.h; ty++) {
    for (let tx = 0; tx < s.w; tx++) {
      const v = t(tx, ty);
      const r = rng(`bo${tx},${ty}`);
      if (v === Tile.House && sc?.tents) drawTent(g, tx, ty, winter, r);
      else if (v === Tile.House) drawRoof(g, blocks.get(ty * s.w + tx)!, tx, ty, winter, r);
      else if (isWall(v) && v !== Tile.BrokenGate) drawWall(g, s, tx, ty, v, timber, winter, r);
      else if (v === Tile.BrokenGate) drawBrokenGate(g, tx, ty, timber, r);
    }
    // Barrels, crates and firewood along the south walls of houses.
    for (let tx = 0; tx < s.w; tx++) {
      const r = rng(`pr${tx},${ty}`);
      const v = t(tx, ty);
      if (ty > 0 && t(tx, ty - 1) === Tile.House && !sc?.tents && (v === Tile.Grass || v === Tile.Court) && r() < 0.5) drawProps(g, tx * TS + 4 + Math.floor(r() * 10), ty * TS + 1, r);
    }
    for (let tx = 0; tx < s.w; tx++)
      if (t(tx, ty) === Tile.Trees) {
        const r = rng(`tr${tx},${ty}`);
        const n = 1 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const tree = treeSprite(Math.floor(r() * 5), season);
          g.blit(tree, tx * TS + 4 + Math.floor(r() * 22) - 15, ty * TS + 20 + Math.floor(r() * 10) - 33);
        }
      }
  }
  return g.toCanvas(1);
}

const treeCache = new Map<string, Px>();
function treeSprite(i: number, season: number): Px {
  const key = `${i}:${season}`;
  let t = treeCache.get(key);
  if (!t) {
    t = growTree(`battle${i}`, season, 0.62, i === 4);
    t.castShadow(53, 0.35);
    treeCache.set(key, t);
  }
  return t;
}

function drawRoof(g: Px, b: Block, tx: number, ty: number, winter: boolean, r: () => number): void {
  const roofR = [R.red, R.slate, R.thatch, R.red, R.wood][b.id % 5];
  const thatch = roofR === R.thatch;
  const ox = tx * TS;
  const oy = ty * TS;
  const span = (b.horiz ? b.h : b.w) * TS;
  const long = (b.horiz ? b.w : b.h) * TS;
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const px = ox + x;
      const py = oy + y;
      const lx = px - b.x0 * TS;
      const ly = py - b.y0 * TS;
      const across = b.horiz ? ly : lx;
      const along = b.horiz ? lx : ly;
      const mid = span / 2;
      // Walls peek out below the eaves on the south side.
      const sy = b.h * TS - 1 - ly; // rows up from the south edge
      if (sy < 11) {
        const door = Math.abs(lx - Math.floor((b.w * TS) / 2)) < 3;
        const win = !door && lx % 14 >= 6 && lx % 14 < 10 && sy >= 4 && sy < 8;
        const beam = lx % 14 === 0 || sy === 10 || lx === 1 || lx === b.w * TS - 2;
        g.set(px, py, sy === 0 ? R.wall[0] : door && sy < 8 ? (sy === 7 ? R.wood[2] : R.wood[0]) : win ? (sy === 7 ? R.wood[1] : [44, 48, 84]) : beam ? R.wood[1] : pick(R.wall, 0.74 - (10 - sy) * 0.012, px, py));
        continue;
      }
      if (across < 1 || along < 1 || along > long - 2) { g.set(px, py, roofR[0]); continue; }
      const lit = across < mid;
      const d = Math.abs(across - mid) / mid;
      if (Math.abs(across - mid) < 1.5) { g.set(px, py, winter ? SNOW[6] : roofR[roofR.length - 1]); continue; }
      // Shingle courses: a darker line every few pixels, staggered joints.
      const course = Math.floor(Math.abs(across - mid) / 3);
      const lineDark = Math.floor(Math.abs(across - mid)) % 3 === 0;
      const joint = (along + (course % 2) * 3) % 6 === 0;
      let v = (lit ? 0.8 : 0.42) - d * 0.2 - (lineDark ? 0.14 : 0) - (joint && !thatch ? 0.08 : 0) + (thatch ? (r() - 0.5) * 0.12 : 0);
      if (winter && (lit ? d < 0.75 : d < 0.4)) { g.set(px, py, pick(SNOW, lit ? 0.9 - d * 0.2 : 0.6, px, py)); continue; }
      if (winter) v -= 0.05;
      g.set(px, py, pick(roofR, v, px, py));
    }
  // One chimney per block, on its first tile.
  if (tx === b.x0 + Math.floor(b.w / 2) && ty === b.y0) {
    const cx = ox + 12;
    const cy = oy + 6;
    rectf(g, cx, cy, 5, 6, (x, y) => pick(R.stone, x === cx ? 0.85 : 0.5, x, y));
    rectf(g, cx + 1, cy + 1, 3, 2, DOOR);
    for (let k = 0; k < 7; k++) if (dith(cx + 2 + k, cy - 2 - k, 0.75 - k * 0.08)) { g.set(cx + 2 + Math.floor(k / 2), cy - 2 - k, R.stone[4]); g.set(cx + 3 + Math.floor(k / 2), cy - 2 - k, R.stone[3]); }
  }
}

/** A clump of reeds rooted at (x, y). */
function reeds(g: Px, x: number, y: number, winter: boolean, r: () => number): void {
  for (let i = -3; i <= 3; i++) {
    if (r() < 0.25) continue;
    const h = 5 + Math.floor(r() * 7);
    const lean = r() < 0.3 ? 1 : 0;
    for (let k = 0; k < h; k++) g.set(x + i + (k > h / 2 ? lean : 0), y - k, winter ? pick(R.wheat, 0.3, x, k) : pick(R.grass[1], 0.25 + (k / h) * 0.4, x, k));
    if (h > 8) { g.set(x + i + lean, y - h, R.wood[1]); g.set(x + i + lean, y - h - 1, R.wood[1]); g.set(x + i + lean, y - h + 1, R.wood[2]); }
  }
}

function drawProps(g: Px, x: number, y: number, r: () => number): void {
  const kind = Math.floor(r() * 3);
  if (kind === 0) {
    // Barrels.
    const n = 1 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) rectf(g, x + i * 8, y + (i % 2), 7, 9, (xx, yy) => (yy === y + (i % 2) + 2 || yy === y + (i % 2) + 6 ? STEEL[1] : pick(R.wood, 0.75 - (xx - x - i * 8) * 0.08, xx, yy)));
  } else if (kind === 1) {
    // Stacked firewood: round ends.
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) rectf(g, x + i * 3 + j, y + 6 - j * 3, 3, 3, (xx, yy) => (xx === x + i * 3 + j + 1 && yy === y + 7 - j * 3 ? R.wood[4] : R.wood[1]));
  } else {
    rectf(g, x, y, 10, 8, (xx, yy) => (xx === x || xx === x + 9 || yy === y || yy === y + 7 || xx - x === yy - y + 1 ? R.wood[1] : R.wood[3]));
  }
  for (let xx = x; xx < x + 14; xx++) if (dith(xx, y + 9, 0.6)) g.set(xx, y + 9, [40, 44, 70]);
}

/** A field tent: a ridge along the tile, a lit and a shaded side, a dark door flap, guy ropes. */
function drawTent(g: Px, tx: number, ty: number, winter: boolean, r: () => number): void {
  const ox = tx * TS;
  const oy = ty * TS;
  const cloth: RGB[] = [[96, 84, 96], [150, 134, 126], [204, 188, 160], [236, 224, 196], [252, 246, 228]];
  const stripe = r() < 0.5 ? FOE[2] : cloth[1];
  for (let y = 0; y < 26; y++) {
    const half = 3 + Math.floor((y / 25) * 12);
    for (let x = -half; x <= half; x++) {
      const lit = x < 0;
      const edge = Math.abs(x) === half || y === 25;
      const band = Math.abs(Math.round((x / half) * 6)) % 3 === 2;
      let c = edge ? cloth[0] : band ? stripe : pick(cloth, (lit ? 0.85 : 0.5) - y * 0.004, ox + x, oy + y);
      if (winter && y < 6) c = SNOW[6];
      if (y > 9 && Math.abs(x) <= (y - 9) / 5) c = DOOR;
      g.set(ox + 16 + x, oy + 3 + y, c);
    }
  }
  for (let k = 0; k < 4; k++) { g.set(ox + 1 - k + 1, oy + 27 + Math.floor(k / 2), R.wood[1]); g.set(ox + 30 + k - 1, oy + 27 + Math.floor(k / 2), R.wood[1]); }
  for (let y = -3; y < 4; y++) g.set(ox + 16, oy + y, R.wood[1]);
  rectf(g, ox + 17, oy - 3, 6, 3, FOE[3]);
}

function drawBrokenGate(g: Px, tx: number, ty: number, timber: boolean, r: () => number): void {
  const ox = tx * TS;
  const oy = ty * TS;
  const W = timber ? R.wood : R.stone;
  // Gate posts still stand, the leaves lie in splinters.
  for (const side of [0, 26]) rectf(g, ox + side, oy + 2, 6, 28, (x, y) => pick(W, 0.72 - (x - ox - side) * 0.05 - (y - oy) * 0.006, x, y));
  for (let k = 0; k < 16; k++) {
    const bx = ox + 7 + Math.floor(r() * 17);
    const by = oy + 4 + Math.floor(r() * 24);
    const len = 2 + Math.floor(r() * 5);
    const diag = r() < 0.5;
    for (let i = 0; i < len; i++) g.set(bx + i, by + (diag ? i : 0), pick(R.wood, 0.35 + r() * 0.45, bx + i, by));
  }
}

function drawWall(g: Px, s: BattleState, tx: number, ty: number, v: number, timber: boolean, winter: boolean, r: () => number): void {
  const ox = tx * TS;
  const oy = ty * TS;
  const W = timber ? R.wood : R.stone;
  const wallAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false;
    const n = s.tiles[y * s.w + x];
    return n === Tile.Wall || n === Tile.Tower || n === Tile.Gate || n === Tile.BrokenGate || n === Tile.Hidden;
  };
  const maxHp = v === Tile.Tower ? BATTLE.hp.tower : v === Tile.Gate ? BATTLE.hp.gate : BATTLE.hp.wall;
  const hpShare = s.hp[ty * s.w + tx] / maxHp;
  const south = !wallAt(tx, ty + 1);
  const north = !wallAt(tx, ty - 1);
  const west = !wallAt(tx - 1, ty);
  const east = !wallAt(tx + 1, ty);
  const faceH = south ? 11 : 0;

  // Walkway (top) and, where the wall faces south, its shaded front face.
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const px = ox + x;
      const py = oy + y;
      if (y >= TS - faceH) {
        const fy = y - (TS - faceH);
        if (timber) {
          const log = x % 5;
          g.set(px, py, pick(W, (log === 0 ? 0.12 : log === 1 ? 0.5 : 0.34) - fy * 0.012, px, py));
        } else {
          const course = Math.floor(fy / 3);
          const joint = fy % 3 === 0 || (x + (course % 2) * 4) % 8 === 0;
          g.set(px, py, pick(W, (joint ? 0.2 : 0.4) - fy * 0.012 + (r() - 0.5) * 0.05, px, py));
        }
        continue;
      }
      if (timber) {
        // Planked fighting platform.
        const plank = y % 5 === 0 || (x + Math.floor(y / 5) * 7) % 13 === 0;
        g.set(px, py, pick(W, (plank ? 0.42 : 0.68) + (r() - 0.5) * 0.08, px, py));
      } else {
        const slab = y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 5) % 10 === 0;
        g.set(px, py, pick(winter ? SNOW : W, (slab ? 0.5 : 0.7) + (r() - 0.5) * 0.06 + (winter ? 0.1 : 0), px, py));
      }
    }
  // Parapets with merlons on every outer edge.
  const merlon = (x: number, y: number, w: number, h: number) => {
    rectf(g, x, y, w, h, (xx, yy) => pick(W, 0.86 - (xx - x) * 0.05 - (yy - y) * 0.06, xx, yy));
    for (let xx = x; xx < x + w; xx++) g.set(xx, y + h, pick(W, 0.25, xx, y + h));
    if (winter) for (let xx = x; xx < x + w; xx++) g.set(xx, y, SNOW[6]);
  };
  const rail = (x: number, y: number, w: number, h: number) => rectf(g, x, y, w, h, (xx, yy) => pick(W, 0.55 - (yy - y) * 0.08, xx, yy));
  if (timber) {
    // Palisade: a row of pointed stakes on the outer edges.
    const stake = (x: number, y: number, vert: boolean) => {
      for (let k = 0; k < 4; k++) g.set(vert ? x : x + k, vert ? y + k : y, k === 0 ? W[4] : k === 3 ? W[0] : W[2]);
    };
    for (let i = 0; i < TS; i += 4) {
      if (north) { stake(ox + i, oy, true); stake(ox + i + 1, oy + 1, true); g.set(ox + i + 2, oy, W[1]); }
      if (south) { stake(ox + i, oy + TS - faceH - 4, true); stake(ox + i + 1, oy + TS - faceH - 3, true); }
      if (west) stake(ox, oy + i, false);
      if (east) stake(ox + TS - 4, oy + i, false);
    }
  } else {
    for (let i = 0; i < TS; i += 8) {
      if (north) { rail(ox + i, oy + 2, 8, 2); merlon(ox + i + 1, oy, 5, 4); }
      if (south) { rail(ox + i, oy + TS - faceH - 3, 8, 2); merlon(ox + i + 1, oy + TS - faceH - 5, 5, 4); }
      if (west) { rail(ox + 2, oy + i, 2, 8); merlon(ox, oy + i + 1, 4, 5); }
      if (east) { rail(ox + TS - 4, oy + i, 2, 8); merlon(ox + TS - 4, oy + i + 1, 4, 5); }
    }
  }

  if (v === Tile.Tower) {
    // Round tower: a ring of merlons, a conical roof with a lit and a shaded side, a finial on top.
    const cx = ox + 16;
    const cy = oy + 14;
    for (let y = -16; y <= 17; y++)
      for (let x = -16; x <= 16; x++) {
        const d = Math.hypot(x, y * 1.05);
        if (d > 15.5) continue;
        const px = cx + x;
        const py = cy + y;
        if (d > 11.5) {
          const a = Math.floor(((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * 16);
          g.set(px, py, a % 2 ? pick(W, 0.9 - (x + y) / 60, px, py) : pick(W, 0.4, px, py));
        } else if (d > 10) g.set(px, py, pick(W, 0.25, px, py));
        else {
          const roofR = timber ? R.thatch : R.red;
          const ang = Math.atan2(y, x);
          const lit = Math.cos(ang + 2.2);
          const rib = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 12) % 2;
          g.set(px, py, winter && lit > 0.2 ? pick(SNOW, 0.85 - d / 40, px, py) : pick(roofR, 0.5 + lit * 0.3 - d / 60 + (rib ? 0.04 : -0.04), px, py));
        }
      }
    g.set(cx, cy, GOLD); g.set(cx + 1, cy, GOLD); g.set(cx, cy - 1, [255, 240, 190]);
  }
  if (v === Tile.Gate) {
    // Gatehouse: a passage through the wall with iron-bound double doors.
    const vertical = !west || !east ? false : true;
    if (!vertical && !north && !south) {
      // Gate in a north-south wall: doors face east and west.
      rectf(g, ox + 4, oy + 6, 24, 20, (x, y) => (y === oy + 12 || y === oy + 19 ? STEEL[0] : pick(R.wood, (y - oy) % 4 === 0 ? 0.28 : 0.62, x, y)));
      for (let y = oy + 8; y < oy + 26; y += 3) { g.set(ox + 8, y, STEEL[3]); g.set(ox + 23, y, STEEL[3]); }
      rectf(g, ox + 15, oy + 6, 2, 20, DOOR);
    } else {
      rectf(g, ox + 6, oy + 5, 20, TS - 5, (x, y) => (x === ox + 12 || x === ox + 19 ? STEEL[0] : pick(R.wood, (x - ox) % 4 === 0 ? 0.28 : 0.62, x, y)));
      for (let x = ox + 8; x < ox + 25; x += 3) { g.set(x, oy + 10, STEEL[3]); g.set(x, oy + 24, STEEL[3]); }
      rectf(g, ox + 6, oy + 15, 20, 2, DOOR);
      // Arch stones around the passage.
      for (let y = oy + 4; y < oy + TS; y++) { g.set(ox + 5, y, pick(W, 0.9, ox + 5, y)); g.set(ox + 26, y, pick(W, 0.3, ox + 26, y)); }
      for (let x = ox + 5; x < ox + 27; x++) g.set(x, oy + 4, pick(W, 0.9, x, oy + 4));
    }
  }
  if (v === Tile.Hidden) {
    // A dark chute in the wall with a wooden frame and a stain below it.
    rectf(g, ox + 11, oy + 9, 10, 12, (x, y) => (x === ox + 11 || x === ox + 20 || y === oy + 9 ? R.wood[1] : DOOR));
    for (let y = 21; y < 31; y++) for (let x = 12; x < 20; x++) if (dith(ox + x, oy + y, 0.7 - (y - 21) * 0.06)) g.set(ox + x, oy + y, R.soil[0]);
  }
  // Cracks and missing stones as the piece takes damage.
  if (hpShare < 0.8) {
    const n = Math.round((1 - hpShare) * 5);
    for (let k = 0; k < n; k++) {
      let cx = ox + 4 + Math.floor(r() * 24);
      let cy = oy + 2 + Math.floor(r() * 8);
      for (let i = 0; i < 9 + n * 3; i++) {
        g.set(cx, cy, W[0]);
        if (i % 4 === 0) g.set(cx + 1, cy, pick(W, 0.2, cx, cy));
        cy++;
        cx += Math.floor(r() * 3) - 1;
        if (cy >= oy + TS) break;
      }
      if (hpShare < 0.4) rectf(g, ox + 3 + Math.floor(r() * 22), oy + 3 + Math.floor(r() * 18), 4, 3, (x, y) => pick(R.soil, 0.15 + ((x + y) % 2) * 0.08, x, y));
    }
  }
}

// =====================================================================================================
// Soldiers
// =====================================================================================================

interface LookSpec {
  helmet: 'crest' | 'cone' | 'kettle' | 'great' | 'hat' | 'turban' | 'hood' | 'none' | 'boar';
  shield: 'rect' | 'round' | 'kite' | 'oval' | 'pavise' | 'none';
  armor: 'plate' | 'mail' | 'cloth' | 'bare' | 'bronze';
  /** Metal of helmets and fittings. */
  metal: RGB[];
  /** Legs: bare skin, hose or patterned trousers. */
  legs: 'bare' | 'hose' | 'check';
  /** Riders wear a full caparison on the horse. */
  caparison: boolean;
}

const LOOKS: Record<Look, LookSpec> = {
  roman: { helmet: 'crest', shield: 'rect', armor: 'plate', metal: STEEL, legs: 'bare', caparison: false },
  gaul: { helmet: 'none', shield: 'oval', armor: 'bare', metal: BRONZE, legs: 'check', caparison: false },
  greek: { helmet: 'crest', shield: 'round', armor: 'bronze', metal: BRONZE, legs: 'bare', caparison: false },
  trojan: { helmet: 'boar', shield: 'round', armor: 'cloth', metal: BRONZE, legs: 'bare', caparison: false },
  medieval: { helmet: 'kettle', shield: 'kite', armor: 'mail', metal: STEEL, legs: 'hose', caparison: true },
  saxon: { helmet: 'hood', shield: 'round', armor: 'cloth', metal: STEEL, legs: 'hose', caparison: false },
  hussite: { helmet: 'kettle', shield: 'pavise', armor: 'cloth', metal: STEEL, legs: 'hose', caparison: false },
  pikeshot: { helmet: 'hat', shield: 'none', armor: 'cloth', metal: STEEL, legs: 'hose', caparison: false },
  ottoman: { helmet: 'turban', shield: 'round', armor: 'cloth', metal: BRONZE, legs: 'hose', caparison: true },
  byzantine: { helmet: 'cone', shield: 'oval', armor: 'mail', metal: STEEL, legs: 'hose', caparison: true },
};

export const FIG_W = 18;
export const FIG_H = 26;
/** Rows of headroom above the figure for spear points and plumes. */
const TOP = 4;

/**
 * One foot soldier facing right. `frame` 0/1 = walk cycle, `act` = striking or shooting.
 * `v` varies hair and small details between the men of a squad.
 */
function soldier(kind: UnitKind, look: Look, pal: RGB[], frame: number, act: boolean, v: number): Px {
  const L = LOOKS[look];
  const buf = new Px(FIG_W, FIG_H);
  // Draw with a vertical offset so weapon tips above the head have room.
  const g = { set: (x: number, y: number, c: RGB | null) => buf.set(x, y + TOP, c) } as unknown as Px;
  const M = L.metal;
  const gy = 20; // feet
  const hair = HAIR[v % HAIR.length];
  const peasant = kind === 'militia';
  const helmet = peasant ? (look === 'pikeshot' ? 'hat' : look === 'roman' || look === 'medieval' || look === 'byzantine' ? 'hood' : L.helmet === 'crest' || L.helmet === 'great' ? 'none' : L.helmet) : kind === 'archers' && L.helmet === 'kettle' ? 'hood' : L.helmet;
  const armor = peasant ? 'cloth' : kind === 'swords' ? (L.armor === 'cloth' ? 'mail' : L.armor) : kind === 'archers' || kind === 'gunners' || kind === 'crossbows' || kind === 'ladders' ? (L.armor === 'plate' || L.armor === 'mail' ? 'cloth' : L.armor) : L.armor;
  const box = (x: number, y: number, w: number, h: number, c: RGB | ((x: number, y: number) => RGB | null)) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g.set(xx, yy, typeof c === 'function' ? c(xx, yy) : c);
  };

  // Legs and boots (two-frame walk).
  const lx = frame ? 6 : 7;
  const rx = frame ? 11 : 10;
  for (let y = gy - 5; y < gy; y++) {
    const legC: RGB = L.legs === 'bare' ? SKIN : L.legs === 'check' ? ((y + v) % 2 ? pal[1] : BRONZE[2]) : LEATHER[1];
    g.set(lx, y, legC); g.set(lx + 1, y, legC);
    g.set(rx, y - (frame ? 1 : 0), legC); g.set(rx + 1, y - (frame ? 1 : 0), legC);
  }
  g.set(lx, gy, DOOR); g.set(lx + 1, gy, DOOR); g.set(lx + 2, gy, DOOR);
  g.set(rx, gy - (frame ? 1 : 0), DOOR); g.set(rx + 1, gy - (frame ? 1 : 0), DOOR); g.set(rx + 2, gy - (frame ? 1 : 0), DOOR);

  // Torso.
  for (let y = 8; y < 15; y++)
    for (let x = 5; x < 12; x++) {
      const lit = x < 8;
      let c: RGB;
      if (armor === 'plate') c = y % 2 ? M[lit ? 4 : 2] : M[lit ? 3 : 1]; // banded armour
      else if (armor === 'bronze') c = BRONZE[lit ? 3 : 1];
      else if (armor === 'mail') c = y < 10 ? ((x + y) % 2 ? M[2] : M[3]) : pal[lit ? 3 : 2]; // mail shoulders, surcoat
      else if (armor === 'bare') c = y < 12 ? (lit ? SKIN : [214, 168, 132]) : pal[lit ? 3 : 2];
      else c = pal[lit ? 3 : 2];
      g.set(x, y, c);
    }
  if (armor === 'plate' || armor === 'bronze') for (let x = 5; x < 12; x++) { g.set(x, 13, pal[2]); g.set(x, 14, x % 2 ? pal[3] : pal[1]); } // kilt in the side's colour
  if (armor === 'bare') for (let i = 0; i < 6; i++) g.set(5 + i, 8 + i, pal[3]); // cloak strap
  for (let x = 5; x < 12; x++) g.set(x, 15, LEATHER[0]); // belt
  if (look === 'pikeshot') for (let i = 0; i < 6; i++) g.set(5 + i, 9 + i, pal[4]); // sash
  // Back arm.
  g.set(4, 9, armor === 'cloth' || armor === 'mail' ? pal[2] : SKIN); g.set(4, 10, SKIN); g.set(4, 11, SKIN);

  // Head.
  box(6, 3, 5, 5, SKIN);
  g.set(10, 5, DOOR); // eye
  g.set(10, 7, [206, 150, 120]);
  if (helmet === 'none') { box(5, 2, 6, 2, hair); g.set(5, 4, hair); g.set(5, 5, hair); g.set(5, 6, hair); if (look === 'gaul') { g.set(9, 7, hair); g.set(10, 7, hair); g.set(10, 8, hair); } }
  if (helmet === 'hood') { box(5, 2, 6, 2, pal[1]); for (let y = 4; y < 9; y++) g.set(5, y, pal[1]); g.set(6, 8, pal[1]); g.set(4, 3, pal[0]); }
  if (helmet === 'crest') { box(5, 2, 7, 2, M[3]); g.set(5, 4, M[2]); g.set(5, 5, M[2]); g.set(11, 3, M[4]); box(6, 0, 6, 2, pal[3]); g.set(5, 1, pal[2]); g.set(12, 1, pal[4]); g.set(9, 6, M[2]); }
  if (helmet === 'boar') { box(5, 2, 6, 2, [236, 228, 206]); g.set(5, 4, [200, 190, 170]); g.set(8, 1, pal[3]); g.set(8, 0, pal[4]); g.set(7, 1, pal[2]); }
  if (helmet === 'cone') { box(5, 3, 7, 1, M[3]); box(6, 2, 5, 1, M[4]); box(7, 1, 3, 1, M[3]); g.set(8, 0, M[4]); g.set(10, 4, M[2]); g.set(5, 4, M[1]); g.set(5, 5, M[1]); }
  if (helmet === 'kettle') { box(4, 3, 9, 1, M[4]); box(6, 1, 5, 2, M[3]); g.set(6, 1, M[4]); g.set(4, 4, M[1]); g.set(12, 4, M[1]); }
  if (helmet === 'great') { box(5, 1, 7, 7, M[3]); box(5, 1, 2, 7, M[4]); box(8, 4, 4, 1, DOOR); box(6, 0, 5, 1, M[2]); g.set(10, 6, M[1]); g.set(10, 7, M[1]); }
  if (helmet === 'hat') { box(3, 3, 11, 1, LEATHER[1]); box(6, 1, 5, 2, LEATHER[2]); g.set(6, 1, LEATHER[3]); g.set(5, 0, pal[4]); g.set(4, 0, pal[4]); g.set(4, 1, pal[3]); g.set(5, 4, hair); g.set(5, 5, hair); }
  if (helmet === 'turban') { box(5, 1, 7, 3, [246, 240, 226]); box(6, 0, 5, 1, [226, 216, 200]); g.set(8, 0, pal[3]); g.set(8, 1, pal[3]); g.set(5, 3, [206, 196, 180]); g.set(10, 7, hair); g.set(9, 7, hair); }

  // Weapon and shield by kind.
  const wood = LEATHER[2];
  if (kind === 'infantry' || kind === 'militia' || kind === 'ladders' || kind === 'spearmen') {
    const flail = look === 'hussite' && kind === 'infantry';
    const pike = kind === 'spearmen';
    const fork = peasant;
    if (kind === 'ladders') {
      // Ladder on the back.
      for (let y = 1; y < 19; y++) { g.set(1, y, LEATHER[3]); g.set(3, y, LEATHER[2]); if (y % 3 === 0) g.set(2, y, LEATHER[3]); }
    }
    if (!act) {
      // Shaft upright in the front hand.
      // A pike is carried slanted forward over the shoulder, so it reads longer than a spear within the sprite.
      if (pike) { for (let y = -4; y < 19; y++) g.set(Math.round(17 - (y + 4) * 0.42), y, y < -1 ? STEEL[4 - ((y + 4) % 2)] : wood); }
      else for (let y = flail ? 2 : -2; y < 18; y++) g.set(13, y, wood);
      if (flail) { g.set(14, 2, STEEL[1]); g.set(15, 3, STEEL[1]); box(15, 4, 2, 3, LEATHER[1]); g.set(16, 7, STEEL[3]); }
      else if (pike) { /* tip drawn with the shaft */ }
      else if (fork) { g.set(12, -3, STEEL[2]); g.set(14, -3, STEEL[2]); g.set(12, -2, STEEL[2]); g.set(14, -2, STEEL[2]); }
      else { g.set(13, -4, STEEL[4]); g.set(13, -3, STEEL[4]); g.set(13, -2, STEEL[3]); g.set(12, -2, STEEL[2]); g.set(14, -2, STEEL[2]); }
      g.set(12, 11, SKIN);
    } else {
      // Thrust: shaft levelled forward (or the flail swung down).
      if (flail) { for (let i = 0; i < 7; i++) g.set(11 + i, 6 + Math.floor(i / 2), wood); box(16, 10, 2, 3, LEATHER[1]); g.set(17, 13, STEEL[3]); }
      else if (pike) { for (let x = 4; x < 21; x++) g.set(x, 11, wood); g.set(21, 11, STEEL[4]); g.set(20, 10, STEEL[3]); g.set(20, 12, STEEL[3]); }
      else { for (let x = 9; x < 18; x++) g.set(x, 11, wood); g.set(17, 11, STEEL[4]); g.set(17, 10, STEEL[3]); if (fork) g.set(17, 12, STEEL[3]); }
      g.set(12, 11, SKIN);
    }
    const sh = peasant || kind === 'ladders' || pike ? 'none' : L.shield;
    const sc = pal;
    if (sh === 'rect') { box(8, 8, 5, 9, (x, y) => (x === 8 || x === 12 || y === 8 || y === 16 ? sc[1] : sc[3])); g.set(10, 12, GOLD); g.set(10, 11, BRONZE[3]); g.set(10, 13, BRONZE[3]); g.set(9, 12, BRONZE[3]); g.set(11, 12, BRONZE[3]); }
    if (sh === 'round') { for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < 3.6) g.set(10 + x, 12 + y, Math.hypot(x, y) > 2.6 ? (look === 'saxon' ? LEATHER[2] : BRONZE[2]) : (x + y) % 2 && look === 'trojan' ? sc[4] : sc[3]); g.set(10, 12, look === 'saxon' ? STEEL[3] : GOLD); }
    if (sh === 'oval') { for (let y = -4; y <= 4; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x * 1.7, y) < 4.4) g.set(10 + x, 12 + y, Math.abs(y) < 1 ? sc[4] : x === 0 ? sc[2] : sc[3]); g.set(10, 12, GOLD); }
    if (sh === 'kite') { for (let y = 0; y < 9; y++) { const w = y < 3 ? 2 : y < 6 ? 1.5 : 2.5 - (y - 5) * 0.8; for (let x = -2; x <= 2; x++) if (Math.abs(x) <= w) g.set(10 + x, 8 + y, x < 0 ? sc[4] : sc[2]); } g.set(10, 10, GOLD); g.set(10, 11, GOLD); g.set(9, 10, GOLD); g.set(11, 10, GOLD); }
    if (sh === 'pavise') { box(8, 7, 5, 12, (x, y) => (x === 10 ? sc[4] : y === 7 || y === 18 ? LEATHER[1] : sc[2])); g.set(10, 10, [220, 40, 40]); g.set(9, 11, [220, 40, 40]); g.set(11, 11, [220, 40, 40]); g.set(10, 11, GOLD); }
  } else if (kind === 'swords') {
    // Sword raised (or cutting down when fighting) and a big shield.
    if (act) { for (let i = 0; i < 7; i++) g.set(12 + i, 6 + i, i < 2 ? LEATHER[1] : STEEL[4 - (i % 2)]); g.set(12, 7, GOLD); }
    else { for (let y = -1; y < 9; y++) g.set(14, y, y > 6 ? LEATHER[1] : STEEL[y % 2 ? 3 : 4]); g.set(13, 7, GOLD); g.set(15, 7, GOLD); }
    g.set(13, 9, SKIN);
    const sc = pal;
    box(6, 8, 6, 10, (x, y) => (x === 6 || x === 11 || y === 8 || y === 17 ? M[1] : y === 12 || x === 8 ? GOLD : sc[3]));
  } else if (kind === 'crossbows') {
    // Crossbow held level at the chest; the bow arms stick up and down at the front, a bolt when shooting.
    for (let x = 8; x < 16; x++) g.set(x, 10, LEATHER[3]);
    for (let y = 7; y < 14; y++) g.set(15, y, act ? STEEL[2] : wood);
    g.set(16, 7, STEEL[1]); g.set(16, 13, STEEL[1]);
    if (act) { for (let x = 11; x < 19; x++) g.set(x, 9, STEEL[4]); g.set(19, 9, STEEL[3]); }
    g.set(11, 11, SKIN);
    g.set(3, 8, LEATHER[1]); g.set(3, 9, LEATHER[2]); g.set(3, 10, LEATHER[2]); // bolt case
  } else if (kind === 'archers') {
    // Quiver on the back, bow in front; drawn with an arrow when shooting.
    g.set(3, 7, LEATHER[1]); g.set(3, 8, LEATHER[2]); g.set(3, 9, LEATHER[2]); g.set(2, 6, [246, 240, 226]); g.set(3, 6, [246, 240, 226]);
    const bow: [number, number][] = act ? [[13, 5], [14, 6], [15, 8], [15, 10], [15, 12], [14, 14], [13, 15]] : [[13, 5], [14, 6], [14, 8], [15, 10], [14, 12], [14, 14], [13, 15]];
    for (const [x, y] of bow) g.set(x, y, wood);
    if (act) { for (let y = 6; y < 15; y++) g.set(11, y, [236, 228, 206]); for (let x = 9; x < 17; x++) g.set(x, 10, LEATHER[3]); g.set(17, 10, STEEL[4]); }
    else for (let y = 6; y < 15; y++) g.set(13, y, [236, 228, 206]);
    g.set(12, 10, SKIN);
  } else if (kind === 'gunners') {
    // Musket: shouldered while marching, levelled on a fork rest when firing.
    if (act) {
      for (let x = 7; x < 18; x++) { g.set(x, 9, x < 11 ? LEATHER[3] : STEEL[0]); if (x < 11) g.set(x, 10, LEATHER[1]); }
      g.set(11, 8, STEEL[3]); g.set(17, 8, [255, 220, 120]); g.set(17, 9, [255, 160, 60]);
      for (let y = 10; y < 19; y++) g.set(15, y, LEATHER[1]);
    } else {
      // Upright on the shoulder: dark barrel well above the hat, wooden stock at the hip.
      for (let y = -3; y < 9; y++) g.set(13, y, STEEL[0]);
      g.set(14, -3, STEEL[2]);
      for (let y = 9; y < 14; y++) { g.set(13, y, LEATHER[3]); g.set(12, y + 1, LEATHER[1]); }
    }
    g.set(12, 10, SKIN);
    for (let i = 0; i < 6; i++) g.set(11 - i, 9 + i, LEATHER[3]); // bandolier
  }
  return buf;
}

export const HORSE_W = 30;
export const HORSE_H = 32;
const HTOP = 8;

/** Rider facing right. */
function rider(look: Look, pal: RGB[], frame: number, act: boolean, v: number): Px {
  const L = LOOKS[look];
  const buf = new Px(HORSE_W, HORSE_H);
  const g = { set: (x: number, y: number, c: RGB | null) => buf.set(x, y + HTOP, c), opaque: (x: number, y: number) => buf.opaque(x, y + HTOP) } as unknown as Px;
  const box = (x: number, y: number, w: number, h: number, c: RGB | ((x: number, y: number) => RGB | null)) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g.set(xx, yy, typeof c === 'function' ? c(xx, yy) : c);
  };
  const M = L.metal;
  const coats: RGB[][] = [LEATHER, [[60, 52, 60], [92, 84, 92], [130, 122, 128], [176, 168, 170], [214, 208, 206]], [[150, 140, 130], [190, 182, 170], [222, 216, 204], [240, 236, 226], [252, 250, 244]]];
  const coat = coats[v % 3];
  const gy = 22;
  // Legs (gallop cycle).
  const legs: [number, number][] = frame ? [[6, 0], [9, -1], [18, -1], [21, 0]] : [[5, -1], [10, 0], [17, 0], [22, -1]];
  for (const [x, lift] of legs) { for (let y = gy - 6; y < gy + lift; y++) g.set(x, y, coat[1]); g.set(x, gy + lift, DOOR); g.set(x + 1, gy + lift, DOOR); }
  // Body, neck, head, tail.
  for (let y = 11; y < 17; y++) for (let x = 4; x < 23; x++) if (Math.hypot((x - 13.5) / 9.6, (y - 13.5) / 3.3) <= 1) g.set(x, y, pick(coat, 0.75 - (y - 11) * 0.09, x, y));
  for (let i = 0; i < 6; i++) box(20 + Math.floor(i / 2), 12 - i, 3, 1, coat[2]);
  box(22, 5, 5, 3, coat[3]); g.set(26, 8, coat[2]); g.set(27, 7, coat[1]); g.set(25, 5, DOOR); g.set(22, 4, coat[1]); g.set(23, 4, coat[2]);
  for (let i = 0; i < 5; i++) g.set(20 + Math.floor(i / 2), 7 + i, DOOR); // mane
  for (let i = 0; i < 5; i++) g.set(3 - Math.floor(i / 2), 12 + i, DOOR); // tail
  if (L.caparison) {
    // Cloth over the horse in the side's colours, with a trimmed hem.
    for (let y = 11; y < 19; y++) for (let x = 5; x < 22; x++) if (g.opaque(x, y) || (y >= 16 && y < 19 && x > 5 && x < 21)) g.set(x, y, y === 18 ? pal[4] : (Math.floor(x / 4) + (y > 14 ? 1 : 0)) % 2 ? pal[3] : pal[2]);
    box(20, 8, 3, 4, pal[2]);
  } else { box(10, 11, 7, 2, pal[2]); g.set(10, 13, pal[3]); g.set(16, 13, pal[3]); } // saddle cloth
  // Rider.
  box(11, 5, 5, 6, (x, y) => (L.armor === 'cloth' ? pal[x < 13 ? 3 : 2] : L.armor === 'bare' ? SKIN : L.armor === 'bronze' ? BRONZE[x < 13 ? 3 : 1] : y < 7 ? M[x < 13 ? 4 : 2] : pal[x < 13 ? 3 : 2]));
  box(12, 11, 3, 3, L.legs === 'bare' ? SKIN : LEATHER[1]); g.set(14, 14, DOOR); g.set(15, 14, DOOR);
  box(12, 1, 4, 4, SKIN); g.set(15, 3, DOOR);
  if (L.helmet === 'crest' || L.helmet === 'boar') { box(11, 0, 6, 2, M[3]); box(11, -2, 5, 2, pal[3]); }
  else if (L.helmet === 'turban') { box(11, -1, 6, 3, [246, 240, 226]); g.set(13, -1, pal[3]); }
  else if (L.helmet === 'hat') { box(9, 1, 9, 1, LEATHER[1]); box(12, -1, 4, 2, LEATHER[2]); g.set(10, -1, pal[4]); g.set(11, -2, pal[4]); }
  else if (L.helmet === 'none' || L.helmet === 'hood') { box(11, 0, 5, 2, HAIR[v % 4]); g.set(11, 2, HAIR[v % 4]); g.set(11, 3, HAIR[v % 4]); }
  else if (L.helmet === 'cone') { box(11, 0, 6, 1, M[3]); box(12, -1, 4, 1, M[4]); g.set(13, -2, M[4]); }
  else { box(11, 0, 6, 5, M[3]); box(11, 0, 2, 5, M[4]); box(13, 2, 4, 1, DOOR); g.set(13, -1, pal[3]); g.set(14, -1, pal[4]); g.set(14, -2, pal[3]); } // great helm with a plume
  // Lance (couched when charging) and small shield.
  if (act) { for (let x = 12; x < 30; x++) g.set(x, 8, LEATHER[3]); g.set(29, 8, STEEL[4]); g.set(27, 7, pal[3]); g.set(26, 7, pal[3]); }
  else { for (let i = 0; i < 14; i++) g.set(17 + Math.floor(i / 5), 9 - i, LEATHER[3]); g.set(19, -5, STEEL[4]); g.set(19, -6, STEEL[4]); g.set(20, -3, pal[3]); g.set(21, -3, pal[3]); g.set(20, -2, pal[3]); }
  if (L.shield !== 'none') { box(9, 6, 3, 5, pal[3]); g.set(10, 8, GOLD); g.set(9, 6, pal[4]); }
  return buf;
}

/** Siege engines facing right. */
function engine(kind: UnitKind, pal: RGB[], frame: number, act: boolean): Px {
  if (kind === 'ram') {
    const g = new Px(42, 26);
    const swing = act ? (frame ? 3 : -2) : 0;
    // Wheels, frame, hide-covered roof, the log on chains.
    for (const wx of [7, 28]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d < 3.6) g.set(wx + x, 21 + y, d > 2.4 ? LEATHER[0] : d < 1 ? STEEL[3] : LEATHER[2]); }
    rectf(g, 3, 16, 31, 3, (x, y) => pick(LEATHER, y === 16 ? 0.7 : 0.35, x, y));
    for (const px of [4, 18, 32]) rectf(g, px, 7, 2, 10, LEATHER[1]);
    for (let y = 2; y < 9; y++) for (let x = 2 + (8 - y); x < 36 - (8 - y); x++) g.set(x, y, pick(y % 2 ? R.thatch : LEATHER, 0.7 - (y - 2) * 0.06 - (x % 5 === 0 ? 0.15 : 0), x, y));
    for (let x = 4; x < 34; x++) g.set(x, 1, pal[x % 4 < 2 ? 3 : 2]);
    rectf(g, 6 + swing, 11, 30, 3, (x, y) => pick(LEATHER, y === 11 ? 0.85 : y === 12 ? 0.6 : 0.3, x, y));
    rectf(g, 35 + swing, 10, 4, 5, (x, y) => pick(STEEL, 0.8 - (y - 10) * 0.12, x, y));
    g.set(12 + swing, 9, STEEL[2]); g.set(12 + swing, 10, STEEL[2]); g.set(26 + swing, 9, STEEL[2]); g.set(26 + swing, 10, STEEL[2]);
    return g;
  }
  if (kind === 'catapult') {
    const g = new Px(40, 36);
    // Trebuchet: A-frame, long arm with counterweight and sling; `act` shows the arm released.
    rectf(g, 4, 31, 32, 3, (x, y) => pick(LEATHER, y === 31 ? 0.75 : 0.35, x, y));
    for (const wx of [8, 31]) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) < 2.6) g.set(wx + x, 34 + y, LEATHER[0]);
    g.line(10, 31, 20, 12, () => LEATHER[2], 2); g.line(30, 31, 20, 12, () => LEATHER[1], 2);
    g.line(13, 25, 27, 25, () => LEATHER[2]);
    if (act) { g.line(20, 12, 31, 1, () => LEATHER[3], 2); g.line(20, 12, 13, 20, () => LEATHER[3], 2); rectf(g, 9, 20, 7, 6, (x, y) => pick(STEEL, 0.5 - (y - 20) * 0.05, x, y)); g.line(31, 1, 37, 4, () => [236, 228, 206]); }
    else { g.line(20, 12, 5, 24, () => LEATHER[3], 2); g.line(20, 12, 28, 6, () => LEATHER[3], 2); rectf(g, 25, 6, 7, 6, (x, y) => pick(STEEL, 0.5 - (y - 6) * 0.05, x, y)); g.line(5, 24, 9, 29, () => [236, 228, 206]); rectf(g, 8, 28, 3, 3, STEEL[3]); }
    g.set(20, 11, STEEL[4]); g.set(21, 11, STEEL[4]);
    for (let y = 4; y < 8; y++) g.set(20, y, LEATHER[1]);
    rectf(g, 21, 4, 4, 3, pal[3]); g.set(21, 4, pal[4]);
    return g;
  }
  // Cannon on a field carriage; recoils and flashes when fired.
  const g = new Px(36, 20);
  const rec = act ? -2 : 0;
  g.line(2 + rec, 17, 14 + rec, 12, () => LEATHER[2], 2);
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const d = Math.hypot(x, y); if (d < 5.6) g.set(14 + rec + x, 14 + y, d > 4.3 ? LEATHER[0] : d < 1.2 ? STEEL[3] : x === 0 || y === 0 || Math.abs(x) === Math.abs(y) ? LEATHER[1] : LEATHER[3]); }
  rectf(g, 10 + rec, 7, 20, 4, (x, y) => pick(BRONZE, 0.75 - (y - 7) * 0.16 - (x % 6 === 0 ? 0.2 : 0), x, y));
  rectf(g, 8 + rec, 6, 3, 6, (x, y) => pick(BRONZE, 0.6 - (y - 6) * 0.08, x, y));
  rectf(g, 29 + rec, 6, 2, 6, (x, y) => pick(BRONZE, 0.85 - (y - 6) * 0.1, x, y));
  g.set(31 + rec, 8, DOOR); g.set(31 + rec, 9, DOOR);
  if (act) { rectf(g, 32, 6, 3, 6, [255, 236, 150]); g.set(35, 5, [255, 160, 60]); g.set(35, 12, [255, 160, 60]); g.set(35, 8, [255, 160, 60]); }
  rectf(g, 4 + rec, 3, 4, 3, pal[3]); for (let y = 3; y < 13; y++) g.set(3 + rec, y, LEATHER[1]);
  return g;
}

/** Banner on a pole: the side's colours with a simple charge; leaders carry a larger one with a gold fringe. */
function banner(pal: RGB[], look: Look, frame: number, leader: boolean): Px {
  const w = leader ? 12 : 9;
  const h = leader ? 9 : 7;
  const g = new Px(w + 4, 32);
  for (let y = 2; y < 32; y++) g.set(1, y, y % 6 === 0 ? LEATHER[3] : LEATHER[1]);
  g.set(1, 1, GOLD); g.set(1, 0, GOLD); g.set(0, 1, GOLD); g.set(2, 1, GOLD);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const wave = Math.round(Math.sin((x + frame * 3) / 2.2));
      let c: RGB = pal[x < w / 2 ? 3 : 2];
      const cx = Math.floor(w / 2);
      const cy = Math.floor(h / 2);
      if (look === 'roman' || look === 'greek' || look === 'trojan') { if (Math.hypot(x - cx, y - cy) < 2.2) c = GOLD; } // disc
      else if (look === 'ottoman') { if (Math.hypot(x - cx, y - cy) < 2.6 && Math.hypot(x - cx - 1, y - cy) >= 2) c = [246, 240, 226]; } // crescent
      else if (look === 'hussite') { if ((x === cx && y > 0 && y < h - 1) || (y === h - 2 && Math.abs(x - cx) < 3) || (y === 1 && Math.abs(x - cx) < 2)) c = [236, 60, 50]; } // chalice
      else if (look === 'gaul' || look === 'saxon') { if ((x + y) % 4 < 2) c = pal[4]; } // stripes
      else if (x === cx || y === cy) c = look === 'pikeshot' ? [246, 240, 226] : GOLD; // cross
      if (leader && (y === 0 || y === h - 1 || x === w - 1)) c = GOLD;
      g.set(2 + x, 4 + y + (x > 2 ? wave : 0), c);
    }
  return g;
}

/** A man down: 12x5, lying. */
function fallen(pal: RGB[], v: number): Px {
  const g = new Px(12, 5);
  rectf(g, 3, 2, 6, 2, (x) => pal[x < 6 ? 2 : 1]);
  g.set(1, 2, SKIN); g.set(2, 2, SKIN); g.set(2, 3, SKIN);
  g.set(9, 3, LEATHER[1]); g.set(10, 3, LEATHER[1]); g.set(9, 2, LEATHER[1]);
  if (v % 2) { g.set(5, 1, LEATHER[2]); g.set(6, 0, LEATHER[2]); g.set(7, 0, STEEL[3]); } else { g.set(4, 4, STEEL[2]); g.set(5, 4, STEEL[3]); }
  return g;
}

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, make: () => Px, flip = false): HTMLCanvasElement {
  const k = key + (flip ? '<' : '');
  let c = cache.get(k);
  if (!c) {
    c = make().toCanvas(1);
    if (flip) {
      const m = document.createElement('canvas');
      m.width = c.width;
      m.height = c.height;
      const mx = m.getContext('2d')!;
      mx.translate(c.width, 0);
      mx.scale(-1, 1);
      mx.drawImage(c, 0, 0);
      c = m;
    }
    cache.set(k, c);
  }
  return c;
}

/** Soldier, rider or engine sprite as a canvas (for the unit sheet and the squad renderer). */
export function unitSprite(kind: UnitKind, look: Look, friend: boolean, frame: number, act: boolean, v: number, flip = false): HTMLCanvasElement {
  const pal = friend ? FRIEND : FOE;
  const side = friend ? 'f' : 'e';
  if (kind === 'knights') return sprite(`k${look}${side}${frame}${act ? 1 : 0}${v % 3}`, () => rider(look, pal, frame, act, v), flip);
  if (kind === 'ram' || kind === 'catapult' || kind === 'cannon') return sprite(`${kind}${side}${frame}${act ? 1 : 0}`, () => engine(kind, pal, frame, act), flip);
  return sprite(`${kind}${look}${side}${frame}${act ? 1 : 0}${v % 4}`, () => soldier(kind, look, pal, frame, act, v), flip);
}

export function bannerSprite(look: Look, friend: boolean, frame: number, leader: boolean): HTMLCanvasElement {
  return sprite(`b${look}${friend ? 'f' : 'e'}${frame}${leader ? 1 : 0}`, () => banner(friend ? FRIEND : FOE, look, frame, leader));
}

export function fallenSprite(friend: boolean, v: number): HTMLCanvasElement {
  return sprite(`x${friend ? 'f' : 'e'}${v % 2}`, () => fallen(friend ? FRIEND : FOE, v));
}

/** Formation offsets (pixels) for n figures around the squad centre, back rank first (drawn first). */
function formation(n: number, kind: UnitKind): [number, number][] {
  const out: [number, number][] = [];
  const mounted = kind === 'knights';
  const perRow = mounted ? 4 : kind === 'archers' || kind === 'gunners' || kind === 'crossbows' ? 6 : 5;
  const sx = mounted ? 16 : 10;
  const sy = mounted ? 11 : 8;
  const rows = Math.ceil(n / perRow);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    const col = i % perRow;
    out.push([Math.round((col - (inRow - 1) / 2) * sx + (row % 2) * 4), Math.round((row - (rows - 1) / 2) * sy)]);
  }
  return out.sort((a, b) => a[1] - b[1]);
}

export interface SquadPose {
  friend: boolean;
  look: Look;
  moving: boolean;
  /** Fighting or firing right now. */
  acting: boolean;
  /** Facing left. */
  left: boolean;
  tick: number;
}

/** Draws a squad at pixel position (px, py): its men in formation, its engine with crew, its banner. */
export function drawSquad(ctx: CanvasRenderingContext2D, q: Squad, px: number, py: number, pose: SquadPose): void {
  const { friend, look, moving, acting, left, tick } = pose;
  const m = men(q);
  if (q.kind === 'ram' || q.kind === 'catapult' || q.kind === 'cannon') {
    const act = acting && (q.kind === 'ram' ? true : q.cd > BATTLE.units[q.kind].reload - 12);
    const c = unitSprite(q.kind, look, friend, Math.floor(tick / 5) % 2, act, 0, left);
    ctx.fillStyle = 'rgba(30, 28, 70, 0.28)';
    ctx.fillRect(Math.round(px - c.width / 2) + 3, Math.round(py + 9), c.width - 6, 3);
    ctx.drawImage(c, Math.round(px - c.width / 2), Math.round(py - c.height + 10));
    const crew = Math.min(4, Math.ceil(m / 3));
    for (let i = 0; i < crew; i++) {
      const f = unitSprite('militia', look, friend, moving || acting ? (Math.floor(tick / 5) + i) % 2 : 0, false, i, left);
      ctx.drawImage(f, Math.round(px - 24 + i * 13), Math.round(py - FIG_H + (q.kind === 'ram' ? 15 : 18 + (i % 2) * 3)));
    }
    return;
  }
  const mounted = q.kind === 'knights';
  const n = Math.max(1, Math.min(mounted ? 8 : 15, Math.ceil(m / (mounted ? 1.5 : 2))));
  const offs = formation(n, q.kind);
  const flagAt = Math.floor(n / 2);
  offs.forEach(([dx, dy], i) => {
    const frame = moving ? (Math.floor(tick / 4) + i) % 2 : 0;
    const strike = acting && (Math.floor(tick / 5) + i) % 3 === 0;
    const c = unitSprite(q.kind, look, friend, frame, strike, i + q.id, left);
    const flee = q.routed ? ((tick + i * 3) % 6 < 3 ? -1 : 0) : 0;
    // Men do not stand on a grid: each keeps his own small offset, and steps forward when he strikes.
    const seed = (q.id * 31 + i * 17) % 13;
    const step = strike && BATTLE.units[q.kind].ranged === 0 ? 4 : 0;
    const x = Math.round(px + (left ? -dx - step : dx + step) - c.width / 2) + (seed % 3) - 1;
    const y = Math.round(py + dy - c.height + 8 + flee) + (seed % 4 === 0 ? 1 : 0);
    // Soft contact shadow so the men sit on the ground.
    ctx.fillStyle = 'rgba(30, 28, 70, 0.28)';
    ctx.fillRect(x + (mounted ? 5 : 4), y + c.height - 2, mounted ? 20 : 10, 2);
    ctx.drawImage(c, x, y);
    if (i === flagAt && !q.routed) {
      const b = bannerSprite(look, friend, Math.floor(tick / 6) % 2, q.aura);
      ctx.drawImage(b, x + (mounted ? 8 : 2), y - 10);
    }
  });
}

// =====================================================================================================
// Effects
// =====================================================================================================

/** Art of the defence works, drawn over the map (cauldrons over the men on the wall). */
export function drawWork(ctx: CanvasRenderingContext2D, s: BattleState, w: Work): void {
  const ox = (w.tile % s.w) * TS;
  const oy = Math.floor(w.tile / s.w) * TS;
  const W = BATTLE.works[w.kind];
  if (w.ready > s.tick) {
    // Under construction: timber, a mallet swinging, progress.
    const p = 1 - (w.ready - s.tick) / W.build;
    ctx.drawImage(sprite('wsite', siteArt), ox, oy);
    if (Math.floor(s.tick / 4) % 2) { ctx.fillStyle = '#d6a46a'; ctx.fillRect(ox + 20, oy + 8, 2, 2); ctx.fillRect(ox + 24, oy + 10, 2, 2); }
    ctx.fillStyle = 'rgba(20,16,30,0.8)';
    ctx.fillRect(ox + 3, oy + 27, 26, 4);
    ctx.fillStyle = '#ffd36b';
    ctx.fillRect(ox + 4, oy + 28, Math.round(24 * p), 2);
    return;
  }
  if (w.kind === 'palisade') {
    const worn = w.left < BATTLE.works.palisade.hp / 2;
    ctx.drawImage(sprite(`wpal${worn ? 1 : 0}`, () => palisadeArt(worn)), ox, oy);
  } else if (w.kind === 'pits') ctx.drawImage(sprite(`wpit${w.left > 1 ? 0 : 1}`, () => pitsArt(w.left <= 1)), ox, oy);
  else if (w.kind === 'cauldron') {
    ctx.drawImage(sprite('wcau', cauldronArt), ox + 8, oy - 8);
    const hot = w.cd <= 0;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ff9a3c' : '#ffe08a'; ctx.fillRect(ox + 12 + ((i * 3 + Math.floor(s.tick / 2)) % 9), oy + 9 - ((s.tick + i * 3) % 4), 2, 2); }
    if (hot) for (let i = 0; i < 4; i++) { const h = (s.tick * 0.7 + i * 6) % 20; ctx.fillStyle = `rgba(240, 240, 250, ${(0.6 - h * 0.028).toFixed(2)})`; ctx.fillRect(ox + 11 + ((i * 5) % 11) + Math.round(Math.sin(h / 3)), oy - 9 - Math.round(h), 3, 3); }
    // Batches left.
    for (let i = 0; i < w.left; i++) { ctx.fillStyle = '#1e1826'; ctx.fillRect(ox + 27, oy - 6 + i * 5, 4, 4); ctx.fillStyle = hot ? '#ffd36b' : '#8a7f90'; ctx.fillRect(ox + 28, oy - 5 + i * 5, 2, 2); }
  }
}

function siteArt(): Px {
  const g = new Px(TS, TS);
  for (let k = 0; k < 4; k++) rectf(g, 4 + k * 2, 14 + k * 3, 20, 2, (x, y) => pick(R.wood, 0.8 - ((x + y) % 5) * 0.08, x, y));
  g.line(6, 26, 14, 6, () => R.wood[2], 2);
  g.line(26, 26, 18, 6, () => R.wood[1], 2);
  return g;
}

function palisadeArt(worn: boolean): Px {
  const g = new Px(TS, TS);
  // Two rows of sharpened stakes leaning outward, with a rope between them.
  for (const [row, y0] of [[0, 4], [1, 15]])
    for (let i = 0; i < 6; i++) {
      if (worn && (i * 5 + row * 3) % 4 === 0) { rectf(g, 1 + i * 5 + row * 2, y0 + 10, 4, 2, R.wood[1]); continue; }
      const x = 1 + i * 5 + row * 2;
      for (let y = 0; y < 14; y++) { g.set(x, y0 + y, y < 3 ? R.wood[4] : R.wood[3]); if (y > 0) g.set(x + 1, y0 + y, y < 3 ? R.wood[4] : R.wood[2]); if (y > 1) g.set(x + 2, y0 + y, R.wood[0]); }
      g.set(x + 3, y0 + 14, [40, 44, 70]); g.set(x + 1, y0 + 14, [40, 44, 70]);
    }
  for (let x = 1; x < 30; x++) if (!worn || x % 7 > 1) g.set(x, 11 + (x % 5 === 2 ? 1 : 0), R.wheat[2]);
  return g;
}

function pitsArt(used: boolean): Px {
  const g = new Px(TS, TS);
  for (const [i, [cx, cy]] of [[8, 9], [22, 8], [15, 17], [7, 25], [24, 25]].entries()) {
    const open = used && i % 2 === 0;
    for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x / 6, y / 4);
      if (d > 1) continue;
      g.set(cx + x, cy + y, d > 0.8 ? R.soil[3] : open ? [30, 24, 44] : (x + y * 2) % 3 === 0 ? R.wood[2] : R.soil[1]);
    }
    g.line(cx - 1, cy + 2, cx - 1, cy - 3, () => R.wood[4]);
    g.set(cx + 2, cy, R.wood[4]); g.set(cx + 2, cy + 1, R.wood[3]);
  }
  return g;
}

function cauldronArt(): Px {
  const g = new Px(18, 22);
  g.line(1, 21, 8, 1, () => R.wood[1], 2);
  g.line(16, 21, 9, 1, () => R.wood[2], 2);
  for (let y = 2; y < 7; y++) g.set(8, y, STEEL[1]);
  for (let y = 0; y < 9; y++) {
    const half = y < 2 ? 6 : Math.round(6 - Math.max(0, y - 4) * 0.8);
    for (let x = -half; x <= half; x++) g.set(8 + x, 7 + y, y === 0 ? STEEL[3] : y === 1 ? [206, 110, 60] : pick(STEEL, 0.38 - (x + half) * 0.025, x, y));
  }
  return g;
}

export function drawFx(ctx: CanvasRenderingContext2D, f: Fx, tick: number, alpha: number): void {
  const age = tick - f.t + alpha;
  const life = f.k === 'ball' || f.k === 'stone' ? 11 : f.k === 'hit' ? 7 : f.k === 'pour' || f.k === 'trap' ? 13 : f.k === 'shot' ? 12 : 6;
  if (age > life || age < 0) return;
  const p = age / life;
  const X = (a: number) => Math.round(a * TS);
  const len = Math.hypot(f.x1 - f.x0, f.y1 - f.y0) || 1e-6;
  const ux = (f.x1 - f.x0) / len;
  const uy = (f.y1 - f.y0) / len;
  if (f.k === 'hit') {
    // Splinters and dust.
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 3 ? '#d6a46a' : '#f6f1ea';
      ctx.fillRect(X(f.x0) + Math.round(Math.cos(i * 0.7) * age * 2.4), X(f.y0) + Math.round(Math.sin(i * 0.7) * age * 1.6 - age), 2, 2);
    }
    return;
  }
  if (f.k === 'pour') {
    // Hot water over the wall, then a cloud of steam at its foot.
    for (let i = 0; i < 12; i++) {
      const pp = Math.min(1, p * 2 - (i % 6) * 0.08);
      if (pp < 0) continue;
      ctx.fillStyle = pp < 1 ? (i % 3 ? '#e8a05a' : '#fff0c0') : `rgba(244, 244, 252, ${(0.7 * (1 - p)).toFixed(2)})`;
      const r = pp < 1 ? 3 : 5 + (i % 3) * 2;
      ctx.fillRect(X(f.x0 + (f.x1 - f.x0) * pp) + ((i * 7) % 25) - 12, X(f.y0 + (f.y1 - f.y0) * pp) - (pp < 1 ? 6 : Math.round(p * 22)) + ((i * 5) % 9), r, r);
    }
    return;
  }
  if (f.k === 'trap') {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 3 ? '#7f5560' : '#d6a46a';
      ctx.fillRect(X(f.x0) + Math.round(Math.cos(i * 0.9) * age * 1.9), X(f.y0) + Math.round(Math.sin(i * 0.9) * age - age * (1.6 - age * 0.1)), 3, 3);
    }
    return;
  }
  if (f.k === 'arrow') {
    // A small volley: three shafts on slightly different arcs.
    for (let i = -1; i <= 1; i++) {
      const pp = Math.min(1, Math.max(0, p + i * 0.06));
      const x = f.x0 + (f.x1 - f.x0) * pp + uy * i * 0.25;
      const y = f.y0 + (f.y1 - f.y0) * pp - ux * i * 0.25 - Math.sin(pp * Math.PI) * (0.5 + len * 0.05);
      const tilt = uy - (0.5 - pp) * 0.8;
      ctx.fillStyle = '#3a2a3e';
      for (let k = 0; k < 5; k++) ctx.fillRect(X(x) - Math.round(ux * k), X(y) - 8 - Math.round(tilt * k), 1, 1);
      ctx.fillStyle = '#f6f1ea';
      ctx.fillRect(X(x) - Math.round(ux * 5), X(y) - 8 - Math.round(tilt * 5), 1, 1);
    }
    return;
  }
  if (f.k === 'shot') {
    // Muzzle flash, then a drifting puff of powder smoke.
    if (p < 0.2) { ctx.fillStyle = '#fff4b4'; ctx.fillRect(X(f.x0) + Math.round(ux * 12) - 1, X(f.y0) - 12 + Math.round(uy * 12), 3, 3); }
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(236, 232, 226, ${(0.75 * (1 - p)).toFixed(2)})`;
      const r = 2 + Math.round(p * 4) + (i % 2);
      ctx.fillRect(X(f.x0) + Math.round(ux * (10 + i * 2)) + Math.round(Math.sin(i * 2.1) * 4) - Math.round(r / 2), X(f.y0) - 12 - Math.round(p * 10) + Math.round(Math.cos(i * 1.7) * 3), r, r);
    }
    return;
  }
  // Cannon ball or trebuchet stone: a lofted shot with its shadow, then dust where it lands.
  const x = f.x0 + (f.x1 - f.x0) * p;
  const lift = Math.sin(p * Math.PI) * (f.k === 'stone' ? 2.2 : 1.1);
  const y = f.y0 + (f.y1 - f.y0) * p;
  ctx.fillStyle = 'rgba(30, 28, 70, 0.3)';
  ctx.fillRect(X(x) - 2, X(y), 5, 2);
  ctx.fillStyle = f.k === 'ball' ? '#2c335e' : '#aaa6bc';
  ctx.fillRect(X(x) - 2, X(y - lift) - 2, 5, 5);
  ctx.fillStyle = f.k === 'ball' ? '#5c77b0' : '#f6f1ea';
  ctx.fillRect(X(x) - 1, X(y - lift) - 2, 2, 2);
  if (p > 0.85) {
    ctx.fillStyle = '#d6a46a';
    for (let i = 0; i < 10; i++) ctx.fillRect(X(f.x1) + Math.round(Math.cos(i * 0.63) * (4 + (p - 0.85) * 60)), X(f.y1) + Math.round(Math.sin(i * 0.63) * (3 + (p - 0.85) * 36)), 3, 3);
  }
}

export function drawFire(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
  const bx = Math.round(x * TS);
  const by = Math.round(y * TS);
  for (let i = 0; i < 26; i++) {
    const fx = bx + ((i * 7 + tick) % 23) - 11;
    const h = (tick * 1.1 + i * 9) % 30;
    ctx.fillStyle = h > 20 ? '#e2542e' : h > 9 ? '#ff9a3c' : '#ffe08a';
    ctx.fillRect(fx, by + 6 - Math.round(h), 3, 3);
  }
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `rgba(56, 48, 66, ${(0.5 - i * 0.05).toFixed(2)})`;
    ctx.fillRect(bx - 8 + ((i * 5 + Math.floor(tick / 3)) % 16), by - 30 - ((tick + i * 11) % 28), 5, 5);
  }
}

export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number, share: number, attackerIsFriend: boolean): void {
  const bx = Math.round(x * TS);
  const by = Math.round(y * TS) + 8;
  ctx.fillStyle = 'rgba(30, 28, 70, 0.3)';
  ctx.fillRect(bx - 2, by, 9, 2);
  ctx.fillStyle = '#3a2a3e';
  ctx.fillRect(bx, by - 34, 2, 34);
  ctx.fillStyle = `rgb(${GOLD.join(',')})`;
  ctx.fillRect(bx - 1, by - 36, 4, 3);
  const def = attackerIsFriend ? FOE : FRIEND;
  const atk = attackerIsFriend ? FRIEND : FOE;
  for (let yy = 0; yy < 12; yy++)
    for (let xx = 0; xx < 18; xx++) {
      const c = xx / 18 < share ? atk : def;
      const wave = Math.round(Math.sin((xx + tick / 3) / 2.6) * 1.4);
      const shade = yy === 5 || yy === 6 ? 4 : xx % 6 < 3 ? 3 : 2;
      ctx.fillStyle = `rgb(${c[shade].join(',')})`;
      ctx.fillRect(bx + 2 + xx, by - 33 + yy + (xx > 2 ? wave : 0), 1, 1);
    }
}

/** Thumbnail for the menu: the starting position of a battle. */
export function drawBattlePreview(id: string): HTMLCanvasElement {
  const s = createBattle(id, 1);
  const sc = battleById(id)!;
  const map = renderMap(s);
  const c = document.createElement('canvas');
  c.width = map.width;
  c.height = map.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(map, 0, 0);
  for (const q of Object.values(s.squads).sort((a, b) => a.y - b.y))
    drawSquad(ctx, q, q.x * TS, q.y * TS, { friend: q.side === sc.player, look: sc.look?.[q.side] ?? 'medieval', moving: false, acting: false, left: q.x > s.flag.x, tick: 0 });
  drawFlag(ctx, s.flag.x, s.flag.y, 0, 0, sc.player === 'atk');
  return c;
}
