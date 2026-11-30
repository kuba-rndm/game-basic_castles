// Holds the generated canvases and swaps every seasonal texture in place when the season changes:
// images keep their texture key, only the pixels change, so nothing in the scene has to be touched.

import type * as Phaser from 'phaser';
import { generateAll } from './sprites';

let canvases: Map<string, HTMLCanvasElement[]> | null = null;

export function procCanvases(): Map<string, HTMLCanvasElement[]> {
  canvases ??= generateAll();
  return canvases;
}

/** Canvas of one id for a season (for the HTML HUD icons). */
export function procCanvas(id: string, season = 0): HTMLCanvasElement | undefined {
  return procCanvases().get(id)?.[season];
}

const pixelCache = new Map<HTMLCanvasElement, ImageData>();
function pixels(c: HTMLCanvasElement): ImageData {
  let d = pixelCache.get(c);
  if (!d) {
    d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    pixelCache.set(c, d);
  }
  return d;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Reads all seasonal pixels in small chunks after start, so the first season blend does not stutter (~130 ms total). */
export function warmPixels(): void {
  const queue: HTMLCanvasElement[] = [];
  for (const list of procCanvases().values()) if (list[0] !== list[1]) queue.push(...list);
  const chunk = () => {
    for (let k = 0; k < 24 && queue.length; k++) pixels(queue.pop()!);
    if (queue.length) setTimeout(chunk, 30);
  };
  setTimeout(chunk, 500);
}

/**
 * Season transition step: every seasonal texture shows a dithered mix of `from` and `to` (t = share of `to`).
 * Dithering on the 2x art grid keeps the pixel look (no blurry cross-fade). Costs a few ms per step.
 */
export function applyBlend(textures: Phaser.Textures.TextureManager, from: number, to: number, t: number): void {
  for (const [id, list] of procCanvases()) {
    if (list[0] === list[1]) continue;
    const tex = textures.get(id) as Phaser.Textures.CanvasTexture;
    if (!tex?.context) continue;
    const a = pixels(list[from]);
    const b = pixels(list[to]);
    const out = tex.context.createImageData(a.width, a.height);
    const w = a.width;
    for (let i = 0, p = 0; i < a.data.length; i += 4, p++) {
      const x = (p % w) >> 1;
      const y = Math.floor(p / w) >> 1;
      const src = BAYER[(y & 3) * 4 + (x & 3)] / 16 < t ? b.data : a.data;
      out.data[i] = src[i];
      out.data[i + 1] = src[i + 1];
      out.data[i + 2] = src[i + 2];
      out.data[i + 3] = src[i + 3];
    }
    tex.context.putImageData(out, 0, 0);
    tex.refresh();
  }
}

/** Redraws all seasonal canvas textures for `season`. Returns how many textures changed. */
export function applySeason(textures: Phaser.Textures.TextureManager, season: number): number {
  let n = 0;
  for (const [id, list] of procCanvases()) {
    if (list[0] === list[season] && list[0] === list[1]) continue; // not seasonal
    const tex = textures.get(id) as Phaser.Textures.CanvasTexture;
    if (!tex?.context) continue;
    tex.context.clearRect(0, 0, tex.width, tex.height);
    tex.context.drawImage(list[season], 0, 0);
    tex.refresh();
    n++;
  }
  return n;
}
