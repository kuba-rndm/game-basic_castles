import * as Phaser from 'phaser';
import { drawPlaceholder, fileUrl, MANIFEST } from '../assets';

/** Loads sprites listed in the manifest and generates placeholders for the rest. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    for (const [id, e] of Object.entries(MANIFEST.sprites)) {
      if (!e.file) continue;
      const url = fileUrl(e.file);
      if (!url) {
        console.warn(`[assets] ${id}: file ${e.file} not found, using placeholder`);
        continue;
      }
      const w = e.w * (e.sheet?.cols ?? 1);
      const h = e.h * (e.sheet?.rows ?? 1);
      if (e.file.endsWith('.svg')) this.load.svg(id, url, { width: w, height: h });
      else this.load.image(id, url);
    }
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn(`[assets] failed to load ${f.key}`));
  }

  create(): void {
    for (const [id, e] of Object.entries(MANIFEST.sprites)) {
      if (!this.textures.exists(id)) this.textures.addCanvas(id, drawPlaceholder(id, e));
      if (e.sheet) {
        const tex = this.textures.get(id);
        e.sheet.rowOrder.forEach((dir, r) => {
          for (let f = 0; f < e.sheet!.cols; f++) tex.add(`${dir}${f}`, 0, f * e.w, r * e.h, e.w, e.h);
        });
      }
    }
    this.scene.start('world');
  }
}
