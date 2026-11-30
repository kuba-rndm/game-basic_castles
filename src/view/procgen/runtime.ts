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
