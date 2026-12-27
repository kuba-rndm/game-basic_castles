// Alternative looks of the tactics mode: the same battle drawn with other hands. The default look is `classic`
// and only wraps the painters in world.ts and people.ts; the others are built from painted sheets
// (design/looks/build.py makes public/looks/<look>/).
import { gateGone, gateOpen, isGate, isUp, near4 } from '../../sim/tactics/map';
import type { Link, TacKind, TacState } from '../../sim/tactics/types';
import papir from './atlas/papir.json';
import robot from './atlas/robot.json';
import sen from './atlas/sen.json';
import { drawMan, FR } from './people';
import { C, clamp, css, fbm, hash2, mkCanvas, vnoise } from './pix';
import * as W0 from './world';
import { PAD, T, type Item, type Sprite, type World } from './world';

export type LookId = 'classic' | 'sen' | 'robot' | 'papir';
export const LOOKS = ['sen', 'robot', 'papir'] as const;

/** Colours the screen itself draws with (plates, arrows, bars, texts). */
export interface Ui {
  ink: string; cream: string; gold: string; own: string; foe: string;
  /** Plates: ground of own (resting, selected) and of the enemy, and their strength bars. */
  ownPlate: string; ownPlateOn: string; foePlate: string; ownBar: string; foeBar: string;
  sel: string; range: string; selFoe: string; bad: string; no: string; outside: string; shadow: string;
  dust: string[]; chip: string[]; stone: string[]; smoke: string[]; fire: string[];
}
export interface Look {
  id: LookId;
  ui: Ui;
  /** Painted with smooth edges (paper) or as pixels. */
  smooth: boolean;
  /** Pixels of the pictures per map pixel. */
  r: number;
  wallH(c: string): number;
  heights: number[];
  paintWorld(s: TacState, o: { season: number; wood: boolean; tents: boolean }): World;
  wall(s: TacState, t: number, wood: boolean, winter: boolean): Item;
  rubble(t: number, wood: boolean): Sprite;
  link(s: TacState, k: Link): Item | null;
  man(g: CanvasRenderingContext2D, kind: TacKind, colors: string, mine: boolean, id: number, f: number, x: number, y: number, flip: boolean, back: boolean): void;
  engine(kind: string, a: number, mine: boolean): Sprite;
  flag(mine: boolean, f: number): Sprite;
  stakes(): Sprite;
  pits(seen: boolean): Sprite;
  /** Pattern of the ground where squads may not stand, or null for a plain tint. */
  outside?: HTMLCanvasElement;
  /** Large bold figures need room: one of them stands for two men, except at the engines. */
  sparse?: boolean;
  /** Orders as one solid curved line with stops instead of a dashed arrow. */
  metro?: string;
  /** Light and small things in the air over the finished picture, in screen pixels. */
  air?(g: CanvasRenderingContext2D, w: number, h: number, clock: number, u: number, cam: { x: number; y: number }, z: number): void;
}

/** Draws a sprite standing on x, y, whatever the size of its pixels. */
export function put(g: CanvasRenderingContext2D, p: Sprite, x: number, y: number): void {
  const k = p.k ?? 1;
  if (k === 1) g.drawImage(p.cv, x - p.ax, y - p.ay);
  else g.drawImage(p.cv, x - p.ax * k, y - p.ay * k, p.cv.width * k, p.cv.height * k);
}

const classic: Look = {
  id: 'classic',
  smooth: false,
  r: 1,
  ui: {
    ink: '#2a1c33', cream: '#fff3d8', gold: '#ffd36b', own: css(C.blue[3]), foe: css(C.red[3]),
    ownPlate: css(C.blue[1]), ownPlateOn: css(C.blue[2]), foePlate: css(C.red[1]), ownBar: '#b5d6fa', foeBar: '#ffb090',
    sel: 'rgba(255,243,216,.95)', range: 'rgba(255,243,216,.55)', selFoe: '#ff8a5c', bad: '#ff6a4a', no: '#e6d3b4', outside: 'rgba(42,28,51,.42)', shadow: 'rgba(42,28,64,.3)',
    dust: ['#e6d3b4', '#cfb597', '#b39a84', '#f3e6cc'], chip: ['#cd9660', '#a7704f', '#80524a', '#e8bd82'], stone: ['#ebdfcf', '#9a90b0', '#c2b7bb', '#6a618a'],
    smoke: ['#f3f0ea', '#cfcad2', '#b0a8bf'], fire: W0.FIRE.map((c) => css(c)),
  },
  wallH: W0.wallH,
  heights: [25, 18, 14],
  paintWorld: W0.paintWorld,
  wall: W0.wallItem,
  rubble: W0.rubbleSprite,
  link: W0.linkSprite,
  man: (g, kind, colors, mine, id, f, x, y, flip, back) => drawMan(g, kind, colors as Parameters<typeof drawMan>[2], mine, id, f, x, y, flip, back),
  engine: (kind, a, mine) => W0.engine(kind, a, mine ? C.blue : C.red),
  flag: (mine, f) => W0.flag(mine ? C.blue : C.red, f, true),
  stakes: W0.stakes,
  pits: W0.pits,
};

// ---------- the painted looks ----------

interface Paint {
  ui: Ui;
  smooth: boolean;
  /** Outline and the two tones of wood, for ladders, stairs, gates and stakes. */
  line: string; wood: [string, string, string]; hole: string;
  /** Light edge of a wall, shade on its face, colour of cast shadows. */
  lit: string; face: string; cast: string; castAlpha: number;
  /** Edges of the ground layers. */
  rim: Record<'yard' | 'earth' | 'water', string>;
  flag: [string, string, string];
  flagFoe: [string, string, string];
  trees: string[];
}
const PAINT: Record<(typeof LOOKS)[number], Paint> = {
  sen: {
    smooth: false,
    line: '#2e2254', wood: ['#e0a878', '#a96f5c', '#6d4560'], hole: '#33214f',
    lit: '#fff3dc', face: 'rgba(116,82,160,', cast: '#6b4fa6', castAlpha: 0.42,
    rim: { yard: '#8d74ae', earth: '#c98f9c', water: '#fbe6e6' },
    flag: ['#2558c8', '#5b93f2', '#17357f'], flagFoe: ['#d6344a', '#ff7f7a', '#7d1a44'],
    trees: ['tree0', 'tree1', 'tree0', 'tree2', 'tree1', 'tree3', 'tree0'],
    ui: {
      ink: '#2e2254', cream: '#fff6ea', gold: '#ffd98a', own: '#3f7cf0', foe: '#e8465a',
      ownPlate: '#2851b4', ownPlateOn: '#4a86ee', foePlate: '#a8244a', ownBar: '#bfe0ff', foeBar: '#ffb9a8',
      sel: '#fff6ea', range: 'rgba(255,246,234,.6)', selFoe: '#ff7f7a', bad: '#ff5f6d', no: '#e6d0e8', outside: 'rgba(78,50,128,.18)', shadow: 'rgba(74,48,128,.38)',
      dust: ['#ffe3d2', '#f6c3c3', '#e2b4d6', '#fff3e6'], chip: ['#e0a878', '#a96f5c', '#6d4560', '#ffd0a0'], stone: ['#f4e2ea', '#c9b2da', '#ffe8d4', '#8d74ae'],
      smoke: ['#fff3f6', '#f3d3e4', '#d9c0ea'], fire: ['#a02a5c', '#e8465a', '#ff9a6a', '#ffd98a', '#fff6ea'],
    },
  },
  robot: {
    smooth: false,
    line: '#121114', wood: ['#f0eadd', '#121114', '#121114'], hole: '#121114',
    lit: '#f0eadd', face: 'rgba(18,17,20,', cast: '#121114', castAlpha: 1,
    rim: { yard: '#121114', earth: '#f0eadd', water: '#121114' },
    flag: ['#2b54ff', '#2b54ff', '#121114'], flagFoe: ['#121114', '#121114', '#121114'],
    trees: ['tree0', 'tree2', 'tree1', 'tree3', 'tree0', 'tree2', 'tree3'],
    ui: {
      ink: '#121114', cream: '#ffffff', gold: '#ff2d78', own: '#2b54ff', foe: '#121114',
      ownPlate: '#2b54ff', ownPlateOn: '#1a37c4', foePlate: '#121114', ownBar: '#ffffff', foeBar: '#ffffff',
      sel: '#ff2d78', range: 'rgba(43,84,255,.9)', selFoe: '#ff2d78', bad: '#ff2d78', no: '#d8d2c6', outside: 'rgba(18,17,20,.3)', shadow: 'rgba(18,17,20,.0)',
      dust: ['#121114', '#ffffff', '#ffffff'], chip: ['#121114', '#ffffff'], stone: ['#121114', '#ffffff', '#ffffff'],
      smoke: ['#ffffff', '#ffffff', '#121114'], fire: ['#121114', '#ff2d78', '#ff2d78', '#ffffff', '#ffffff'],
    },
  },
  papir: {
    smooth: true,
    line: '#0a2a55', wood: ['#eef2f6', '#b9c8d9', '#7f98b5'], hole: '#0a2244',
    lit: '#ffffff', face: 'rgba(10,38,84,', cast: '#04132e', castAlpha: 0.55,
    rim: { yard: '#6f93bd', earth: '#5d7ea6', water: '#8fb0d2' },
    flag: ['#f4f7fa', '#ffffff', '#b9c8d9'], flagFoe: ['#e85448', '#ff8a78', '#a52a34'],
    trees: ['tree0', 'tree1', 'tree2', 'tree0', 'tree3', 'tree1', 'tree0'],
    ui: {
      ink: '#08254a', cream: '#f6f9fc', gold: '#ffe07a', own: '#f6f9fc', foe: '#f0604f',
      ownPlate: '#2f69ad', ownPlateOn: '#5b98dc', foePlate: '#c23a3c', ownBar: '#f6f9fc', foeBar: '#ffd0c4',
      sel: '#ffe07a', range: 'rgba(246,249,252,.5)', selFoe: '#ff8a78', bad: '#ff6a58', no: '#b9c8d9', outside: 'rgba(3,14,36,.4)', shadow: 'rgba(4,19,46,.5)',
      dust: ['#dfe8f1', '#a9bfd6', '#f6f9fc', '#7f98b5'], chip: ['#f6f9fc', '#b9c8d9', '#7f98b5'], stone: ['#ffffff', '#cfdbe7', '#9fb5cc'],
      smoke: ['#f6f9fc', '#cfdbe7', '#a9bfd6'], fire: ['#c23a3c', '#f0604f', '#ff9a6a', '#ffe07a', '#ffffff'],
    },
  },
};
/** Cut pieces of the atlas and the surfaces, loaded before the battle opens. */
interface Kit { r: number; s: Record<string, Sprite>; tex: Record<string, HTMLCanvasElement> }

const image = (src: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Missing picture ${src}`)); i.src = src; });
const copy = (i: CanvasImageSource, x: number, y: number, w: number, h: number): HTMLCanvasElement => { const c = mkCanvas(w, h); c.getContext('2d')!.drawImage(i, x, y, w, h, 0, 0, w, h); return c; };

export async function loadLook(id: string): Promise<Look> {
  if (!(LOOKS as readonly string[]).includes(id)) return classic;
  const look = id as (typeof LOOKS)[number];
  const dir = `looks/${look}/`;
  const meta = { sen, robot, papir }[look] as { r: number; s: Record<string, number[]> };
  const atlas = await image(`${dir}atlas.webp`);
  const kit: Kit = { r: meta.r, s: {}, tex: {} };
  for (const [n, [x, y, w, h, ax, ay]] of Object.entries(meta.s)) kit.s[n] = { cv: copy(atlas, x, y, w, h), ax, ay, k: 1 / meta.r };
  if (look === 'robot') kit.tex = robotTextures();
  else await Promise.all(['grass', 'yard', 'earth', 'face', 'top', 'water'].map(async (n) => { const i = await image(`${dir}tex-${n}.webp`); kit.tex[n] = copy(i, 0, 0, i.width, i.height); }));
  return makeLook(look, kit);
}

const PAPER = '#f0eadd';
const INK = '#121114';
/** Black ink on paper: every surface is a rhythm of lines and dots. */
function robotTextures(): Record<string, HTMLCanvasElement> {
  const make = (w: number, h: number, f: (d: (x: number, y: number, ww?: number, hh?: number) => void) => void, bg = PAPER) => {
    const c = mkCanvas(w, h);
    const g = c.getContext('2d')!;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    f((x, y, ww = 1, hh = 1) => { g.fillRect(((x % w) + w) % w, ((y % h) + h) % h, ww, hh); });
    return c;
  };
  return {
    grass: make(256, 256, (d) => {
      for (let i = 0; i < 26; i++) { const x = Math.floor(hash2(i, 1) * 250); const y = Math.floor(hash2(i, 2) * 250); if (i % 3 === 0) { d(x, y - 4, 1, 4); d(x - 2, y - 3, 1, 2); d(x - 3, y - 4); d(x + 2, y - 3, 1, 2); d(x + 3, y - 4); } else d(x, y, i % 3 === 1 ? 2 : 1, 1); }
    }),
    earth: make(128, 128, (d) => { for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) if (hash2(x, y, 3) > 0.42) d(x + (y % 8 ? 2 : 0), y); }),
    yard: make(192, 96, (d) => {
      for (let r = 0; r < 8; r++) for (let i = 0; i < 12; i++) { const x = i * 16 + (r % 2) * 8; const y = r * 12; if (hash2(i, r, 4) > 0.3) d(x + 2, y, 12); if (hash2(i, r, 5) > 0.35) d(x, y + 2, 1, 8); if (hash2(i, r, 6) > 0.86) for (let k = 0; k < 5; k++) d(x + 4 + (k % 3) * 3, y + 4 + (k >> 1) * 3); }
    }),
    face: make(96, 96, (d) => {
      for (let r = 0; r < 12; r++) for (let i = 0; i < 6; i++) {
        const x = i * 16 + (r % 2) * 8;
        const y = r * 8;
        d(x, y + 7, 16); d(x + 15, y, 1, 8);
        const v = hash2(i, r, 7);
        if (v > 0.5) for (let b = 0; b < 7; b++) for (let a = (b % 2); a < 15; a += 2) if (v > 0.8 || b > 4) d(x + a, y + b);
      }
    }),
    top: make(96, 96, (d) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { for (let k = 0; k < 24; k += 3) { d(i * 24 + k, r * 24); d(i * 24 + (r % 2) * 12, r * 24 + k); } if (hash2(i, r, 8) > 0.6) { d(i * 24 + 9, r * 24 + 13, 3); d(i * 24 + 12, r * 24 + 12); } } }),
    water: make(128, 64, (d) => { for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (Math.abs(((y + Math.round(Math.sin(x / 10.2) * 3)) % 8) - 4) > 2.4 || hash2(x >> 3, y >> 2, 9) > 0.8) d(x, y); }),
  };
}

function makeLook(id: (typeof LOOKS)[number], kit: Kit): Look {
  const P = PAINT[id];
  const R = kit.r;
  const k = 1 / R;
  const robot = id === 'robot';
  const paper = id === 'papir';
  const wallH = (c: string) => (c === 'O' ? 32 : c === 'G' ? 23 : 18);
  const cache = new Map<string, Sprite>();
  const once = (key: string, make: () => Sprite) => { let v = cache.get(key); if (!v) cache.set(key, (v = make())); return v; };
  /** A canvas painted in map pixels at the resolution of this look. */
  const board = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const cv = mkCanvas(Math.ceil(w * R), Math.ceil(h * R));
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = P.smooth;
    g.scale(R, R);
    return [cv, g];
  };
  /** Fills a box with a surface that continues from tile to tile (u, v is the place in the world). */
  const fill = (g: CanvasRenderingContext2D, tex: HTMLCanvasElement, x: number, y: number, w: number, h: number, u: number, v: number) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    const [tw, th] = [tex.width / R, tex.height / R];
    const mod = (a: number, b: number) => ((a % b) + b) % b;
    for (let yy = y - mod(v, th); yy < y + h; yy += th) for (let xx = x - mod(u, tw); xx < x + w; xx += tw) g.drawImage(tex, xx, yy, tw, th);
    g.restore();
  };
  const px = 1 / R;

  function wall(s: TacState, t: number, wood: boolean, winter: boolean): Item {
    void wood; void winter;
    const c = s.tiles[t];
    const h = wallH(c);
    const M = 7;
    const tx = t % s.w;
    const ty = Math.floor(t / s.w);
    const at = (dx: number, dy: number) => (tx + dx < 0 || tx + dx >= s.w || ty + dy < 0 || ty + dy >= s.h ? t : (ty + dy) * s.w + tx + dx);
    const joined = (dx: number, dy: number) => at(dx, dy) === t || (isUp(s, at(dx, dy)) && wallH(s.tiles[at(dx, dy)]) >= h - 5);
    const [n, so, w, e] = [joined(0, -1), joined(0, 1), joined(-1, 0), joined(1, 0)];
    const ds = near4(s, t).filter((u) => !isUp(s, u)).map((u) => s.depth[u]);
    const hi = Math.max(0, ...ds);
    const lo = Math.min(...ds, 99);
    const outer = (dx: number, dy: number) => { const u = at(dx, dy); return u !== t && !isUp(s, u) && (c === 'O' || lo === hi || s.depth[u] < hi); };
    const X = tx * T;
    const Y = ty * T;
    const wear = 1 - s.hp[t] / Math.max(1, s.hpMax[t]);
    const tower = c === 'O';
    const o = tower ? 3 : 0;
    const [cv, g] = board(T + 2 * M, T + h + 2 * M);
    const [x0, x1] = [M - (w && !tower ? 0 : o), M + T + (e && !tower ? 0 : o)];
    const [y0, y1] = [M - o, M + T + (so ? 0 : o)];
    // Top: slabs with a lit edge.
    fill(g, kit.tex.top, x0, y0, x1 - x0, y1 - y0, X + x0, Y + y0);
    if (!robot) { g.fillStyle = P.face + '0.1)'; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    if (!so) {
      // Face, darker towards the ground.
      const fh = h - o + (tower ? 3 : 0);
      fill(g, kit.tex.face, x0, y1, x1 - x0, fh, X + x0 + (ty * 37) % 48, 0);
      if (!robot) {
        const q = g.createLinearGradient(0, y1, 0, y1 + fh);
        q.addColorStop(0, P.face + '0.02)');
        q.addColorStop(0.75, P.face + (paper ? '0.34)' : '0.3)'));
        q.addColorStop(1, P.face + (paper ? '0.62)' : '0.55)'));
        g.fillStyle = q;
        g.fillRect(x0, y1, x1 - x0, fh);
        // The lip of the wall-walk and its shadow.
        g.fillStyle = P.lit;
        g.fillRect(x0, y1 - 1, x1 - x0, 1);
        g.fillStyle = P.face + '0.4)';
        g.fillRect(x0, y1, x1 - x0, 1);
      } else {
        g.fillStyle = INK;
        g.fillRect(x0, y1 - px, x1 - x0, px * 2);
        for (let x = x0; x < x1; x += 1) g.fillRect(x, y1 + fh - 2 - (x % 2 ? 0 : 1), px, 2);
      }
      if (!e) { g.fillStyle = robot ? INK : P.face + '0.35)'; g.fillRect(x1 - (robot ? px : 2), y1, robot ? px : 2, fh); }
      if (!w && !robot) { g.fillStyle = P.lit; g.globalAlpha = 0.6; g.fillRect(x0, y1, px, fh); g.globalAlpha = 1; }
      // Arrow slits, lit windows of the paper towers.
      if (tower || (c === '#' && hash2(tx, ty, 9) > 0.62)) {
        const sx = M + T / 2;
        g.fillStyle = paper && tower ? '#ffe07a' : P.hole;
        g.fillRect(sx - 1, y1 + 6, 2, 7);
        if (tower) { g.fillRect(sx - 2.5, y1 + 8.5, 5, 2); }
      }
      crack(g, x0, y1, x1 - x0, fh, t, wear);
      // Outline at the foot.
      g.fillStyle = P.line;
      if (!paper) g.fillRect(x0, y1 + fh - px, x1 - x0, px);
    }
    crack(g, x0, y0 + 3, x1 - x0, y1 - y0 - 6, t + 500, wear * 0.8);
    g.fillStyle = P.line;
    g.globalAlpha = paper ? 0.35 : 1;
    if (!w) g.fillRect(x0 - (paper ? 0 : px), y0, px, y1 - y0 + (so ? 0 : h));
    if (!e) g.fillRect(x1 - (paper ? px : 0), y0, px, y1 - y0 + (so ? 0 : h));
    if (!n) g.fillRect(x0, y0 - (paper ? 0 : px), x1 - x0, px);
    g.globalAlpha = 1;
    if (tower) {
      // Hatch to the stairs inside.
      g.fillStyle = P.hole;
      g.fillRect(M + 7, M + 8, 10, 8);
      g.fillStyle = P.wood[1];
      if (robot) g.fillStyle = PAPER;
      for (let i = 0; i < 4; i++) g.fillRect(M + 8 + i * 2.2, M + 9, 1.4, 6);
    }
    const hit = (q: number) => wear > 0.25 && hash2(q, t, 33) < wear * 0.85;
    // Battlements: a lit top and a face; the southern row is a picture of its own, drawn over the men behind it.
    const merlon = (gg: CanvasRenderingContext2D, x: number, y: number, ww: number, dep: number, up: number) => {
      gg.fillStyle = P.line;
      if (!paper) gg.fillRect(x - px, y - up - px, ww + 2 * px, dep + up + 2 * px);
      else { gg.fillStyle = P.face + '0.35)'; gg.fillRect(x + 1, y - up + 1, ww + 1, dep + up + 1); }
      fill(gg, kit.tex.face, x, y + dep - up, ww, up, X + x + 5, 3);
      if (!robot) { gg.fillStyle = P.face + '0.12)'; gg.fillRect(x, y + dep - up, ww, up); }
      gg.fillStyle = robot ? PAPER : id === 'sen' ? '#ffe6cc' : '#eef3f8';
      gg.fillRect(x, y - up, ww, dep);
      gg.fillStyle = robot ? INK : P.lit;
      gg.fillRect(x, robot ? y - up + dep - px : y - up, ww, px);
      if (!robot && !paper) { gg.fillStyle = '#b79acb'; gg.fillRect(x + ww - px, y - up, px, dep + up); }
    };
    const L = x1 - x0;
    const cnt = tower ? 3 : 2;
    const mw = tower ? 7 : 7.5;
    const place = (i: number, from: number, len: number) => from + (len / cnt) * (i + 0.5) - mw / 2;
    if (outer(0, -1)) for (let i = 0; i < cnt; i++) if (!hit(i)) merlon(g, place(i, x0, L), y0 + 1, mw, 3, 5);
    for (const [dx, xx, base] of [[-1, x0, 3], [1, x1 - 3.5, 6]] as const) if (outer(dx, 0)) for (let i = 0; i < cnt; i++) if (!hit(i + base)) merlon(g, xx, place(i, y0, y1 - y0) + 1, 3.5, mw - 2, 4);
    let front: Sprite | undefined;
    if (outer(0, 1)) {
      const [fc, fg] = board(T + 2 * M, 16);
      for (let i = 0; i < cnt; i++) if (!hit(i + 9)) merlon(fg, place(i, x0, L), 10, mw, 3, 5);
      front = { cv: fc, ax: M * R, ay: (h + 13 - (y1 - M - T)) * R, k };
    }
    if (isGate(s, t)) gate(g, s, t, M, h, so, n);
    return { cv, ax: M * R, ay: (h + M) * R, k, x: X, y: Y, z: Y, tile: t, front };
  }
  function crack(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, wear: number): void {
    if (wear < 0.12 || h < 6) return;
    g.fillStyle = P.hole;
    for (let c = 0; c < Math.ceil(wear * 5); c++) {
      let [a, b] = [x + 3 + hash2(c, t, 1) * (w - 6), y + hash2(c, t, 2) * h * 0.4];
      for (let i = 0; i < 7 + wear * 14; i++) { if (b < y + h - 1 && a > x && a < x + w - 1) g.fillRect(Math.round(a * R) / R, Math.round(b * R) / R, wear > 0.6 && i % 3 === 0 ? 2 : 1, 1); a += (hash2(i, t, c) - 0.5) * 3; b += hash2(i, c, t) * 1.8; }
    }
    if (wear > 0.55) for (let c = 0; c < 3; c++) { const [a, b] = [x + 3 + hash2(c, t, 7) * (w - 10), y + 1 + hash2(c, t, 8) * (h - 7)]; g.beginPath(); g.moveTo(a, b + 1); g.lineTo(a + 3, b); g.lineTo(a + 6, b + 2); g.lineTo(a + 5, b + 5); g.lineTo(a + 1, b + 4); g.fill(); }
  }
  function boards(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    for (let i = 0; i < w; i += 3) {
      g.fillStyle = robot ? PAPER : P.wood[(i / 3) % 2 ? 1 : 0];
      if (id === 'sen') g.fillStyle = (i / 3) % 2 ? '#a96f5c' : '#bd8168';
      g.fillRect(x + i, y, Math.min(3, w - i), h);
      g.fillStyle = robot ? INK : P.wood[2];
      g.fillRect(x + i, y, px, h);
    }
    g.fillStyle = robot ? INK : P.wood[2];
    for (const q of [0.22, 0.68]) g.fillRect(x, y + h * q, w, robot ? 1 : 1.5);
  }
  function gate(g: CanvasRenderingContext2D, s: TacState, t: number, M: number, h: number, south: boolean, north: boolean): void {
    if (south && north) return boards(g, M, M + 6, T, 12);
    const gone = gateGone(s, t);
    const ajar = !gone && gateOpen(s, t);
    if (south) { g.fillStyle = P.hole; g.fillRect(M + 3, M + 6, T - 6, 11); if (!gone && !ajar) boards(g, M + 4, M + 7, T - 8, 9); return; }
    const y = M + T + 2;
    const hh = h - 2;
    const arch = (x: number, w: number, top: number) => { g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x, y + top + w / 2); g.arc(x + w / 2, y + top + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + hh); g.closePath(); };
    g.fillStyle = robot ? PAPER : id === 'sen' ? '#fbe3cd' : '#f4f7fa';
    arch(M + 1.5, 21, 0);
    g.fill();
    if (!paper) { g.strokeStyle = P.line; g.lineWidth = px; g.stroke(); }
    g.fillStyle = P.hole;
    arch(M + 4, 16, 2.5);
    g.fill();
    if (gone) { g.fillStyle = robot ? PAPER : P.wood[1]; for (let i = 0; i < 4; i++) g.fillRect(M + 5 + i * 4, y + hh - 3 - hash2(i, t) * 5, 1.5, 8); return; }
    g.save();
    arch(M + 4, 16, 2.5);
    g.clip();
    if (ajar) { boards(g, M + 4, y, 3, hh); boards(g, M + 17, y, 3, hh); } else {
      boards(g, M + 4, y, 16, hh);
      g.fillStyle = P.hole;
      g.fillRect(M + 11.5, y, 1, hh);
      g.fillStyle = P.ui.gold;
      g.fillRect(M + 9, y + 12, 1.5, 1.5);
      g.fillRect(M + 13.5, y + 12, 1.5, 1.5);
    }
    g.restore();
  }

  function link(s: TacState, l: Link): Item | null {
    if (l.kind === 'secret') return null;
    const [gx, gy, wx, wy] = [l.g % s.w, Math.floor(l.g / s.w), l.w % s.w, Math.floor(l.w / s.w)];
    const [dx, dy] = [gx - wx, gy - wy];
    const h = wallH(s.tiles[l.w]);
    const col = (i: number) => (robot ? [PAPER, INK, PAPER][i] : P.wood[i]);
    if (l.kind === 'stairs') {
      if (dy === 1 || dy === -1) {
        const len = dy === 1 ? h + 10 : 12;
        const [cv, g] = board(18, len + 2);
        g.fillStyle = P.line;
        g.fillRect(1, 0, 16, len + 1);
        for (let j = 0; j < len; j += 3) { g.fillStyle = col(0); g.fillRect(2, j + 0.5, 14, 1.5); g.fillStyle = robot ? PAPER : col(1); g.fillRect(2, j + 2, 14, robot ? 0.5 : 1); }
        return dy === 1 ? { cv, k, ax: 9 * R, ay: (h + 1) * R, x: gx * T + T / 2, y: gy * T, z: gy * T - 0.5, tile: l.w } : { cv, k, ax: 9 * R, ay: len * R, x: wx * T + T / 2, y: wy * T, z: wy * T - h + 1, tile: l.w };
      }
      const [cv, g] = board(26, h + 16);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const x = dx > 0 ? 1 + i * 4 : 25 - (i + 1) * 4;
        const top = 1 + (i / n) * h;
        g.fillStyle = P.line;
        g.fillRect(x - px, top - px, 4 + 2 * px, h - top + 13);
        if (robot) { g.fillStyle = PAPER; g.fillRect(x, top, 4 - px, h - top + 11); g.fillStyle = INK; g.fillRect(x, top + 9, 4, px); for (let q = top + 10; q < h + 11; q += 1) g.fillRect(x + (q % 2), q, 2, px); continue; }
        fill(g, kit.tex.face, x, top + 9, 4, h - top + 2, x + gx * T, 0);
        g.fillStyle = P.face + '0.3)';
        g.fillRect(x, top + 9, 4, h - top + 2);
        g.fillStyle = id === 'sen' ? '#ffe6cc' : '#eef3f8';
        g.fillRect(x, top, 4, 9);
      }
      return { cv, k, ax: (dx > 0 ? 1 : 25) * R, ay: (h + 6) * R, x: dx > 0 ? gx * T : wx * T, y: gy * T + T / 2, z: gy * T + 13, tile: l.w };
    }
    const x0 = gx * T + T / 2 - dx * 4;
    const y0 = gy * T + T / 2 - (dy < 0 ? -6 : 0);
    const x1 = wx * T + T / 2 + dx * 10;
    const y1 = wy * T + T / 2 + dy * 9 - h - 5;
    const [L, Q] = [Math.min(x0, x1) - 6, Math.min(y0, y1) - 6];
    const [cv, g] = board(Math.abs(x0 - x1) + 13, Math.abs(y0 - y1) + 12);
    const [ox, oy] = dx ? [0, 3] : [3.5, 0];
    const seg = (ax: number, ay: number, bx: number, by: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(ax - L, ay - Q); g.lineTo(bx - L, by - Q); g.stroke(); };
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (const [w, c0, c1] of [[2.6, P.line, P.line], [1.4, col(0), robot ? PAPER : P.wood[1]]] as const) {
      for (let i = 1; i < n; i++) { const [a, b] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]; seg(a - ox, b - oy, a + ox, b + oy, w, c1); }
      seg(x0 - ox, y0 - oy, x1 - ox, y1 - oy, w, c0);
      seg(x0 + ox, y0 + oy, x1 + ox, y1 + oy, w, c0);
    }
    return { cv, k, ax: 0, ay: 0, x: L, y: Q, z: dy > 0 ? gy * T + 1 : dy < 0 ? wy * T - 1 : gy * T + 1, tile: l.w };
  }

  function paintWorld(s: TacState, o: { season: number }): World {
    void o;
    const G = 2; // the ground is painted at twice the map size, whatever the sprites are
    const W = (s.w + 2 * PAD) * T;
    const H = (s.h + 2 * PAD) * T;
    const off = PAD * T;
    const ground = mkCanvas(W * G, H * G);
    const g = ground.getContext('2d')!;
    const seed = s.w * 7 + s.h * 13;
    const tile = (tx: number, ty: number) => s.tiles[clamp(ty, 0, s.h - 1) * s.w + clamp(tx, 0, s.w - 1)];
    const depth = (tx: number, ty: number) => s.depth[clamp(ty, 0, s.h - 1) * s.w + clamp(tx, 0, s.w - 1)] > 0;
    const kindAt = (x: number, y: number): string => {
      const [tx, ty] = [Math.floor(x / T), Math.floor(y / T)];
      const c = tile(tx, ty);
      if ('#OGL'.includes(c)) return 'yard';
      if (c === '+' || ('HF'.includes(c) && depth(tx, ty))) return 'yard';
      if (c === '=' || c === '^') return 'earth';
      if (c === ',') return 'rough';
      return '~%m'.includes(c) ? 'water' : 'grass';
    };
    // Which surface is where: tile borders pushed about by noise, so nothing on the ground is square.
    const kinds: string[] = ['earth', 'water', 'yard'];
    const masks = kinds.map(() => { const c = mkCanvas(W, H); return { c, d: new ImageData(W, H) }; });
    const amp = paper ? 9 : 12;
    for (let py = 0; py < H; py++) for (let qx = 0; qx < W; qx++) {
      const [x, y] = [qx - off, py - off];
      const a = (vnoise(x / 11, y / 11, seed) - 0.5) * amp + (vnoise(x / 4, y / 4, seed + 3) - 0.5) * amp * 0.35;
      const b = (vnoise(x / 11, y / 11, seed + 9) - 0.5) * amp + (vnoise(x / 4, y / 4, seed + 13) - 0.5) * amp * 0.35;
      const hard = kindAt(x, y);
      let c = kindAt(x + a, y + b);
      if (c === 'yard' && hard !== 'yard' && '#OGL'.includes(tile(Math.floor((x + a) / T), Math.floor((y + b) / T)))) c = hard;
      if (c === 'rough') c = fbm(x / 26, y / 26, seed + 40) > 0.54 ? 'earth' : 'grass';
      const i = kinds.indexOf(c);
      if (i >= 0) masks[i].d.data[(py * W + qx) * 4 + 3] = 255;
    }
    masks.forEach((m) => m.c.getContext('2d')!.putImageData(m.d, 0, 0));
    const tiled = (tex: HTMLCanvasElement): HTMLCanvasElement => { const c = mkCanvas(W * G, H * G); const q = c.getContext('2d')!; q.fillStyle = q.createPattern(tex, 'repeat')!; q.fillRect(0, 0, c.width, c.height); return c; };
    g.imageSmoothingEnabled = P.smooth;
    g.drawImage(tiled(kit.tex.grass), 0, 0);
    // Broad patches of light and shade keep the meadow from looking like wallpaper.
    if (!robot) {
      const [mw, mh] = [Math.ceil(W / 4), Math.ceil(H / 4)];
      const m = new ImageData(mw, mh);
      const tones = id === 'sen' ? [[60, 120, 190, 70], [40, 170, 170, 44], [0, 0, 0, 0], [255, 226, 130, 58], [255, 170, 200, 84]] : [[2, 12, 36, 120], [4, 20, 50, 60], [0, 0, 0, 0], [70, 120, 180, 34], [110, 160, 210, 52]];
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
        const v = fbm(x / 26, y / 26, seed + 70) * 1.7 - 0.35 + (hash2(x, y, 2) - 0.5) * (paper ? 0.02 : 0.12);
        const q = tones[clamp(Math.floor(v * 5), 0, 4)];
        m.data.set(q, (y * mw + x) * 4);
      }
      const c = mkCanvas(mw, mh);
      c.getContext('2d')!.putImageData(m, 0, 0);
      g.imageSmoothingEnabled = true;
      g.drawImage(c, 0, 0, W * G, H * G);
      g.imageSmoothingEnabled = P.smooth;
    }
    masks.forEach((m, i) => {
      const n = kinds[i] as 'earth' | 'water' | 'yard';
      const tint = (color: string) => W0.silhouette(m.c, color);
      const rim = tint(P.rim[n]);
      if (paper) { // every surface is a sheet of paper laid on the one below
        g.save(); g.globalAlpha = 0.5; g.filter = 'blur(6px)'; g.drawImage(tint('#020c22'), 5, 8, W * G, H * G); g.restore();
        g.drawImage(rim, 0, -1, W * G, H * G);
      } else for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(rim, a * 2, b * 2, W * G, H * G);
      const layer = tiled(kit.tex[n]);
      const q = layer.getContext('2d')!;
      q.globalCompositeOperation = 'destination-in';
      q.imageSmoothingEnabled = P.smooth;
      q.drawImage(m.c, 0, 0, W * G, H * G);
      if (n === 'yard' && id === 'sen') { q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(178,110,214,.16)'; q.fillRect(0, 0, W * G, H * G); }
      if (n === 'earth' && paper) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(30,78,138,.55)'; q.fillRect(0, 0, W * G, H * G); }
      g.drawImage(layer, 0, 0);
    });

    // Everything that casts a shadow goes into one mask, so shadows never add up.
    const sh = mkCanvas(W * G, H * G);
    const q = sh.getContext('2d')!;
    q.setTransform(G, 0, 0, G, off * G, off * G);
    q.imageSmoothingEnabled = P.smooth;
    const slope = 0.42;
    const tileShadow = (t: number, h: number) => {
      const [x, y] = [(t % s.w) * T, Math.floor(t / s.w) * T];
      const l = h * (robot ? 0.7 : 1.15);
      q.beginPath();
      q.moveTo(x, y); q.lineTo(x + T, y); q.lineTo(x + T + l, y + l * slope); q.lineTo(x + T + l, y + T + l * slope); q.lineTo(x + l, y + T + l * slope); q.lineTo(x, y + T);
      q.fill();
    };
    s.tiles.forEach((c, t) => { if (isUp(s, t)) tileShadow(t, wallH(c)); });
    const spriteShadow = (p: Sprite, x: number, y: number) => {
      if (robot) { q.beginPath(); q.ellipse(x + 5, y - 1, (p.cv.width * k) / 2.3, 5, 0, 0, 7); q.fill(); return; }
      q.save();
      q.transform(1, 0.18, -0.75, 0.34, x, y);
      q.scale(1, -1);
      q.transform(1, 0, 0, -1, 0, 0);
      q.drawImage(p.cv, -p.ax * k, -p.ay * k, p.cv.width * k, p.cv.height * k);
      q.restore();
    };
    const items: Item[] = [];
    const add = (name: string, x: number, y: number, z = y) => { const p = kit.s[name]; items.push({ ...p, x: Math.round(x), y: Math.round(y), z, tile: -1 }); spriteShadow(p, x, y); };
    // Trees: one crown per tile, some beyond the edge so the map does not end with a line.
    for (let ty = -PAD; ty < s.h + PAD; ty++) for (let tx = -PAD; tx < s.w + PAD; tx++) {
      const inside = tx >= 0 && ty >= 0 && tx < s.w && ty < s.h;
      const c = tile(tx, ty);
      const r = hash2(tx, ty, 41);
      const [jx, jy] = [hash2(tx, ty, 50) * 10 - 5, hash2(tx, ty, 60) * 8 - 4];
      const [x, y] = [tx * T + T / 2 + jx, ty * T + T * 0.72 + jy];
      const name = P.trees[Math.floor(hash2(tx, ty, 80) * P.trees.length)];
      if (inside) {
        if (c === 'T') { if (r < 0.2) { add('bush', x - 6, y); add('bush', x + 7, y + 6); } else add(name, x, y); }
        else if ((c === '.' || c === ',') && r > (paper ? 0.93 : 0.88)) scatter(hash2(tx, ty, 90) > 0.35 ? 'decor0' : 'decor1', x, y);
      } else if ('.T,'.includes(c) && vnoise(tx / 3.1, ty / 3.1, seed) > 0.36 && r > 0.38) add(name, x, y);
    }
    function scatter(name: string, x: number, y: number): void {
      const p = kit.s[name];
      g.save(); g.setTransform(G, 0, 0, G, off * G, off * G); g.imageSmoothingEnabled = P.smooth; if (paper) g.globalAlpha = 0.7; put(g, p, Math.round(x), Math.round(y)); g.restore();
    }
    // Houses: blocks of H tiles filled with barns three tiles wide, houses two wide, and carts in the gaps.
    const done = new Set<number>();
    s.tiles.forEach((c, t) => {
      if (c !== 'H' || done.has(t)) return;
      const free = (u: number) => s.tiles[u] === 'H' && !done.has(u);
      let w = 1;
      while (w < 4 && (t % s.w) + w < s.w && free(t + w)) w++;
      if (w === 4) w = 2;
      let h = 1;
      while (h < 2 && t + h * s.w < s.tiles.length && Array.from({ length: w }, (_, i) => free(t + h * s.w + i)).every(Boolean)) h++;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) done.add(t + j * s.w + i);
      const name = w === 3 ? 'barn' : w === 2 ? (hash2(t, 3) > 0.5 ? 'house0' : 'house1') : hash2(t, 4) > 0.5 ? 'cart' : 'barrel';
      const p = kit.s[name];
      const x = (t % s.w) * T + (w * T) / 2;
      const y = (Math.floor(t / s.w) + h) * T;
      items.push({ ...p, ax: p.cv.width / 2, x, y: y - 1, z: y - 1, tile: t });
      spriteShadow({ ...p, ax: p.cv.width / 2 }, x, y - 1);
    });
    // Lay the shadows down.
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = 'source-in';
    if (robot) {
      const dots = mkCanvas(4, 4);
      const d = dots.getContext('2d')!;
      d.fillStyle = INK;
      d.fillRect(0, 0, 1, 1); d.fillRect(2, 2, 1, 1);
      q.fillStyle = q.createPattern(dots, 'repeat')!;
    } else q.fillStyle = P.cast;
    q.fillRect(0, 0, W * G, H * G);
    g.save();
    g.globalAlpha = P.castAlpha;
    if (id === 'sen') g.globalCompositeOperation = 'multiply';
    if (paper) g.filter = 'blur(2px)';
    g.drawImage(sh, 0, 0);
    g.restore();
    const walls = new Map<number, Item>();
    s.tiles.forEach((_, t) => { if (isUp(s, t)) walls.set(t, wall(s, t, false, false)); });
    if (id === 'sen') { // low mist outside the walls, thicker towards the edge of the world
      const [mw, mh] = [Math.ceil(W / 6), Math.ceil(H / 6)];
      const m = new ImageData(mw, mh);
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
        const [wx, wy] = [x * 6 - off, y * 6 - off];
        const edge = clamp(Math.max(-wx, -wy, wx - s.w * T, wy - s.h * T) / (3 * T) + 0.55, 0.25, 1);
        const near = depth(Math.floor(wx / T), Math.floor(wy / T)) || isUp(s, clamp(Math.floor(wy / T), 0, s.h - 1) * s.w + clamp(Math.floor(wx / T), 0, s.w - 1));
        const v = clamp((fbm(x / 15, y / 7, seed + 5) - 0.44) * 3.4, 0, 1) * edge * (near ? 0 : 1);
        const w = vnoise(x / 30, y / 30, seed + 8);
        m.data.set([255, 190 + w * 50, 214 - w * 26, v * 215], (y * mw + x) * 4);
      }
      mist = mkCanvas(mw, mh);
      mist.getContext('2d')!.putImageData(m, 0, 0);
      mistSize = [W, H];
    }
    return { ground, items, walls, k: 1 / G };
  }

  let mist: HTMLCanvasElement | null = null;
  let mistSize = [0, 0];
  function man(g: CanvasRenderingContext2D, kind: TacKind, _c: string, mine: boolean, mid: number, f: number, x: number, y: number, flip: boolean): void {
    const gun = kind === 'gunners';
    const st = f === FR.dead ? 4 : f >= FR.cheer && f < FR.cheer + 2 ? 0 : f >= FR.carry ? 1 + (f & 1) : f >= FR.flee ? 1 + (f & 1) : f === FR.aim + 1 ? 3 : f === FR.aim ? (gun ? 0 : 3) : f === FR.hit + 1 ? 3 : f === FR.hit ? 0 : [0, 1, 0, 2][f & 3];
    const p = kit.s[`${kit.s[kind + '4o'] ? kind : 'crew'}${st}${mine ? 'o' : 'f'}`];
    const walking = f < 4 || (f >= FR.flee && f < FR.dead) || f >= FR.carry;
    let dy = 0;
    if (f >= FR.cheer && f < FR.cheer + 2) dy = f & 1 ? -3 : 0;
    else if (walking && (st === 1 || st === 2)) dy = -1;
    g.save();
    g.translate(x, y + dy);
    if (paper && walking && st) g.rotate((st === 1 ? 0.05 : -0.05) + (hash2(mid, 3) - 0.5) * 0.04);
    if (flip) g.scale(-1, 1);
    if (st === 4) put(g, { ...p, ax: p.cv.width / 2 }, 0, 2);
    else put(g, p, 0, 1);
    g.restore();
  }

  function engine(kind: string, a: number, mine: boolean): Sprite {
    const side = mine ? 'o' : 'f';
    const p = kit.s[(kind === 'catapult' && a > 0.25 ? 'catapult1' : `${kind}0`) + side];
    const push = kind === 'cannon' ? a * 4 : kind === 'ram' ? -a * 6 : kind === 'ballista' ? a * 1.5 : 0;
    return { ...p, ax: (kind === 'tower' ? p.cv.width * 0.5 : p.cv.width / 2) + push * R };
  }

  const flag = (mine: boolean, f: number): Sprite => once(`flag${mine}${f}`, () => {
    const [cv, g] = board(34, 54);
    const [c0, c1, c2] = mine ? P.flag : P.flagFoe;
    const pole = robot ? INK : P.wood[1];
    g.fillStyle = P.line;
    g.fillRect(2, 2, 3, 51);
    g.fillStyle = pole;
    g.fillRect(3 - px, 2, 1 + px, 50);
    g.fillStyle = P.ui.gold;
    g.fillRect(1.5, 0, 4, 3);
    for (let i = 0; i < 25 * R; i++) {
      const x = i / R;
      const u = x * 0.36 - f * 1.571;
      const y = 5 + Math.round(Math.sin(u) * (0.4 + x * 0.09) * R) / R;
      const cut = x > 19 ? (x - 19) * 0.9 : 0;
      const col = Math.cos(u) > 0.45 ? c1 : Math.cos(u) < -0.45 ? c2 : c0;
      const bar = (b: number, h: number) => { g.fillStyle = P.line; g.fillRect(5 + x, b - px, px, h + 2 * px); g.fillStyle = robot ? c0 : col; g.fillRect(5 + x, b, px, h); };
      if (cut) { bar(y, 8 - cut); bar(y + 8 + cut, 8 - cut); } else bar(y, 16);
      // Its sign: a tower with three teeth.
      const sx = x - 6;
      if (sx >= 0 && sx < 8) { g.fillStyle = robot || !paper ? P.ui.cream : mine ? '#2f69ad' : '#fff'; const tooth = Math.floor(sx * R / (1.6 * R)) % 2 === 0; g.fillRect(5 + x, y + (tooth ? 3 : 5), px, sx > 3 && sx < 5 ? (tooth ? 6 : 4) : tooth ? 10 : 8); }
    }
    return { cv, ax: 4 * R, ay: 53 * R, k };
  });

  const stakes = (): Sprite => once('stakes', () => {
    const [cv, g] = board(34, 28);
    for (const [w, c] of [[3.4, P.line], [2, robot ? PAPER : P.wood[0]]] as const) for (let i = 0; i < 6; i++) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(4 + i * 5, 24); g.lineTo(5 + i * 5 + (i % 2 ? 2 : -2), 6); g.stroke(); }
    g.fillStyle = P.line;
    g.fillRect(2, 16, 30, 1.5);
    return { cv, ax: 17 * R, ay: 22 * R, k };
  });
  const pits = (seen: boolean): Sprite => once(`pits${seen}`, () => {
    const [cv, g] = board(24, 24);
    for (const [x, y] of [[6, 6], [17, 8], [8, 17], [18, 19]]) { g.fillStyle = seen ? P.hole : P.rim.earth; g.globalAlpha = seen ? 1 : 0.7; g.beginPath(); g.ellipse(x, y, 4.5, 3, 0, 0, 7); g.fill(); g.globalAlpha = 1; if (!seen && robot) { g.strokeStyle = INK; g.lineWidth = px; g.stroke(); } if (seen) { g.fillStyle = robot ? PAPER : P.wood[0]; g.fillRect(x - 1.5, y - 3, 1, 4); g.fillRect(x + 1, y - 2, 1, 3); } }
    return { cv, ax: 12 * R, ay: 12 * R, k };
  });

  let outside: HTMLCanvasElement | undefined;
  if (robot) { // sparse dots: the same ink, a bit further away
    outside = mkCanvas(8, 8);
    const d = outside.getContext('2d')!;
    d.fillStyle = INK;
    d.fillRect(0, 0, 2, 2);
    d.fillRect(4, 4, 2, 2);
  }

  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sky: HTMLCanvasElement | null = null;
  const air: Look['air'] = robot ? undefined : (g, w, h, clock, u, cam, z) => {
    if (!sky || sky.width !== Math.ceil(w / 8) || sky.height !== Math.ceil(h / 8)) {
      sky = mkCanvas(Math.ceil(w / 8), Math.ceil(h / 8));
      const q = sky.getContext('2d')!;
      if (id === 'sen') { // light falling in from the upper left
        q.translate(-sky.width * 0.05, -sky.height * 0.15);
        for (let i = 0; i < 6; i++) {
          const x = i * sky.width * 0.13;
          const l = q.createLinearGradient(x, 0, x + sky.width * 0.28, sky.height * 0.85);
          l.addColorStop(0, `rgba(255,226,170,${0.62 - i * 0.06})`);
          l.addColorStop(1, 'rgba(255,200,200,0)');
          q.fillStyle = l;
          q.beginPath(); q.moveTo(x - 4, 0); q.lineTo(x + sky.width * (0.03 + hash2(i, 5) * 0.05), 0); q.lineTo(x + sky.width * 0.42, sky.height * 1.1); q.lineTo(x + sky.width * 0.24, sky.height * 1.1); q.fill();
        }
      } else { // the edges of the night are darker
        const l = q.createRadialGradient(sky.width / 2, sky.height / 2, Math.min(sky.width, sky.height) * 0.35, sky.width / 2, sky.height / 2, Math.hypot(sky.width, sky.height) * 0.56);
        l.addColorStop(0, 'rgba(2,10,28,0)');
        l.addColorStop(1, 'rgba(2,10,28,.55)');
        q.fillStyle = l;
        q.fillRect(0, 0, sky.width, sky.height);
      }
    }
    g.imageSmoothingEnabled = true;
    g.save();
    if (mist) {
      const d = calm ? 0 : Math.sin(clock * 0.05) * 30;
      g.globalAlpha = 0.75;
      g.drawImage(mist, (-PAD * T + d - cam.x) * z, (-PAD * T - cam.y) * z, mistSize[0] * z, mistSize[1] * z);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'screen';
    }
    g.drawImage(sky, 0, 0, w, h);
    g.restore();
    if (calm) return;
    // Petals or scraps of paper, drifting with the map so they belong to the place.
    const n = 26;
    const mod = (a: number, b: number) => ((a % b) + b) % b;
    for (let i = 0; i < n; i++) {
      const v = 0.5 + hash2(i, 1);
      const x = mod(hash2(i, 2) * w * 1.3 + clock * 14 * v * u + Math.sin(clock * v + i) * 14 * u - cam.x * z, w + 40) - 20;
      const y = mod(hash2(i, 3) * h * 1.3 + clock * (paper ? 7 : 11) * v * u - cam.y * z, h + 40) - 20;
      const turn = Math.abs(Math.sin(clock * 1.7 * v + i));
      g.fillStyle = paper ? 'rgba(246,249,252,.7)' : ['#ffb8cf', '#fff0f4', '#ff96b8'][i % 3];
      const q = Math.round((paper ? 2 : 3) * u);
      if (paper) { g.save(); g.translate(x, y); g.rotate(clock * v * 0.6 + i); g.fillRect(-q, -q * turn, q * 2, Math.max(1, q * 2 * turn)); g.restore(); } else { g.fillRect(Math.round(x), Math.round(y), q + Math.round(q * turn), q); if (turn > 0.5) g.fillRect(Math.round(x) + q, Math.round(y) - q, q, q); }
    }
  };

  return {
    id, ui: P.ui, smooth: P.smooth, r: R, wallH, heights: [32, 23, 18], paintWorld, wall, link, man, engine, flag, stakes, pits, outside, air,
    sparse: true,
    metro: robot ? '#ff2d78' : undefined,
    rubble: () => kit.s.rubble,
  };
}
