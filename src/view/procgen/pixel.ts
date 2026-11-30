// Pixel toolkit for the procedural style: OKLCH ramps, ordered dithering, seeded randomness and a tiny pixel
// buffer that renders to a canvas at 2x (nearest neighbour). Rules follow design/explorace/tools/gen_pixel_live.py.

export type RGB = [number, number, number];
export type RGBA = [number, number, number, number];

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** True when the 4x4 ordered-dither threshold at (x, y) is below t (0..1). */
export function dith(x: number, y: number, t: number): boolean {
  return BAYER[((y % 4) + 4) % 4][((x % 4) + 4) % 4] / 16 < t;
}

export function oklch(L: number, C: number, h: number): RGB {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const enc = (v: number) => {
    const c = Math.max(0, Math.min(1, v));
    return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  };
  return [
    enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Hue-shifted ramp with even lightness steps (dark cool to light warm). */
export function ramp(L0: number, L1: number, C: number, h0: number, h1: number, n = 7): RGB[] {
  const out: RGB[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push(oklch(L0 + (L1 - L0) * t, C * (1 - 0.35 * Math.abs(2 * t - 1)), h0 + (h1 - h0) * t));
  }
  return out;
}

export function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Pick a shade from a ramp by value 0..1, dithering between neighbouring shades. */
export function pick(r: RGB[], v: number, x: number, y: number): RGB {
  const c = Math.max(0, Math.min(0.999, v));
  const p = c * (r.length - 1);
  const i = Math.floor(p);
  return dith(x, y, p - i) ? r[Math.min(i + 1, r.length - 1)] : r[i];
}

/** Small seeded RNG (mulberry32) from a string. */
export function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pixel buffer (art resolution). Alpha < 255 is used for baked shadows. */
export class Px {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  set(x: number, y: number, c: RGB | RGBA | null | undefined): void {
    if (!c) return;
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c.length === 4 ? c[3] : 255;
  }

  /** Only where nothing opaque is yet (shadows go under objects). */
  under(x: number, y: number, c: RGBA): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (this.data[(y * this.w + x) * 4 + 3] === 0) this.set(x, y, c);
  }

  opaque(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.data[(y * this.w + x) * 4 + 3] === 255;
  }

  get(x: number, y: number): RGBA | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = (y * this.w + x) * 4;
    return this.data[i + 3] ? [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]] : null;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: (x: number, y: number) => RGB | null, w = 1): void {
    const n = Math.max(1, Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.4));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      for (let d = 0; d < w; d++) this.set(x + d, y, c(x + d, y));
    }
  }

  /** Copy another buffer at an offset (opaque pixels only). */
  blit(src: Px, ox: number, oy: number): void {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c) this.set(x + ox, y + oy, c);
      }
  }

  /**
   * Bakes a long cast shadow: every opaque pixel above the base line is projected along the sun vector onto the
   * ground (height above base times `len`). Drawn under the object, translucent and dithered.
   */
  castShadow(baseY: number, len: number, dirX = 1, dirY = 0.42): void {
    if (len <= 0) return;
    const pts: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.opaque(x, y) && y <= baseY) pts.push([x, y]);
    for (const [x, y] of pts) {
      const hgt = baseY - y;
      const sx = Math.round(x + hgt * len * dirX);
      const sy = Math.round(baseY + hgt * len * dirY * 0.35);
      if (dith(sx, sy, 0.85)) this.under(sx, sy, [42, 40, 96, 92]);
    }
  }

  /** Renders at `scale` (nearest neighbour) into a new canvas. */
  toCanvas(scale = 2): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w * scale;
    c.height = this.h * scale;
    const ctx = c.getContext('2d')!;
    const img = new ImageData(this.data.slice(), this.w, this.h);
    if (scale === 1) {
      ctx.putImageData(img, 0, 0);
      return c;
    }
    const tmp = document.createElement('canvas');
    tmp.width = this.w;
    tmp.height = this.h;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, c.width, c.height);
    return c;
  }
}

/** Smooth value noise 0..1 (world-space, so neighbouring tiles agree). */
export function vnoise(seed: number, scale: number): (x: number, y: number) => number {
  const lat = (i: number, j: number) => {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const fx = x / scale;
    const fy = y / scale;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tx = fx - i;
    const ty = fy - j;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = lat(i, j) + (lat(i + 1, j) - lat(i, j)) * sx;
    const b = lat(i, j + 1) + (lat(i + 1, j + 1) - lat(i, j + 1)) * sx;
    return a + (b - a) * sy;
  };
}
