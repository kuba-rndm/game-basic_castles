// ===== ART: everything is painted into pixel buffers, then baked to canvases =====
const HX = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }, RAMP = l => l.map(HX);
const BAY = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dith = (x, y, t) => BAY[((y % 4) + 4) % 4][((x % 4) + 4) % 4] / 16 < t;
const pick = (r, v, x, y) => { const p = clamp(v, 0, 0.999) * (r.length - 1), i = Math.floor(p); return dith(x, y, p - i) ? r[Math.min(i + 1, r.length - 1)] : r[i]; };
const C = {
  grass: RAMP(['#4a5a3a', '#5f6e3c', '#748140', '#8a9248', '#a5a556', '#c0b768']),
  trod: RAMP(['#6d5a48', '#87705a', '#a1886a', '#b99e7a', '#cdb48c']),
  yard: RAMP(['#7d6864', '#957e72', '#ab9280', '#c0a78e', '#d4bd9f']),
  cobble: RAMP(['#6f6878', '#878090', '#9f97a2', '#b7aeb2', '#cfc6c2']),
  floor: RAMP(['#5f3f44', '#7d5148', '#99684e', '#b58259', '#cf9f6c']),
  top: RAMP(['#a99fae', '#c2b7bb', '#d8ccc4', '#ebdfcf', '#fbf1de']),
  face: RAMP(['#544c72', '#6a618a', '#8178a0', '#9a90b0', '#b6aabf']),
  wood: RAMP(['#3b2a3e', '#5c3c44', '#80524a', '#a7704f', '#cd9660', '#e8bd82']),
  thatch: RAMP(['#6f4f3c', '#94693c', '#b98b42', '#d6ab50', '#ecca74']),
  slate: RAMP(['#3a3554', '#504a70', '#6b648a', '#8b84a4', '#b0a8bf']),
  shingle: RAMP(['#4a3242', '#6b4648', '#8c5f4e', '#ac7c58', '#ca9c6c']),
  rock: RAMP(['#4b4562', '#645d78', '#7f778c', '#9d94a0', '#bdb3b4']),
  water: RAMP(['#2f5a78', '#3f7a94', '#58a0ac', '#86c4bc', '#d2ead6']),
  leaf: RAMP(['#2d4540', '#3f5e3e', '#5b7a3e', '#7f9643', '#abb052', '#d4cc6e']),
  gold: RAMP(['#7a4a3a', '#a8653a', '#cf8a3c', '#e8b04a', '#f6d374']),
  pine: RAMP(['#22363e', '#2e4c46', '#3f664a', '#5a8050', '#7f9c58']),
  ink: HX('#2a1c33'), blue: RAMP(['#24386e', '#2f55a0', '#4176cc', '#6ea4ea', '#b5d6fa']), red: RAMP(['#5a1f38', '#8a2a3c', '#bd3a3a', '#e2583f', '#f79060']),
  steel: RAMP(['#4a5270', '#7480a0', '#a3b0c8', '#d3deea', '#ffffff']), skin: HX('#f0c29a'), skinD: HX('#c98d6e'), cream: HX('#fff3d8'),
};
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  s(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  mul(x, y, c, k) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4, d = this.d; d[i] = d[i] * (1 - k) + d[i] * c[0] / 255 * k; d[i + 1] = d[i + 1] * (1 - k) + d[i + 1] * c[1] / 255 * k; d[i + 2] = d[i + 2] * (1 - k) + d[i + 2] * c[2] / 255 * k; }
  mix(x, y, c, k) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4, d = this.d; for (let q = 0; q < 3; q++) d[i + q] += (c[q] - d[i + q]) * k; }
  a(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.s(x + i, y + j, c); }
  outline(c = C.ink, bottom = true) { const o = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.a(x, y) && (this.a(x - 1, y) || this.a(x + 1, y) || this.a(x, y + 1) || (bottom && this.a(x, y - 1)))) o.push(x, y); for (let i = 0; i < o.length; i += 2) this.s(o[i], o[i + 1], c); return this; }
  put(p, ox, oy, flip) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4; if (p.d[i + 3]) this.s(ox + (flip ? p.w - 1 - x : x), oy + y, [p.d[i], p.d[i + 1], p.d[i + 2]], p.d[i + 3]); } }
  canvas() { const c = mkCanvas(this.w, this.h); c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const hash2 = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;

// ---------- people ----------
const CW = 18, CH = 24, FX = 9, FY = 21; // atlas cell and foot point
const FR = { walk: 0, push: 4, flee: 6, tumble: 8, sit: 10, cheer: 12, eat: 14, hands: 16 }, NFR = 18;
function person(o, f, back) {
  const p = new Pix(CW, CH), b = o.b, L = o.leg, x0 = FX - 2, big = o.big ? 1 : 0; let bob = 0, base = FY;
  const anim = f < 4 ? 'walk' : f < 6 ? 'push' : f < 8 ? 'flee' : f < 10 ? 'tumble' : f < 12 ? 'sit' : f < 14 ? 'cheer' : f < 16 ? 'eat' : 'hands', k = f < 4 ? f : f % 2;
  const head = (x, y) => { // 5 wide, 4 high, y = top row of hat
    const h = o.hat; if (back) p.r(x + 1, y + 2, 3, 2, o.hair); else { p.r(x + 1, y + 2, 3, 2, C.skin); p.s(x + 3, y + 3, C.skinD); p.s(x + 1, y + 2, o.hair); p.s(x + 3, y + 2, o.hair); if (o.beard) p.r(x + 1, y + 3, 3, 1, o.hair); }
    if (o.hatT === 0) { p.r(x + 1, y, 3, 1, h[2]); p.r(x, y + 1, 5, 1, h[1]); p.s(x + 1, y, h[3]); } // kettle hat
    else if (o.hatT === 1) { p.r(x + 1, y, 3, 1, h[2]); p.r(x, y + 1, 5, 1, h[2]); p.s(x, y + 2, h[1]); p.s(x + 4, y + 2, h[1]); p.s(x + 4, y + 3, h[1]); } // hood
    else if (o.hatT === 2) { p.r(x + 1, y + 1, 3, 1, o.hair); p.s(x, y + 2, o.hair); p.s(x + 4, y + 2, o.hair); } // bare
    else if (o.hatT === 3) { p.r(x + 1, y, 3, 4, h[2]); p.r(x, y + 1, 5, 2, h[2]); p.s(x + 1, y + 1, h[4]); p.r(x + 1, y + 2, 3, 1, back ? h[1] : C.ink); p.s(x + 3, y, h[1]); p.r(x + 2, y - 2, 1, 2, C.blue[3]); p.s(x + 3, y - 2, C.blue[4]); } // full helm
    else if (o.hatT === 4) { p.r(x, y + 1, 5, 1, h[2]); p.r(x + 1, y, 3, 1, h[3]); p.r(x - 1, y + 1, 1, 1, h[1]); p.s(x + 5, y + 1, h[1]); } // straw hat
    else if (o.hatT === 5) { p.r(x + 1, y, 3, 1, h[2]); p.r(x, y + 1, 5, 2, h[2]); p.r(x + 1, y + 2, 3, 1, C.skin); p.s(x, y + 3, h[1]); p.s(x + 4, y + 3, h[1]); } // scarf
    if (o.feather) { p.s(x + 4, y, C.cream); p.s(x + 5, y - 1, C.cream); }
  };
  if (anim === 'tumble') { // lying flat, legs in the air
    const y = base - 3; p.r(x0 - 3, y - (k ? 0 : 1), 3, 3, C.skin); p.r(x0 - 4, y - (k ? 0 : 1), 1, 3, o.hat[2]); p.r(x0, y, 5, 3, b[2]); p.r(x0, y, 5, 1, b[3]); p.r(x0 + 5, y - (k ? 2 : 1), 1, 3, L); p.r(x0 + 6, y + (k ? 0 : -3), 1, 3, L); p.s(x0 + 1, y - 2, C.skin); p.s(x0 + 2, y - 1, b[1]); return p.outline();
  }
  if (anim === 'sit') {
    const y = base - 8 + 1; head(x0, y - 1); p.r(x0, y + 3, 5, 4, b[2]); p.r(x0, y + 3, 1, 4, b[3]); p.r(x0 + 4, y + 3, 1, 4, b[1]); p.r(x0 - 1, y + 6, 3, 2, L); p.r(x0 + 3, y + 6, 3, 2, L); p.s(x0 - 1, y + 7, C.ink); p.s(x0 + 5, y + 7, C.ink);
    if (k) { p.s(x0 + 1, y + 5, C.skin); p.s(x0 + 3, y + 5, C.skin); } else { p.r(x0 - 1, y + 1, 1, 3, b[1]); p.r(x0 + 5, y + 1, 1, 3, b[1]); p.s(x0 - 1, y, C.skin); p.s(x0 + 5, y, C.skin); } return p.outline();
  }
  // legs
  if (anim === 'walk' || anim === 'flee' || anim === 'hands') { const a = anim !== 'walk' ? (k ? 1 : 3) : k; if (a === 0 || a === 2) { p.r(x0 + 1, base - 2, 1, 3, L); p.r(x0 + 3, base - 2, 1, 3, L); bob = 0; } else if (a === 1) { p.r(x0, base - 2, 1, 3, L); p.r(x0 + 1, base - 2, 1, 1, L); p.r(x0 + 3, base - 2, 1, 2, L); p.s(x0 + 4, base - 1, L); bob = 1; } else { p.r(x0 + 4, base - 2, 1, 3, L); p.r(x0 + 3, base - 2, 1, 1, L); p.r(x0 + 1, base - 2, 1, 2, L); p.s(x0, base - 1, L); bob = 1; } }
  else { p.r(x0 + 1, base - 2, 1, 3, L); p.r(x0 + 3, base - 2, 1, 3, L); if (anim === 'push') bob = k; if (anim === 'cheer') bob = -k; }
  const ty = base - 6 + bob - big; // torso top
  p.r(x0, ty, 5, 4 + big, b[2]); p.r(x0, ty, 1, 4 + big, b[3]); p.r(x0 + 4, ty, 1, 4 + big, b[1]); p.r(x0 + 1, ty, 2, 1, b[3]); p.r(x0, ty + 3 + big, 5, 1, o.belt || b[0]);
  if (big) { p.r(x0 - 1, ty, 1, 2, C.steel[2]); p.r(x0 + 5, ty, 1, 2, C.steel[1]); }
  if (o.bib && !back) { p.r(x0 + 1, ty, 3, 2, C.cream); p.s(x0 + 2, ty + 2, C.cream); }
  if (o.cross) { p.s(x0 + 2, ty, C.cream); p.r(x0 + 1, ty + 1, 3, 1, C.cream); p.s(x0 + 2, ty + 2, C.cream); }
  if (o.apron && !back) p.r(x0 + 1, ty + 1, 3, 4, o.apron);
  head(x0, ty - 4);
  const up = anim === 'cheer' || anim === 'flee' || anim === 'hands';
  if (up) { const q = k ? 1 : 0; p.r(x0 - 1, ty - 2 + q, 1, 3, b[2]); p.r(x0 + 5, ty - 1 - q, 1, 3, b[1]); p.s(x0 - 1, ty - 3 + q, C.skin); p.s(x0 + 5, ty - 2 - q, C.skin); }
  else if (anim === 'push') { p.r(x0 - 1, ty, 1, 2, b[3]); p.r(x0 + 5, ty, 1, 2, b[1]); p.s(x0 - 1, ty - 1 + (back ? 0 : 3), C.skin); p.s(x0 + 5, ty - 1 + (back ? 0 : 3), C.skin); }
  else if (anim === 'eat') { p.r(x0 - 1, ty, 1, 2, b[3]); p.r(x0 + 5, ty, 1, 2, b[1]); p.s(x0 + (k ? 3 : 5), ty - (k ? 1 : -2), C.skin); if (k) p.s(x0 + 2, ty - 1, C.gold[3]); }
  else { p.r(x0 - 1, ty, 1, 3, b[3]); p.r(x0 + 5, ty, 1, 3, b[1]); p.s(x0 - 1, ty + 3, C.skin); p.s(x0 + 5, ty + 3, C.skin); }
  p.outline(o.ol || C.ink);
  // things in hands, drawn over the outline so they stay thin and readable
  const wx = x0 + 6, w = o.w; if (w && anim !== 'hands' && anim !== 'flee' && anim !== 'eat') {
    const y = ty + (anim === 'cheer' ? -4 - k * 2 : 0) + (anim === 'push' ? -1 + k * 2 : 0);
    if (w === 'spear') { p.r(wx, y - 11, 1, 15, C.wood[4]); p.r(wx, y - 13, 1, 3, C.steel[4]); p.s(wx + 1, y - 11, C.steel[2]); }
    else if (w === 'fork') { p.r(wx, y - 4, 1, 8, C.wood[3]); p.r(wx - 1, y - 5, 3, 1, C.steel[2]); p.s(wx - 1, y - 7, C.steel[3]); p.s(wx - 1, y - 6, C.steel[3]); p.s(wx + 1, y - 7, C.steel[3]); p.s(wx + 1, y - 6, C.steel[3]); }
    else if (w === 'spoon') { p.r(wx, y - 3, 1, 6, C.wood[4]); p.r(wx - 1, y - 6, 3, 3, C.wood[5]); p.s(wx, y - 5, C.wood[2]); }
    else if (w === 'ladle') { p.r(wx, y - 4, 1, 7, C.steel[2]); p.r(wx, y - 6, 2, 2, C.steel[3]); p.s(wx + 2, y - 5, C.steel[1]); }
    else if (w === 'axe') { p.r(wx, y - 5, 1, 8, C.wood[3]); p.r(wx + 1, y - 5, 2, 3, C.steel[3]); p.s(wx + 2, y - 2, C.steel[2]); }
    else if (w === 'club') { p.r(wx, y - 2, 1, 5, C.wood[2]); p.r(wx, y - 5, 2, 3, C.wood[3]); p.s(wx, y - 5, C.wood[4]); }
    else if (w === 'sword') { p.r(wx, y - 6, 1, 7, C.steel[4]); p.r(wx - 1, y + 1, 3, 1, C.gold[3]); }
    else if (w === 'bow') { p.r(wx + 1, y - 2, 1, 5, C.wood[4]); p.s(wx, y - 3, C.wood[4]); p.s(wx, y + 3, C.wood[4]); p.s(wx - 1, y - 4, C.wood[3]); p.s(wx - 1, y + 4, C.wood[3]); }
    else if (w === 'broom') { p.r(wx, y - 5, 1, 9, C.wood[4]); p.r(wx - 1, y - 7, 3, 2, C.thatch[3]); }
  }
  if (o.shield && !up) { const sx = x0 - 3; p.r(sx, ty + 0, 4, 4, o.shield); p.r(sx + 1, ty + 4, 2, 1, o.shield); p.s(sx + 1, ty + 1, C.cream); p.s(sx + 2, ty + 1, C.cream); p.s(sx + 1, ty + 2, C.cream); p.s(sx + 2, ty + 2, C.cream); }
  if (o.lid && !up) { const sx = x0 - 3; p.r(sx, ty + 1, 4, 3, C.wood[3]); p.r(sx + 1, ty, 2, 5, C.wood[3]); p.s(sx + 1, ty + 2, C.steel[3]); }
  return p;
}
const reds = [['#5a1f38', '#8f2c3e', '#c43d3b', '#e8613f', '#f79060'], ['#4f1d30', '#7a2436', '#a63036', '#cb463c', '#ea7a52'], ['#5e2632', '#94383a', '#cf5538', '#f07c48', '#ffa766'], ['#561c40', '#872a4c', '#b83a52', '#da5a5c', '#f28e78']].map(RAMP);
const hairs = ['#5a3a34', '#8a5a3a', '#c98f4a', '#3a2a34'].map(HX);
const LOOKS = { att: [], own: {}, vill: [] };
const legs = ['#4a3040', '#5c4048', '#3f3450', '#6b4a44'].map(HX);
const WEAP = ['fork', 'spoon', 'club', 'axe', 'ladle', 'fork', 'club', 'spoon', null, 'sword', 'fork', 'axe'];
for (let i = 0; i < 12; i++) LOOKS.att.push({ b: reds[i % 4], hat: [C.steel, reds[(i + 1) % 4], C.steel, C.wood][i % 4], hatT: [0, 1, 2, 1, 0, 5, 1, 2, 0, 0, 5, 2][i], hair: hairs[(i * 7) % 4], beard: i % 5 === 2, leg: legs[i % 4], w: WEAP[i], bib: i % 4 === 1 || i === 8, lid: i === 6 || i === 3, shield: 0 });
const ownB = C.blue, blue2 = RAMP(['#2a3f70', '#3a63a8', '#4f86d2', '#82b4ee', '#c4def8']);
LOOKS.own = [null, { b: ownB, hat: C.steel, hatT: 0, hair: hairs[0], leg: HX('#3a3a5c'), w: 'spear', cross: 1 }, { b: blue2, hat: C.blue, hatT: 1, hair: hairs[1], leg: HX('#5c4a4c'), w: 'bow', feather: 1, belt: C.wood[3] }, { b: C.steel.map((c, i) => i === 2 ? C.blue[2] : i === 3 ? C.blue[3] : c), hat: C.steel, hatT: 3, hair: hairs[0], leg: C.steel[1], w: 'sword', shield: C.blue[1], big: 1 }];
[['#e8dcc0', 1, 'broom'], ['#8a9a5a', 4, 0], ['#c9a45a', 5, 0], ['#a88ac0', 5, 0], ['#d8c8a8', 2, 0], ['#7a9a8a', 4, 0], ['#d0a080', 5, 'spoon'], ['#b0a890', 2, 0]].forEach(([c, ht, w], i) => { const b = HX(c), m = k => b.map(v => clamp(v * k, 0, 255)); LOOKS.vill.push({ b: [m(0.45), m(0.7), m(0.92), m(1.08), m(1.2)], hat: ht === 4 ? C.thatch : [m(0.6), m(0.8), HX('#efe2c4'), HX('#fff6e0'), C.cream], hatT: ht, hair: hairs[i % 4], leg: legs[i % 4], w, apron: i % 3 === 0 ? C.cream : null }); });
LOOKS.host = { b: C.blue, hat: C.gold, hatT: 0, hair: hairs[1], beard: 1, leg: legs[0], w: null, bib: 1, belt: C.gold[3] };
let ATLAS, SHAD;
function buildAtlas() { // rows: 12 attackers, 3 own, 8 villagers; each row: frames front, frames back, then mirrored
  const all = [...LOOKS.att, LOOKS.own[1], LOOKS.own[2], LOOKS.own[3], ...LOOKS.vill, LOOKS.host]; const P = new Pix(CW * NFR * 4, CH * all.length);
  all.forEach((o, r) => { for (let bk = 0; bk < 2; bk++) for (let f = 0; f < NFR; f++) { const q = person(o, f, bk); P.put(q, (bk * NFR + f) * CW, r * CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = (y * CW + x) * 4; if (q.d[i + 3]) P.s(((bk + 2) * NFR + f) * CW + (CW - 1 - x), r * CH + y, [q.d[i], q.d[i + 1], q.d[i + 2]], q.d[i + 3]); } } });
  ATLAS = P.canvas();
  const s = new Pix(14, 6); for (let i = 0; i < 10; i++) { const y = 1 + Math.round(i * 0.32), t = i > 7 ? 1 : 2; for (let k = 0; k < t + 1; k++) s.s(1 + i, y + k - 1, HX('#2a1c40'), 88); } SHAD = s.canvas();
}
// animals: goose, goat, pig
const ANIMALS = [];
function buildAnimals() {
  const W = C.cream, O = HX('#e89a3c');
  const mk = f => { const p = new Pix(14, 12); f(p); return p.outline(); };
  for (let k = 0; k < 2; k++) {
    ANIMALS.push(...[mk(p => { p.r(4, 6, 6, 3, W); p.s(3, 6, W); p.r(9, 3, 1, 4, W); p.r(9, 2, 2, 2, W); p.s(11, 3, O); p.s(5 + k, 9, O); p.s(8 - k, 9, O); p.r(5, 7, 3, 1, HX('#d8ccc0')); }),
      mk(p => { const c = HX('#cdb99a'), d = HX('#a08a72'); p.r(3, 5, 7, 3, c); p.r(9, 3, 3, 3, c); p.s(10, 1, d); p.s(10, 2, d); p.s(12, 5, d); p.s(11, 6, d); p.r(4 + k, 8, 1, 3, d); p.r(9 - k, 8, 1, 3, d); p.r(3, 7, 7, 1, d); }),
      mk(p => { const c = HX('#e8a59a'), d = HX('#c47e7a'); p.r(3, 5, 8, 4, c); p.r(10, 5, 2, 3, c); p.s(12, 6, d); p.s(10, 4, d); p.r(4 + k, 9, 1, 2, d); p.r(9 - k, 9, 1, 2, d); p.s(2, 5, d); p.r(3, 8, 8, 1, d); })].map(p => p.canvas()));
  }
}

// ---------- static world ----------
function paintWorld(map, seed) {
  const { W, H, ox, oy } = map, p = new Pix(W, H), hgt = new Uint8Array(W * H), sol = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : map.solid[((y / CS) | 0) * map.cols + ((x / CS) | 0)], yard = (x, y) => map.yard[((y / CS) | 0) * map.cols + ((x / CS) | 0)];
  const g0 = map.gates[0], g1 = map.gates[1], P = map.orient === 'P', cx = ox + map.cw / 2;
  const roadD = (x, y) => { let d = 99; for (const g of [g0, g1]) { const t = clamp((oy - y) / Math.max(40, oy), 0, 1.4), bend = Math.sin(t * 2.4) * (g.cx < cx ? -1 : 1) * (P ? 12 : 46) * t + g.cx; d = Math.min(d, Math.abs(x - bend) - 9 - vnoise(x / 7, y / 7, seed) * 4 - (t < 0.25 ? (0.25 - t) * 60 : 0)); } return d; };
  const pondX = P ? -99 : ox - 92, pondY = oy + 150, inPond = (x, y) => { const d = Math.hypot((x - pondX) / 60, (y - pondY) / 34) + (vnoise(x / 11, y / 11, 9) - 0.5) * 0.35; return d; };
  const fieldR = P ? null : { x: ox + map.cw + 26, y: oy + 40, w: 118, h: 96 };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = sol(x, y), yd = yard(x, y); let c;
    if (yd && yd !== 255 || yd === 255) {
      let q = yd; if (yd === 255) { const g = map.gates[map.gate[((y / CS) | 0) * map.cols + ((x / CS) | 0)] - 1]; q = g.b; }
      const n = fbm(x / 22, y / 22, seed + q), g = hash2(x, y, 3);
      if (q === 6) { const row = (y / 5) | 0, seam = y % 5 === 0 || (x + row * 17) % 23 === 0; c = pick(C.floor, 0.5 + (hash2(row, ((x + row * 17) / 23) | 0, 1) - 0.5) * 0.3 - (seam ? 0.28 : 0), x, y); const R = map.rooms[6], mid = Math.abs(x - R.cx); if (mid < 14 && y < R.y + 30) { c = pick(C.blue, mid > 11 ? 0.75 : 0.28 + ((x + y) % 6 === 0 ? 0.1 : 0), x, y); if (mid > 11 && mid < 13) c = C.gold[3]; } }
      else if (q === 5 || q === 3) { const by = (y / 4) | 0, bx = ((x + (by & 1) * 3) / 6) | 0, e = y % 4 === 0 || (x + (by & 1) * 3) % 6 === 0; c = pick(q === 3 ? C.yard : C.cobble, (q === 3 ? 0.36 : 0.52) + (hash2(bx, by, 5) - 0.5) * 0.34 + (n - 0.5) * 0.5 - (e ? 0.16 : 0), x, y); }
      else { c = pick(C.yard, 0.56 + (n - 0.5) * 0.75 + (g > 0.965 ? -0.25 : g < 0.02 ? 0.25 : 0), x, y); const edge = Math.min(...[2, 5, 8, 11].map(k => Math.max(0, (sol(x + k, y) || sol(x - k, y) || sol(x, y - k) || sol(x, y + k)) ? k : 12))); if ((q === 4 || q === 1 || q === 2) && edge < 12 && n > 0.36 + edge * 0.028) c = pick(C.grass, 0.32 + n * 0.5 + (g - 0.5) * 0.2, x, y); }
      if (q === 2 && g > 0.982) c = C.thatch[4]; if (q === 1 && g > 0.99) c = C.thatch[3];
    } else {
      const n = fbm(x / 58, y / 58, seed + 20), m = fbm(x / 15, y / 15, seed + 30), g = hash2(x, y, 8); let v = 0.14 + n * 0.5 + m * 0.26 + (g - 0.5) * 0.06; c = pick(C.grass, v, x, y);
      if (g > 0.993) c = C.grass[5]; else if (g < 0.006) c = C.grass[0]; else if (g > 0.986 && n > 0.5) c = [HX('#f2e6b0'), HX('#e8c25a'), HX('#d8d0ea')][(x + y) % 3];
      const rd = roadD(x, y); if (y < oy + 14 && rd < 0) c = pick(C.trod, 0.55 + (m - 0.5) * 0.7 + (g > 0.97 ? -0.3 : 0), x, y); else if (y < oy + 14 && rd < 4 && dith(x, y, 0.6 - rd * 0.12)) c = pick(C.trod, 0.4 + (m - 0.5) * 0.5, x, y);
      if (fieldR && x >= fieldR.x && y >= fieldR.y && x < fieldR.x + fieldR.w && y < fieldR.y + fieldR.h) { const e = Math.min(x - fieldR.x, fieldR.x + fieldR.w - 1 - x, y - fieldR.y, fieldR.y + fieldR.h - 1 - y); if (e > 1) { const rw = (y + Math.round(vnoise(x / 20, y / 20, 4) * 3)) % 5, half = x > fieldR.x + 62; c = half ? pick(C.trod, 0.25 + (rw === 0 ? -0.2 : rw === 2 ? 0.2 : 0) + m * 0.2, x, y) : pick(C.thatch, 0.5 + (rw < 2 ? -0.22 : 0.12) + (g - 0.5) * 0.4, x, y); } else c = pick(C.trod, 0.6, x, y); }
      if (!P) { const d = inPond(x, y); if (d < 1) c = d > 0.93 ? C.water[4] : pick(C.water, 0.62 - d * 0.35 + (hash2((x / 6) | 0, y, 2) > 0.9 ? 0.35 : 0), x, y); else if (d < 1.1) c = pick(C.grass, 0.2, x, y); }
    }
    p.s(x, y, c);
  }
  // rocks under the castle: the flanks are cliffs
  const rk = rngOf(seed + 5), rocks = []; const hull = (x, y) => sol(x, y) && sol(x, y) !== 4;
  for (let k = 0; k < 900; k++) { const x = (ox - 40 + rk() * (map.cw + 80)) | 0, y = (oy + 26 + rk() * (H - oy - 22)) | 0; if (sol(x, y) !== 4) continue; let nearC = 0; for (const d of [8, 14, 22, 30]) if (hull(x + d, y) || hull(x - d, y) || hull(x, y - d)) { nearC = d; break; } if (!nearC || rk() < nearC / 46) continue; rocks.push([x, y, 4 + rk() * (P ? 5 : 8)]); }
  rocks.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of rocks) { const h = r * 0.8; for (let j = -h - 3; j <= h * 0.5; j++) for (let i = -r; i <= r; i++) { const e = (i * i) / (r * r) + (j < 0 ? (j * j) / ((h + 3) * (h + 3)) : (j * j) / (h * h * 0.3)); if (e > 1 - hash2((x + i) | 0, (y + j) | 0, 1) * 0.2 || hull(x + i, y + j) || (yard(clamp(x + i, 0, W - 1), clamp(y + j, 0, H - 1)))) continue; const l = 0.55 - i / r * 0.32 - j / h * 0.22 + (hash2(((x + i) / 3) | 0, ((y + j) / 2) | 0, 3) - 0.5) * 0.25; p.s(x + i, y + j, e > 0.82 && (j > 0 || i > r * 0.5) ? C.rock[0] : pick(C.rock, l, (x + i) | 0, (y + j) | 0)); if (x + i >= 0 && y + j >= 0 && x + i < W && y + j < H) hgt[((y + j) | 0) * W + ((x + i) | 0)] = 5; } if (hash2(x, y, 4) > 0.6) for (let i = -2; i < 3; i++) p.s(x + i, y - h - 1 + (i & 1), pick(C.grass, 0.7, x + i, y)); }
  // walls
  const isW = (x, y) => { const s = sol(x, y); return s && s !== 4 && s !== 2; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isW(x, y)) {
    let below = 0; for (let k = 1; k <= 10; k++) if (!isW(x, y + k)) { below = k; break; }
    hgt[y * W + x] = 13;
    if (below) { // visible face
      const fy = 10 - below, row = ((fy) / 3) | 0, joint = fy % 3 === 2 || (x + row * 4) % 8 === 0, out = !yard(x, Math.min(H - 1, y + below)) ; let v = 0.72 - fy * 0.035 + (hash2(((x + row * 4) / 8) | 0, row + ((y / 40) | 0), 6) - 0.5) * 0.2 - (joint ? 0.2 : 0); p.s(x, y, below === 1 ? C.face[0] : fy === 0 ? C.top[4] : pick(C.face, v, x, y));
      if (out && below === 1) p.s(x, y, C.ink);
    } else {
      const n = fbm(x / 9, y / 9, 77), j = (x + ((y / 5) | 0) * 3) % 7 === 0 || y % 5 === 0; let v = 0.6 + (n - 0.5) * 0.35 - (j ? 0.12 : 0); if (!isW(x - 1, y)) v = 1; else if (!isW(x + 1, y)) v = 0.05; else if (!isW(x, y - 1)) v = 0.95; p.s(x, y, pick(C.top, v, x, y));
    }
  }
  // merlons along the outside
  const outside = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return true; const s = sol(x, y); return (s === 4 || !s) && !yard(x, y); };
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (isW(x, y) && outside(x, y - 1)) { const m = (x - ox + 400) % 8; if (m < 5) for (let k = 0; k < 4; k++) { p.s(x, y - 1 - k, m === 0 ? C.top[4] : m === 4 ? C.face[2] : k === 3 ? C.top[4] : C.top[2]); } if (m < 5) p.s(x, y - 5, C.ink); else p.s(x, y - 1, C.ink); if (m === 5 || m === 7) for (let k = 1; k < 4; k++) p.mix(x, y - 1 - k, C.ink, 0.45); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isW(x, y) && y > oy + 6) { const L = outside(x - 1, y), Rr = outside(x + 1, y); if (L || Rr) { const m = (y - oy + 400) % 8, dir = L ? 1 : -1; if (m < 5) for (let k = 0; k < 3; k++) p.s(x + dir * k, y - 2, m === 4 ? C.face[1] : m === 0 ? C.top[4] : L ? C.top[4 - (k === 2 ? 2 : 0)] : C.top[k ? 3 : 1]); p.s(x - dir, y - 1, C.ink); } }
  // small stories on wall faces: slits, ivy, drapes
  for (let y = 11; y < H - 1; y++) for (let x = 3; x < W - 3; x++) if (isW(x, y) && !isW(x, y + 1) && sol(x, y) === 1) {
    const k = (x - ox + 800) % 34; if (k === 17 && isW(x - 8, y) && isW(x + 8, y) && !isW(x - 8, y + 1) && !isW(x + 8, y + 1)) p.r(x, y - 6, 1, 4, C.ink);
    const iv = fbm(x / 10, y / 3, seed + 60); if (iv > 0.63) { const len = (iv - 0.63) * 50 * (0.5 + hash2(x, 0, 2)); for (let q = 0; q < Math.min(9, len); q++) if (hash2(x, y - 9 + q, 9) > 0.25) p.s(x, y - 9 + q, pick(C.leaf, 0.3 + hash2(x, q, 3) * 0.5, x, y)); }
  }
  const R6 = map.rooms[6]; for (const dx of [-0.36, -0.2, 0.2, 0.36]) { const x = Math.round(R6.cx + dx * R6.w), y = R6.y - 10; for (let j = 0; j < 9; j++) for (let i = -3; i < 4; i++) if (!(j === 8 && i % 2 === 0) && isW(x + i, y + 1)) p.s(x + i, y + j, i === -3 ? C.blue[3] : i === 3 ? C.blue[0] : j > 2 && j < 5 && Math.abs(i) < 2 ? C.cream : C.blue[2]); }
  for (const b of Object.values(map.build)) for (let y = b.y - 2; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (b.k !== 'cellar' && b.k !== 'table') hgt[y * W + x] = b.k === 'well' || b.k === 'hay' ? 7 : 16;
  // long afternoon shadows, sun low in the west
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const h0 = hgt[y * W + x]; if (h0 > 6) continue; let sh = 0; for (let k = 1; k < 26; k++) { const xx = x - k, yy = Math.round(y - k * 0.42); if (xx < 0 || yy < 0) break; const h = hgt[yy * W + xx]; if (h > h0 && h * 1.5 > k) { sh = 1; break; } } if (sh) p.mul(x, y, HX('#6a5a92'), 0.62); else if (yard(x, y) || y > 0) { if (dith(x, y, 0.22)) p.mix(x, y, HX('#ffd9a0'), 0.09); } }
  // foot of walls: contact shade
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (!isW(x, y) && isW(x, y - 1)) { p.mul(x, y, HX('#4a3d6a'), 0.6); p.mul(x, y + 1, HX('#4a3d6a'), 0.35); }
  // cellar hatch
  { const b = map.build.cellar; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const e = Math.min(x, y, b.w - 1 - x, b.h - 1 - y); p.s(b.x + x, b.y + y, e === 0 ? C.rock[3] : e === 1 ? C.rock[1] : (y % 3 === 0 && x > 2 ? mixc(C.rock[1], C.ink, x / b.w) : mixc(C.rock[0], C.ink, 0.3 + x / b.w * 0.7))); } p.r(b.x - 5, b.y + 1, 5, b.h - 2, C.wood[3]); for (let y = 1; y < b.h - 1; y++) { p.s(b.x - 5, b.y + y, C.wood[4]); if (y % 3 === 0) p.r(b.x - 5, b.y + y, 5, 1, C.wood[1]); } }
  return { cv: p.canvas(), rocks };
}
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---------- tall things as sprites {cv, ax, ay} anchored at their foot line ----------
function gable(p, x, y, w, h, wall, roof, o = {}) { // y = bottom of the wall
  const wh = o.wh || 8, rt = y - wh - h;
  for (let j = 0; j < h; j++) { const inset = Math.max(0, Math.round((o.hip || 0) * (1 - j / h))); for (let i = -1 + inset; i < w + 1 - inset; i++) { const row = (j / 3) | 0; let v = 0.82 - j / h * 0.34 + (hash2(((i + row * 3) / 4) | 0, row, o.s || 1) - 0.5) * 0.24 - (j % 3 === 2 ? 0.17 : 0) + (i < 2 + inset ? 0.18 : 0) - (i > w - 3 - inset ? 0.2 : 0); if (j === 0) v = 1; p.s(x + i, rt + j, pick(roof, v, x + i, rt + j)); } }
  for (let j = 0; j < wh; j++) for (let i = 0; i < w; i++) { let v = 0.75 - (j < 2 ? 0.4 : 0) - i / w * 0.2; p.s(x + i, y - wh + j, o.plank ? pick(wall, 0.55 + (i % 4 === 0 ? -0.3 : 0) - (j < 2 ? 0.2 : 0) + hash2((i / 4) | 0, 1, 2) * 0.2, x + i, j) : pick(wall, v, x + i, j)); }
  if (o.timber) for (let i = 0; i < w; i += 8) p.r(x + i, y - wh, 1, wh, C.wood[1]);
  if (o.door != null) { p.r(x + o.door, y - 7, 5, 7, C.wood[1]); p.r(x + o.door, y - 7, 5, 1, C.wood[3]); p.s(x + o.door + 3, y - 3, C.gold[3]); }
  for (const wx of o.win || []) { p.r(x + wx, y - 6, 3, 3, HX('#ffd36b')); p.s(x + wx + 1, y - 6, HX('#ffefb0')); p.r(x + wx - 1, y - 6, 1, 3, C.wood[1]); }
}
function burntOf(cv) { const c = mkCanvas(cv.width, cv.height), g = c.getContext('2d'); g.drawImage(cv, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) if (q[i + 3]) { const x = (i / 4) % c.width, y = ((i / 4) / c.width) | 0, l = (q[i] + q[i + 1] + q[i + 2]) / 3, n = fbm(x / 5, y / 5, 31); if (n > 0.62 && y < c.height * 0.6) { q[i] = 34; q[i + 1] = 24; q[i + 2] = 38; if (hash2(x, y, 5) > 0.93) { q[i] = 240; q[i + 1] = 120; q[i + 2] = 50; } } else { q[i] = l * 0.42 + 14; q[i + 1] = l * 0.34 + 10; q[i + 2] = l * 0.38 + 18; } } g.putImageData(d, 0, 0); return c; }
function buildingSprite(b) {
  const w = b.w, h = b.h, P = 26, p = new Pix(w + 12, h + P), x = 6, y = h + P - 1;
  if (b.k === 'bakery') { gable(p, x, y, w, h - 2, RAMP(['#8a7a86', '#bfb0a4', '#e6d8c0', '#fbf0dc']), C.thatch, { wh: 9, door: w - 11, win: [6, 13], timber: 1, hip: 3 }); p.r(x + 5, y - h - 15, 6, 12, C.rock[3]); p.r(x + 5, y - h - 15, 1, 12, C.rock[4]); p.r(x + 10, y - h - 15, 1, 12, C.rock[1]); p.r(x + 4, y - h - 16, 8, 2, C.rock[2]); p.r(x + w - 18, y - 9, 5, 3, C.gold[3]); p.r(x + w - 17, y - 10, 3, 1, C.gold[4]); }
  if (b.k === 'granary') { gable(p, x, y, w, h + 1, C.wood, C.shingle, { wh: 10, plank: 1, door: (w >> 1) - 5, hip: 2 }); p.r(x + (w >> 1), y - 7, 5, 7, C.wood[1]); p.r(x + (w >> 1) - 5, y - 8, 10, 1, C.wood[4]); for (const q of [3, 7, w - 8]) { p.r(x + q, y - 4, 4, 5, C.thatch[3]); p.r(x + q + 1, y - 5, 2, 1, C.thatch[4]); p.r(x + q + 3, y - 3, 1, 4, C.thatch[1]); } p.r(x + (w >> 1) - 2, y - h - 14, 5, 5, C.wood[2]); p.r(x + (w >> 1) - 1, y - h - 13, 3, 3, C.ink); }
  if (b.k === 'smithy') { gable(p, x, y, w, h - 5, C.rock, C.slate, { wh: 11, hip: 0 }); p.r(x + 5, y - 9, 13, 9, C.ink); p.r(x + 7, y - 6, 7, 5, HX('#e2583f')); p.r(x + 8, y - 5, 5, 4, HX('#ffa348')); p.r(x + 9, y - 4, 3, 3, HX('#ffe28a')); p.r(x + w - 10, y - 3, 6, 2, C.steel[1]); p.r(x + w - 9, y - 1, 4, 2, C.steel[0]); p.r(x + w - 11, y - 3, 1, 1, C.steel[2]); p.r(x + w - 11, y - h - 12, 7, 11, C.rock[2]); p.r(x + w - 11, y - h - 12, 1, 11, C.rock[4]); p.r(x + w - 12, y - h - 13, 9, 2, C.rock[1]); }
  if (b.k === 'chapel') { const cr = RAMP(['#8a7a96', '#c2b4bc', '#ece0d0', '#fff6e4']); gable(p, x, y, w, h - 8, cr, C.slate, { wh: 13, hip: 0, s: 4 }); const m = x + (w >> 1); p.r(m - 5, y - 21, 10, 21, cr[2]); p.r(m - 5, y - 21, 1, 21, cr[3]); p.r(m + 4, y - 21, 1, 21, cr[1]); for (let j = 0; j < 14; j++) { const q = Math.round((14 - j) * 0.45); p.r(m - q, y - 21 - j, q * 2, 1, j ? C.slate[2] : C.slate[1]); p.r(m - q, y - 21 - j, 1, 1, C.slate[4]); p.s(m + q - 1, y - 21 - j, C.slate[0]); } p.r(m - 2, y - 8, 4, 8, C.wood[1]); p.r(m - 1, y - 9, 2, 1, C.wood[1]); p.r(m - 1, y - 17, 2, 4, HX('#ffd36b')); p.r(m, y - 40, 1, 5, C.gold[3]); p.r(m - 1, y - 39, 3, 1, C.gold[4]); p.r(x + 3, y - 9, 2, 5, HX('#ffd36b')); p.r(x + w - 5, y - 9, 2, 5, HX('#e8b04a')); }
  if (b.k === 'well') { p.r(x, y - 5, w, 6, C.rock[2]); p.r(x, y - 5, w, 1, C.rock[4]); for (let i = 0; i < w; i += 3) p.s(x + i, y - 2, C.rock[1]); p.r(x + 2, y - 4, w - 4, 2, C.ink); p.r(x, y - 14, 1, 10, C.wood[2]); p.r(x + w - 1, y - 14, 1, 10, C.wood[1]); for (let j = 0; j < 5; j++) p.r(x - 2 + j, y - 14 - j, w + 4 - j * 2, 1, pick(C.shingle, 0.4 + j * 0.13, j, j)); p.r(x + (w >> 1), y - 13, 1, 6, C.wood[4]); }
  if (b.k === 'hay') { for (let j = 0; j < h + 4; j++) { const q = Math.round(Math.sqrt(1 - (1 - j / (h + 4)) ** 2) * w / 2); for (let i = -q; i < q; i++) p.s(x + w / 2 + i, y - h - 3 + j, pick(C.thatch, 0.75 - i / w * 0.5 - j / h * 0.2 + (hash2(i, j, 3) - 0.5) * 0.3, i + 90, j)); } p.r(x + w - 3, y - h - 6, 1, 12, C.wood[4]); }
  if (b.k === 'table') { p.r(x - 1, y - h - 1, w + 2, h, C.cream); p.r(x - 1, y - h - 1, w + 2, 1, HX('#ffffff')); p.r(x - 1, y - 2, w + 2, 3, HX('#cfc2c0')); for (let i = 3; i < w - 3; i += 7) { const k = (i / 7 | 0) % 4; if (k === 0) { p.r(x + i, y - h + 1, 4, 3, C.gold[2]); p.r(x + i, y - h + 1, 3, 1, C.gold[4]); } else if (k === 1) { p.r(x + i, y - h + 1, 4, 2, C.steel[2]); p.r(x + i + 1, y - h, 2, 1, HX('#d07a4a')); p.s(x + i + 1, y - h + 1, HX('#a85238')); } else if (k === 2) { p.r(x + i + 1, y - h - 2, 1, 4, HX('#fff8e0')); p.s(x + i + 1, y - h - 3, HX('#ffb84a')); } else { p.r(x + i, y - h + 1, 3, 3, HX('#8fae58')); p.s(x + i + 1, y - h, HX('#c8d880')); } } p.r(x + 1, y + 0, 2, 2, C.wood[1]); p.r(x + w - 3, y, 2, 2, C.wood[1]); }
  if (b.k === 'bell') { p.r(x - 2, y - 24, 2, 25, C.wood[2]); p.r(x - 2, y - 24, 1, 25, C.wood[4]); p.r(x + w, y - 24, 2, 25, C.wood[1]); p.r(x - 3, y - 25, w + 6, 2, C.wood[3]); for (let j = 0; j < 7; j++) p.r(x - 4 + j, y - 26 - j, w + 8 - j * 2, 1, pick(C.slate, 0.35 + j * 0.1, j, 0)); p.r(x - 1, y - 2, w + 2, 3, C.rock[2]); p.r(x - 1, y - 2, w + 2, 1, C.rock[4]); }
  p.outline(); return { cv: p.canvas(), ax: 6, ay: y, p };
}
function bellSprite() { const p = new Pix(14, 14), m = 7; for (let j = 0; j < 9; j++) { const q = [2, 3, 3, 3, 4, 4, 4, 5, 6][j]; for (let i = -q; i < q; i++) p.s(m + i, 2 + j, pick(C.gold, 0.8 - (i + q) / (q * 2) * 0.7 + (j === 7 ? -0.2 : 0), i + 20, j)); } p.r(m - 1, 11, 2, 2, C.wood[1]); p.r(m - 1, 0, 2, 2, C.steel[1]); return p.outline().canvas(); }
function towerSprite() { // foot anchored at bottom centre, about 58 px tall
  const w = 30, h = 74, p = new Pix(w, h), m = 15, y = h - 3;
  for (let j = 0; j < 40; j++) for (let i = -10; i < 10; i++) { const row = (j / 4) | 0, joint = j % 4 === 3 || (i + 20 + row * 4) % 8 === 0, u = (i + 10) / 20; p.s(m + i, y - 1 - j, pick(u < 0.45 ? C.top : C.face, u < 0.45 ? 0.95 - u * 0.9 - (joint ? 0.16 : 0) + (hash2(((i + 20 + row * 4) / 8) | 0, row, 2) - 0.5) * 0.16 : 0.95 - (u - 0.45) * 1.2 - (joint ? 0.14 : 0), m + i, j)); }
  for (let i = -10; i < 10; i++) if (Math.abs(i) > 7) p.s(m + i, y - 1, [0, 0, 0], 0);
  p.r(m - 4, y - 14, 2, 5, C.ink); p.r(m + 3, y - 24, 2, 5, C.ink); p.r(m - 3, y - 32, 1, 4, C.ink);
  // wooden gallery where the archers stand
  for (let j = 0; j < 11; j++) for (let i = -13; i < 13; i++) { const u = (i + 13) / 26; p.s(m + i, y - 40 - j, j === 10 || j === 0 ? C.wood[u < 0.5 ? 5 : 3] : pick(C.wood, 0.8 - u * 0.5 - (i % 4 === 0 ? 0.25 : 0), m + i, j)); }
  for (const i of [-10, -4, 2, 8]) p.r(m + i, y - 47, 3, 4, C.ink);
  p.r(m - 11, y - 39, 2, 3, C.wood[2]); p.r(m + 9, y - 39, 2, 3, C.wood[0]);
  for (let j = 0; j < 18; j++) { const q = Math.round((18 - j) * 0.78); for (let i = -q; i < q; i++) p.s(m + i, y - 51 - j, pick(C.slate, 0.95 - (i + q) / (2 * q) * 0.95 - (j % 3 === 0 ? 0.14 : 0), m + i, j)); }
  p.outline(); return { cv: p.canvas(), ax: m, ay: y, h: 69 };
}
function stumpSprite() { const p = new Pix(30, 24), m = 15; for (let i = -10; i < 10; i++) { const t = 6 + hash2(i >> 1, 3, 3) * 9; for (let j = 0; j < t; j++) { const u = (i + 10) / 20; p.s(m + i, 21 - j, pick(u < 0.45 ? C.top : C.face, 0.8 - u * 0.6 - (j % 4 === 3 ? 0.18 : 0), i + 30, j)); } p.s(m + i, 21 - t | 0, C.top[4]); } return { cv: p.outline().canvas(), ax: m, ay: 21 }; }
function pillarSprite(outer) { const p = new Pix(16, 34), m = 8, y = 31, h = outer ? 19 : 14; for (let j = 0; j < h; j++) for (let i = -4; i < 4; i++) { const u = (i + 4) / 8; p.s(m + i, y - j, pick(u < 0.5 ? C.top : C.face, 0.9 - u * 0.7 - (j % 4 === 3 ? 0.16 : 0), i + 20, j)); } if (outer) for (let j = 0; j < 9; j++) { const q = Math.round((9 - j) * 0.62); for (let i = -q; i < q; i++) p.s(m + i, y - h - j, pick(C.slate, 0.9 - (i + q) / (2 * q) * 0.8, i + 20, j)); } else { p.r(m - 5, y - h, 10, 2, C.top[3]); p.r(m - 5, y - h - 2, 3, 2, C.top[4]); p.r(m - 1, y - h - 2, 2, 2, C.top[4]); p.r(m + 2, y - h - 2, 3, 2, C.top[2]); } p.r(m - 1, y - 9, 2, 3, HX('#ffd36b')); p.s(m - 1, y - 9, C.cream); return { cv: p.outline().canvas(), ax: m, ay: y }; }
function keepTower(h, roofc) { const w = 34, H = h + 40, p = new Pix(w, H), m = 17, y = H - 2; for (let j = 0; j < h; j++) for (let i = -11; i < 11; i++) { const row = (j / 4) | 0, u = (i + 11) / 22, jt = j % 4 === 3 || (i + 22 + row * 5) % 9 === 0; p.s(m + i, y - j, pick(u < 0.42 ? C.top : C.face, u < 0.42 ? 0.92 - u - (jt ? 0.15 : 0) : 0.9 - (u - 0.42) * 1.2 - (jt ? 0.12 : 0), m + i, j)); } p.r(m - 13, y - h, 26, 3, C.top[3]); p.r(m - 13, y - h + 2, 26, 1, C.face[1]); for (let i = -13; i < 13; i += 6) p.r(m + i, y - h - 3, 4, 3, i < 0 ? C.top[4] : C.top[1]); for (let j = 0; j < 26; j++) { const q = Math.round((26 - j) * 0.42); for (let i = -q; i < q; i++) p.s(m + i, y - h - 3 - j, pick(roofc, 0.95 - (i + q) / (2 * q) * 0.9 - (j % 3 === 0 ? 0.14 : 0), m + i, j)); } for (const [a, b] of [[-5, 14], [3, 24], [-3, 34]]) if (b < h - 4) { p.r(m + a, y - b, 2, 5, HX('#ffd36b')); p.r(m + a, y - b - 1, 2, 1, C.ink); } return { cv: p.outline().canvas(), ax: m, ay: y, top: h + 29 }; }
function treeSprite(kind, s) {
  const p = new Pix(34, 42), m = 17, y = 39, r = rngOf(s * 31 + 7);
  if (kind === 'pine') { p.r(m - 1, y - 6, 2, 7, C.wood[1]); for (let t = 0; t < 4; t++) { const by = y - 5 - t * 7, bw = 10 - t * 2; for (let j = 0; j < 11 - t; j++) { const q = Math.round(bw * (1 - j / (11 - t)) + (hash2(j, t, s) - 0.5) * 2); for (let i = -q; i <= q; i++) p.s(m + i, by - j, pick(C.pine, 0.72 - (i + q) / (2 * q + 1) * 0.6 + (j < 2 ? -0.25 : 0.05), i + 20, j)); } } }
  else { const ram = kind === 'gold' ? C.gold : C.leaf; p.r(m - 1, y - 10, 3, 11, C.wood[1]); p.r(m - 1, y - 10, 1, 11, C.wood[3]); const bl = []; for (let k = 0; k < 7; k++) bl.push([m + (r() - 0.5) * 15, y - 18 - r() * 11, 5 + r() * 3.5]); bl.sort((a, b) => b[1] - a[1]); for (const [bx, by, br] of bl) for (let j = -br; j <= br; j++) for (let i = -br; i <= br; i++) { const e = (i * i + j * j) / (br * br); if (e > 1 - hash2((bx + i) | 0, (by + j) | 0, s) * 0.3) continue; p.s(bx + i, by + j, pick(ram, 0.6 - i / br * 0.3 - j / br * 0.3 + (hash2(((bx + i) / 2) | 0, ((by + j) / 2) | 0, 5) - 0.5) * 0.35, (bx + i) | 0, (by + j) | 0)); } }
  p.outline(); return { cv: p.canvas(), ax: m, ay: y };
}
function cottageSprite(s) { const p = new Pix(38, 40); gable(p, 5, 37, 27, 14, RAMP(['#8a7a86', '#bfb0a4', '#e6d8c0', '#fbf0dc']), s ? C.thatch : C.shingle, { wh: 9, door: 16, win: [5], hip: 2, s: s + 3 }); p.r(9, 10, 4, 8, C.rock[2]); p.outline(); return { cv: p.canvas(), ax: 18, ay: 37 }; }
const EMB = [['..#..', '.###.', '..#..', '..#..', '..#..'], ['.##..', '...#.', '#####', '...#.', '.##..'], ['.###.', '#####', '#.#.#', '#####', '.#.#.']];
function flagSprite(k, col) { const fr = []; for (let f = 0; f < 4; f++) { const p = new Pix(20, 32); p.r(3, 2, 1, 29, C.wood[4]); p.r(2, 1, 3, 2, C.gold[4]); for (let x = 0; x < 14; x++) { const o = Math.round(Math.sin(x * 0.55 - f * 1.57) * (0.4 + x * 0.09)); const hh = x > 11 ? 0 : 10; for (let j = 0; j < 11; j++) { if (x > 10 && Math.abs(j - 5) < (x - 10) * 1.6) continue; const sh = Math.cos(x * 0.55 - f * 1.57); p.s(4 + x, 3 + j + o, col[sh > 0.4 ? 3 : sh < -0.4 ? 1 : 2]); } } const e = EMB[k]; if (e) e.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') { const x = i + 3, o = Math.round(Math.sin(x * 0.55 - f * 1.57) * (0.4 + x * 0.09)); p.s(4 + x, 6 + j + o, C.cream); } })); else { for (let i = 0; i < 5; i++) { p.s(7 + i, 6 + (i % 2), C.gold[4]); p.s(7 + i, 9, C.gold[4]); } } fr.push(p.outline().canvas()); } return fr; }
function rubbleSprites() { const out = []; for (let k = 0; k < 10; k++) { const r = rngOf(k + 40), w = 5 + (r() * 7 | 0), h = 4 + (r() * 5 | 0), p = new Pix(w + 2, h + 2); const wood = k > 7, ram = wood ? C.wood : k % 2 ? C.top : C.face; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue; p.s(1 + i, 1 + j, pick(ram, (j < h * 0.45 ? 0.95 : 0.4) - i / w * 0.3, i, j)); } out.push(p.outline().canvas()); } return out; }
