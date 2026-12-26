// Pixel painting tools and the palette of the tactics mode (taken over from the trial battle A).
export type RGB = readonly number[];

export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const ramp = (l: string[]): RGB[] => l.map(hex);
export const css = (c: RGB, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mixc = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export const C = {
  trod: ramp(['#6d5a48', '#87705a', '#a1886a', '#b99e7a', '#cdb48c']),
  yard: ramp(['#7d6864', '#957e72', '#ab9280', '#c0a78e', '#d4bd9f']),
  cobble: ramp(['#6f6878', '#878090', '#9f97a2', '#b7aeb2', '#cfc6c2']),
  top: ramp(['#a99fae', '#c2b7bb', '#d8ccc4', '#ebdfcf', '#fbf1de']),
  face: ramp(['#544c72', '#6a618a', '#8178a0', '#9a90b0', '#b6aabf']),
  wood: ramp(['#3b2a3e', '#5c3c44', '#80524a', '#a7704f', '#cd9660', '#e8bd82']),
  thatch: ramp(['#6f4f3c', '#94693c', '#b98b42', '#d6ab50', '#ecca74']),
  slate: ramp(['#3a3554', '#504a70', '#6b648a', '#8b84a4', '#b0a8bf']),
  shingle: ramp(['#4a3242', '#6b4648', '#8c5f4e', '#ac7c58', '#ca9c6c']),
  tile: ramp(['#6b2f3a', '#8f4040', '#b5583f', '#d0764a', '#e69a66']),
  rock: ramp(['#4b4562', '#645d78', '#7f778c', '#9d94a0', '#bdb3b4']),
  water: ramp(['#2f5a78', '#3f7a94', '#58a0ac', '#86c4bc', '#d2ead6']),
  leaf: ramp(['#2d4540', '#3f5e3e', '#5b7a3e', '#7f9643', '#abb052', '#d4cc6e']),
  gold: ramp(['#7a4a3a', '#a8653a', '#cf8a3c', '#e8b04a', '#f6d374']),
  pine: ramp(['#22363e', '#2e4c46', '#3f664a', '#5a8050', '#7f9c58']),
  snow: ramp(['#7f8fb0', '#a3b3cc', '#c6d3e2', '#e2eaf0', '#ffffff']),
  plaster: ramp(['#8a7a86', '#bfb0a4', '#e6d8c0', '#fbf0dc']),
  canvas: ramp(['#8f7f78', '#b8a894', '#dccdb0', '#f2e8cf', '#fff9e8']),
  marsh: ramp(['#3d4a3c', '#51603f', '#6b7646', '#8a8c50']),
  blue: ramp(['#24386e', '#2f55a0', '#4176cc', '#6ea4ea', '#b5d6fa']),
  red: ramp(['#5a1f38', '#8a2a3c', '#bd3a3a', '#e2583f', '#f79060']),
  steel: ramp(['#4a5270', '#7480a0', '#a3b0c8', '#d3deea', '#ffffff']),
  ink: hex('#2a1c33'),
  skin: hex('#f0c29a'),
  skinD: hex('#c98d6e'),
  cream: hex('#fff3d8'),
};
/** Grass by season: spring, summer, autumn, winter. */
export const GRASS: RGB[][] = [
  ramp(['#41583a', '#557040', '#6d8a42', '#88a24c', '#a6ba5c', '#c8d07a']),
  ramp(['#4a5a3a', '#5f6e3c', '#748140', '#8a9248', '#a5a556', '#c0b768']),
  ramp(['#56533a', '#6e653c', '#887a42', '#a28e4c', '#bca35a', '#d6bd72']),
  ramp(['#8496b4', '#a6b6cc', '#c2cfde', '#d8e2ea', '#eaf0f4', '#ffffff']),
];

const BAY = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
export const dith = (x: number, y: number, t: number): boolean => BAY[y & 3][x & 3] / 16 < t;
/** Shade from a ramp with ordered dithering between two steps. */
export const pick = (r: readonly RGB[], v: number, x: number, y: number): RGB => {
  const p = clamp(v, 0, 0.999) * (r.length - 1);
  const i = Math.floor(p);
  return dith(x | 0, y | 0, p - i) ? r[Math.min(i + 1, r.length - 1)] : r[i];
};

export const hash2 = (x: number, y: number, s = 0): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const vnoise = (x: number, y: number, s: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x: number, y: number, s: number): number => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;

export function mkCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export class Pix {
  readonly d: Uint8ClampedArray<ArrayBuffer>;
  constructor(readonly w: number, readonly h: number) {
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  s(x: number, y: number, c: RGB, a = 255): void {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0];
    this.d[i + 1] = c[1];
    this.d[i + 2] = c[2];
    this.d[i + 3] = a;
  }
  mix(x: number, y: number, c: RGB, k: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    for (let q = 0; q < 3; q++) this.d[i + q] += (c[q] - this.d[i + q]) * k;
  }
  mul(x: number, y: number, c: RGB, k: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    for (let q = 0; q < 3; q++) this.d[i + q] = this.d[i + q] * (1 - k + (c[q] / 255) * k);
  }
  a(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3];
  }
  r(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.s(x + i, y + j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.s(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  outline(c: RGB = C.ink): this {
    const o: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.a(x, y) && (this.a(x - 1, y) || this.a(x + 1, y) || this.a(x, y + 1) || this.a(x, y - 1))) o.push(x, y);
    for (let i = 0; i < o.length; i += 2) this.s(o[i], o[i + 1], c);
    return this;
  }
  canvas(): HTMLCanvasElement {
    const c = mkCanvas(this.w, this.h);
    c.getContext('2d')!.putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}
