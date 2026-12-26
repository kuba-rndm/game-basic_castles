// Soldiers of the tactics mode: every kind has its own outline, the side its colour, the age its hats and weapons.
import type { Look, Side } from '../../config/battles';
import type { TacKind } from '../../sim/tactics/types';
import { C, clamp, hash2, hex, mkCanvas, Pix, ramp, type RGB } from './pix';

export const CW = 38;
export const CH = 36;
const FX = 17;
const FY = 31;
/** Frames: walk 0 to 3, blow 4 5, aim 6 7, run in fear 8 9, lying 10, cheer 11 12, carry 13 14. */
export const FR = { walk: 0, hit: 4, aim: 6, flee: 8, dead: 10, cheer: 11, carry: 13 };
const NFR = 15;

type Weapon = 'spear' | 'pike' | 'sword' | 'great' | 'fork' | 'axe' | 'flail' | 'bow' | 'xbow' | 'gun' | 'club' | 'sabre';
interface Dress {
  b: RGB[];
  hat: RGB[];
  /** 0 kettle hat, 1 hood, 2 bare, 3 full helm, 4 straw hat, 5 wide hat with a feather, 6 crest, 7 turban, 8 pointed helm */
  hatT: number;
  hair: RGB;
  beard: boolean;
  leg: RGB;
  w: Weapon | null;
  shield: 0 | 1 | 2;
  sh: RGB[];
  big: boolean;
  steel: boolean;
  tab: boolean;
}

const HAIR = ['#5a3a34', '#8a5a3a', '#c98f4a', '#3a2a34'].map(hex);
const LEG = ['#4a3040', '#5c4048', '#3f3450', '#6b4a44'].map(hex);
const tint = (r: RGB[], k: number, m: RGB): RGB[] => r.map((c) => c.map((v, i) => clamp(v * (1 - k) + m[i] * k, 0, 255)));

function dress(kind: TacKind, look: Look, own: boolean, v: number): Dress {
  const team = own ? C.blue : C.red;
  const shade = [team, tint(team, 0.16, hex('#ffffff')), tint(team, 0.2, hex('#30203c'))][v % 3];
  const ancient = look === 'roman' || look === 'gaul' || look === 'greek' || look === 'trojan';
  const helm = { roman: 6, greek: 6, trojan: 6, gaul: 8, saxon: 8, byzantine: 8, ottoman: 7, pikeshot: 5, hussite: 0, medieval: 0 }[look];
  const d: Dress = {
    b: shade, hat: C.steel, hatT: helm, hair: HAIR[v % 4], beard: v % 3 === 2, leg: LEG[v % 4], w: 'sword', shield: 1, sh: team, big: false, steel: false, tab: true,
  };
  if (look === 'ottoman') d.hat = C.canvas;
  if (look === 'pikeshot') d.hat = C.wood;
  switch (kind) {
    case 'militia':
      return { ...d, hatT: [4, 1, 2][v % 3], hat: v % 3 === 0 ? C.thatch : C.wood, w: (['fork', 'club', 'axe'] as const)[v % 3], shield: 0, tab: false };
    case 'infantry':
      return { ...d, shield: ancient ? 2 : 1, w: look === 'hussite' ? 'flail' : look === 'ottoman' ? 'sabre' : look === 'roman' ? 'sword' : v % 3 === 1 && !ancient ? 'axe' : 'sword', ...(look === 'pikeshot' ? { shield: 0 as const, w: 'pike' as const } : {}) };
    case 'spearmen':
      return { ...d, w: 'pike', shield: 0 };
    case 'swords':
      return { ...d, hatT: look === 'medieval' || look === 'hussite' ? 3 : helm, w: 'great', shield: 0, big: true, steel: true };
    case 'archers':
      return { ...d, hatT: look === 'ottoman' ? 7 : ancient ? 2 : 1, hat: look === 'ottoman' ? C.canvas : team, w: 'bow', shield: 0 };
    case 'crossbows':
      return { ...d, hatT: ancient ? helm : 0, w: 'xbow', shield: 0, tab: false };
    case 'gunners':
      return { ...d, hatT: look === 'pikeshot' ? 5 : look === 'ottoman' ? 7 : 0, w: 'gun', shield: 0, tab: false };
    case 'ladders':
    case 'tower':
      return { ...d, w: v % 2 ? 'axe' : 'sword', shield: 0, tab: false };
    default:
      return { ...d, hatT: [2, 1, 4][v % 3], hat: v % 3 === 1 ? team : C.thatch, w: null, shield: 0, tab: false };
  }
}

function person(o: Dress, f: number, back: boolean): Pix {
  const p = new Pix(CW, CH);
  const b = o.steel ? C.steel.map((c, i) => (i === 2 ? o.b[2] : c)) : o.b;
  const x0 = FX - 2;
  const L = o.leg;
  const big = o.big ? 1 : 0;
  const anim = f < 4 ? 'walk' : f < 6 ? 'hit' : f < 8 ? 'aim' : f < 10 ? 'flee' : f === 10 ? 'dead' : f < 13 ? 'cheer' : 'carry';
  const k = f < 4 ? f : anim === 'hit' ? f - 4 : anim === 'aim' ? f - 6 : anim === 'flee' ? f - 8 : anim === 'cheer' ? f - 11 : anim === 'carry' ? f - 13 : 0;
  const head = (x: number, y: number) => {
    const h = o.hat;
    if (back) p.r(x + 1, y + 2, 3, 2, o.hair);
    else {
      p.r(x + 1, y + 2, 3, 2, C.skin);
      p.s(x + 3, y + 3, C.skinD);
      p.s(x + 1, y + 2, o.hair);
      p.s(x + 3, y + 2, o.hair);
      if (o.beard) p.r(x + 1, y + 3, 3, 1, o.hair);
    }
    switch (o.hatT) {
      case 0: p.r(x + 1, y, 3, 1, h[2]); p.r(x, y + 1, 5, 1, h[1]); p.s(x + 1, y, h[3]); break;
      case 1: p.r(x + 1, y, 3, 1, h[2]); p.r(x, y + 1, 5, 1, h[2]); p.s(x, y + 2, h[1]); p.s(x + 4, y + 2, h[1]); p.s(x + 4, y + 3, h[1]); break;
      case 2: p.r(x + 1, y + 1, 3, 1, o.hair); p.s(x, y + 2, o.hair); p.s(x + 4, y + 2, o.hair); break;
      case 3:
        p.r(x + 1, y, 3, 4, h[2]); p.r(x, y + 1, 5, 2, h[2]); p.s(x + 1, y + 1, h[4]); p.r(x + 1, y + 2, 3, 1, back ? h[1] : C.ink); p.s(x + 3, y, h[1]);
        p.r(x + 2, y - 3, 1, 3, o.b[3]); p.s(x + 3, y - 3, o.b[4]); p.s(x + 1, y - 2, o.b[2]); break;
      case 4: p.r(x, y + 1, 5, 1, h[2]); p.r(x + 1, y, 3, 1, h[3]); p.s(x - 1, y + 1, h[1]); p.s(x + 5, y + 1, h[1]); break;
      case 5: p.r(x - 1, y + 1, 7, 1, h[1]); p.r(x + 1, y - 1, 3, 2, h[2]); p.s(x + 4, y - 1, C.cream); p.s(x + 5, y - 2, C.cream); break;
      case 6: p.r(x + 1, y, 3, 2, C.gold[3]); p.s(x, y + 1, C.gold[2]); p.s(x + 4, y + 1, C.gold[2]); p.s(x, y + 2, C.gold[2]); p.s(x + 4, y + 2, C.gold[2]); p.r(x, y - 2, 5, 2, o.b[3]); p.s(x, y, o.b[2]); break;
      case 7: p.r(x, y, 5, 2, h[3]); p.r(x + 1, y - 1, 3, 1, h[4]); p.s(x + 4, y + 1, h[1]); p.s(x + 2, y - 2, o.b[2]); break;
      case 8: p.r(x, y + 1, 5, 1, C.steel[1]); p.r(x + 1, y, 3, 1, C.steel[2]); p.s(x + 2, y - 1, C.steel[3]); p.s(x + 2, y - 2, C.steel[4]); if (!back) p.s(x + 2, y + 2, C.steel[1]); break;
    }
  };
  if (anim === 'dead') {
    const y = FY - 3;
    p.r(x0 - 3, y, 3, 3, C.skin);
    p.r(x0 - 4, y, 1, 3, o.hat[2]);
    p.r(x0, y, 5, 3, b[2]);
    p.r(x0, y, 5, 1, b[3]);
    p.r(x0 + 5, y, 4, 1, L);
    p.r(x0 + 5, y + 2, 3, 1, L);
    return p.outline();
  }
  let bob = 0;
  const step = anim === 'walk' || anim === 'carry' ? (anim === 'carry' ? (k ? 1 : 3) : k) : anim === 'flee' ? (k ? 1 : 3) : 0;
  const y1 = FY - 2;
  if (step === 1) { p.r(x0, y1, 1, 3, L); p.s(x0 + 1, y1, L); p.r(x0 + 3, y1, 1, 2, L); p.s(x0 + 4, y1 + 1, L); bob = 1; }
  else if (step === 3) { p.r(x0 + 4, y1, 1, 3, L); p.s(x0 + 3, y1, L); p.r(x0 + 1, y1, 1, 2, L); p.s(x0, y1 + 1, L); bob = 1; }
  else { p.r(x0 + 1, y1, 1, 3, L); p.r(x0 + 3, y1, 1, 3, L); }
  if (anim === 'cheer') bob = -k;
  const lean = anim === 'hit' ? k : 0;
  const ty = FY - 6 + bob - big;
  p.r(x0 + lean, ty, 5, 4 + big, b[2]);
  p.r(x0 + lean, ty, 1, 4 + big, b[3]);
  p.r(x0 + 4 + lean, ty, 1, 4 + big, b[1]);
  p.r(x0 + 1 + lean, ty, 2, 1, b[3]);
  p.r(x0 + lean, ty + 3 + big, 5, 1, o.b[0]);
  if (big) { p.r(x0 - 1 + lean, ty, 1, 2, C.steel[2]); p.r(x0 + 5 + lean, ty, 1, 2, C.steel[1]); }
  if (o.tab && !back) { p.s(x0 + 2 + lean, ty, C.cream); p.r(x0 + 1 + lean, ty + 1, 3, 1, C.cream); p.s(x0 + 2 + lean, ty + 2, C.cream); }
  head(x0 + lean, ty - 4);
  const x = x0 + lean;
  const up = anim === 'cheer' || anim === 'flee' || anim === 'carry';
  if (up) {
    const q = k ? 1 : 0;
    p.r(x - 1, ty - 2 + q, 1, 3, b[2]); p.r(x + 5, ty - 1 - q, 1, 3, b[1]); p.s(x - 1, ty - 3 + q, C.skin); p.s(x + 5, ty - 2 - q, C.skin);
  } else {
    p.r(x - 1, ty, 1, 3, b[3]); p.r(x + 5, ty, 1, 3, b[1]); p.s(x - 1, ty + 3, C.skin); p.s(x + 5, ty + 3, C.skin);
  }
  p.outline();
  if (anim === 'flee' || anim === 'carry') return p;
  // Things in hands go over the outline, thin and light, so the kinds can be told apart from afar.
  const wx = x + 6;
  const hit = anim === 'hit' && k === 1;
  const wood = C.wood;
  const y = ty + (anim === 'cheer' ? -3 - k * 2 : 0);
  switch (o.w) {
    case 'spear':
    case 'pike': {
      const len = o.w === 'pike' ? 19 : 14;
      if (anim === 'hit' || anim === 'aim') {
        const n = hit ? 15 : 10;
        const up2 = back ? -1 : 0;
        p.line(wx - 5, y + 3, wx + n - 2, y + up2 * 5, wood[4]);
        p.r(wx + n - 2, y + up2 * 5, 3, 1, C.steel[4]);
      } else {
        p.r(wx, y + 4 - len, 1, len, wood[4]);
        p.r(wx, y + 1 - len, 1, 3, C.steel[4]);
        p.s(wx + 1, y + 3 - len, C.steel[2]);
      }
      break;
    }
    case 'great':
      if (hit) { p.line(wx, y + 2, wx + 8, y + 3, C.steel[4]); p.line(wx, y + 3, wx + 7, y + 4, C.steel[2]); p.s(wx - 1, y + 2, C.gold[3]); }
      else { p.r(wx, y - 9, 1, 10, C.steel[4]); p.r(wx + 1, y - 8, 1, 9, C.steel[2]); p.r(wx - 1, y + 1, 4, 1, C.gold[3]); p.s(wx, y + 2, wood[2]); }
      break;
    case 'sword':
      if (hit) { p.line(wx, y + 2, wx + 6, y + 1, C.steel[4]); p.s(wx, y + 1, C.gold[3]); }
      else { p.r(wx, y - 5, 1, 6, C.steel[4]); p.r(wx - 1, y + 1, 3, 1, C.gold[3]); }
      break;
    case 'sabre':
      if (hit) { p.line(wx, y + 2, wx + 4, y + 2, C.steel[4]); p.line(wx + 4, y + 1, wx + 6, y - 1, C.steel[4]); }
      else { p.line(wx, y + 1, wx + 1, y - 3, C.steel[4]); p.line(wx + 1, y - 3, wx + 3, y - 5, C.steel[4]); p.s(wx, y + 2, C.gold[3]); }
      break;
    case 'axe':
      if (hit) { p.line(wx, y + 2, wx + 5, y + 2, wood[3]); p.r(wx + 4, y + 1, 2, 3, C.steel[3]); }
      else { p.r(wx, y - 5, 1, 8, wood[3]); p.r(wx + 1, y - 5, 2, 3, C.steel[3]); p.s(wx + 2, y - 2, C.steel[2]); }
      break;
    case 'club':
      if (hit) { p.line(wx, y + 2, wx + 4, y + 2, wood[2]); p.r(wx + 4, y + 1, 3, 2, wood[3]); }
      else { p.r(wx, y - 2, 1, 5, wood[2]); p.r(wx, y - 5, 2, 3, wood[4]); }
      break;
    case 'flail':
      p.r(wx, y - 6, 1, 9, wood[4]);
      if (hit) { p.s(wx + 1, y - 6, C.steel[2]); p.r(wx + 2, y - 6, 4, 2, wood[2]); p.s(wx + 6, y - 6, C.steel[3]); }
      else { p.s(wx + 1, y - 7, C.steel[2]); p.r(wx + 2, y - 6, 1, 5, wood[2]); }
      break;
    case 'fork':
      if (hit) { p.line(wx - 2, y + 3, wx + 5, y + 1, wood[4]); p.r(wx + 5, y, 3, 1, C.steel[3]); p.r(wx + 5, y + 2, 3, 1, C.steel[3]); }
      else { p.r(wx, y - 5, 1, 10, wood[4]); p.r(wx - 1, y - 6, 3, 1, C.steel[2]); p.r(wx - 1, y - 9, 1, 3, C.steel[3]); p.r(wx + 1, y - 9, 1, 3, C.steel[3]); }
      break;
    case 'bow': {
      const by = anim === 'aim' ? y - 1 : y + 1;
      p.line(wx, by - 5, wx + 2, by - 3, wood[4]);
      p.r(wx + 2, by - 2, 1, 5, wood[5]);
      p.line(wx + 2, by + 3, wx, by + 5, wood[4]);
      if (anim === 'aim' && k === 0) { p.line(wx, by - 5, wx - 3, by, C.cream); p.line(wx - 3, by, wx, by + 5, C.cream); p.line(wx - 3, by, wx + 4, by, C.cream); }
      else p.r(wx, by - 4, 1, 9, C.cream);
      break;
    }
    case 'xbow':
      if (anim === 'aim') { p.line(wx - 3, y + 1, wx + 4, y + 1, wood[3]); p.r(wx + 3, y - 2, 1, 7, C.steel[2]); p.s(wx + 2, y - 3, C.steel[1]); p.s(wx + 2, y + 5, C.steel[1]); }
      else { p.line(wx - 5, y + 4, wx, y + 2, wood[3]); p.r(wx - 1, y - 1, 1, 6, C.steel[2]); }
      break;
    case 'gun':
      if (anim === 'aim') { p.line(wx - 4, y + 1, wx + 7, y, wood[2]); p.line(wx, y, wx + 8, y - 1, C.steel[1]); }
      else { p.line(wx, y + 5, wx + 1, y - 8, wood[2]); p.line(wx + 1, y - 3, wx + 1, y - 9, C.steel[2]); }
      break;
  }
  if (o.shield && anim !== 'cheer') {
    const sx = x - 3;
    const sh = o.sh;
    if (o.shield === 2) {
      p.r(sx - 1, ty, 5, 5, sh[2]); p.r(sx, ty - 1, 3, 7, sh[2]); p.r(sx, ty, 3, 1, sh[3]); p.r(sx, ty + 5, 3, 1, sh[0]); p.r(sx + 1, ty + 2, 1, 1, C.gold[4]); p.s(sx - 1, ty + 4, sh[0]);
    } else {
      p.r(sx, ty, 4, 4, sh[1]); p.r(sx + 1, ty + 4, 2, 1, sh[1]); p.r(sx + 1, ty, 1, 4, C.cream); p.r(sx, ty + 1, 4, 1, C.cream);
    }
  }
  return p;
}

const HORSES = [ramp(['#3a2632', '#5a3a34', '#8a5a40', '#b98256']), ramp(['#4a3a40', '#8a7a76', '#c9bba8', '#efe4d0']), ramp(['#241a26', '#3d2e3a', '#5a4450', '#7d6470'])];

function rider(o: Dress, f: number, v: number): Pix {
  const p = new Pix(CW, CH);
  const H = HORSES[v % 3];
  const X = FX - 1;
  const Y = FY;
  const mv = f < 4 ? f : f === 8 || f === 9 ? (f - 8) * 2 + 1 : f === 5 ? 1 : 0;
  if (f === 10) {
    p.r(X - 8, Y - 4, 13, 5, H[2]); p.r(X - 8, Y - 4, 13, 1, H[3]); p.r(X + 5, Y - 3, 4, 3, H[2]); p.r(X - 12, Y - 1, 4, 1, H[1]);
    p.r(X - 4, Y - 7, 5, 3, o.b[2]); p.r(X - 1, Y - 8, 3, 3, C.steel[2]);
    return p.outline();
  }
  const y0 = mv === 1 || mv === 3 ? -1 : 0;
  p.r(X - 8, Y - 9 + y0, 13, 5, H[2]);
  p.r(X - 8, Y - 9 + y0, 13, 1, H[3]);
  p.r(X - 7, Y - 5 + y0, 11, 1, H[1]);
  p.line(X + 4, Y - 9 + y0, X + 7, Y - 13 + y0, H[2]);
  p.line(X + 5, Y - 8 + y0, X + 8, Y - 12 + y0, H[2]);
  p.line(X + 3, Y - 9 + y0, X + 6, Y - 13 + y0, H[1]);
  p.r(X + 7, Y - 14 + y0, 4, 3, H[2]);
  p.r(X + 7, Y - 14 + y0, 3, 1, H[3]);
  p.s(X + 9, Y - 13 + y0, C.ink);
  p.s(X + 7, Y - 15 + y0, H[1]);
  p.line(X - 9, Y - 9 + y0, X - 11, Y - 5 + y0, H[1]);
  if (mv === 1) { p.line(X + 3, Y - 4, X + 8, Y - 2, H[1]); p.line(X + 2, Y - 4, X + 5, Y, H[2]); p.line(X - 7, Y - 4, X - 11, Y - 1, H[1]); p.line(X - 6, Y - 4, X - 9, Y, H[2]); }
  else if (mv === 3) { p.line(X + 3, Y - 4, X + 1, Y, H[1]); p.line(X + 4, Y - 4, X + 5, Y - 1, H[2]); p.line(X - 7, Y - 4, X - 4, Y, H[1]); p.line(X - 6, Y - 4, X - 7, Y - 1, H[2]); }
  else { p.r(X + 3, Y - 4, 1, 5, H[1]); p.r(X + 1, Y - 4, 1, 4, H[2]); p.r(X - 7, Y - 4, 1, 5, H[1]); p.r(X - 5, Y - 4, 1, 4, H[2]); }
  // Caparison in the colour of the side, then the rider.
  p.r(X - 6, Y - 8 + y0, 10, 4, o.b[2]);
  p.r(X - 6, Y - 5 + y0, 10, 1, o.b[0]);
  p.r(X - 6, Y - 8 + y0, 10, 1, o.b[3]);
  p.s(X - 4, Y - 7 + y0, C.cream);
  p.s(X + 1, Y - 7 + y0, C.cream);
  const tx = X - 3;
  const ty = Y - 14 + y0;
  p.r(tx, ty, 5, 5, C.steel[2]);
  p.r(tx, ty, 1, 5, C.steel[3]);
  p.r(tx + 1, ty + 1, 3, 4, o.b[2]);
  p.r(tx + 1, ty - 4, 4, 4, C.steel[2]);
  p.r(tx + 1, ty - 4, 1, 3, C.steel[4]);
  p.r(tx + 3, ty - 2, 2, 1, C.ink);
  p.r(tx + 1, ty - 6, 2, 2, o.b[3]);
  p.s(tx, ty - 5, o.b[4]);
  p.outline();
  if (f === 8 || f === 9) return p;
  if (f === 4 || f === 5 || mv === 1 || mv === 3) { p.line(tx - 2, ty + 3, tx + (f === 5 ? 20 : 17), ty + 2, C.wood[4]); p.s(tx + (f === 5 ? 21 : 18), ty + 2, C.steel[4]); }
  else { p.line(tx + 5, ty + 5, tx + 6, ty - 10, C.wood[4]); p.r(tx + 6, ty - 12, 1, 2, C.steel[4]); p.r(tx + 7, ty - 9, 4, 2, o.b[3]); p.r(tx + 7, ty - 7, 2, 1, o.b[2]); }
  p.r(tx - 1, ty + 1, 3, 4, o.sh[1]);
  p.s(tx, ty + 2, C.cream);
  return p;
}

const VARIANTS = 6;
const rows = new Map<string, HTMLCanvasElement>();

/** One strip per kind, look and side: frames × (front, back, front mirrored, back mirrored), variants below each other. */
function strip(kind: TacKind, look: Look, own: boolean): HTMLCanvasElement {
  const key = `${kind}|${look}|${own}`;
  let c = rows.get(key);
  if (c) return c;
  c = mkCanvas(CW * NFR * 4, CH * VARIANTS);
  const g = c.getContext('2d')!;
  for (let v = 0; v < VARIANTS; v++) {
    const o = dress(kind, look, own, v);
    for (let f = 0; f < NFR; f++) for (let bk = 0; bk < 2; bk++) {
      const s = (kind === 'knights' ? rider(o, f, v) : person(o, f, bk === 1)).canvas();
      g.drawImage(s, (bk * NFR + f) * CW, v * CH);
      g.save();
      g.translate(((bk + 2) * NFR + f) * CW + 2 * FX + 1, v * CH);
      g.scale(-1, 1);
      g.drawImage(s, 0, 0);
      g.restore();
    }
  }
  rows.set(key, c);
  return c;
}

export function drawMan(g: CanvasRenderingContext2D, kind: TacKind, look: Look, own: boolean, id: number, f: number, x: number, y: number, flip: boolean, back: boolean): void {
  g.drawImage(strip(kind, look, own), ((flip ? 2 : 0) + (back ? 1 : 0)) * NFR * CW + f * CW, (Math.floor(hash2(id, 7) * VARIANTS)) * CH, CW, CH, x - FX, y - FY, CW, CH);
}

export const sideLook = (look: { atk: Look; def: Look }, side: Side): Look => look[side];
