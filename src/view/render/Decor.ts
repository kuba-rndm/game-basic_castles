// Terrain decals scattered at jittered, non-grid positions (trees, boulders, tufts, colour patches),
// so grass, forest and rock read as continuous ground instead of 64 px tiles.
// Ground decals go into one Blitter (cheap, under everything); tall ones are Images depth-sorted with units.

import * as Phaser from 'phaser';
import { BUILDINGS } from '../../config/buildings';
import { TERRAIN_IDS } from '../../config/terrain';
import type { Simulation } from '../../sim/sim';
import { MANIFEST, TILE } from '../assets';

type Placed = { tall: Phaser.GameObjects.Image[]; flat: Phaser.GameObjects.Bob[] };

/** Small deterministic RNG per tile (mulberry32 seeded by tile index), so decor is stable per map. */
function tileRng(i: number, salt: number): () => number {
  let s = (Math.imul(i + 1, 0x9e3779b1) ^ salt) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = (prefix: string) => Object.keys(MANIFEST.sprites).filter((k) => k.startsWith(prefix));

export class Decor {
  private scene: Phaser.Scene;
  private sim: Simulation;
  private blitter!: Phaser.GameObjects.Blitter;
  private byTile = new Map<number, Placed>();
  private hidden = new Set<number>();
  private trees = ids('decal_tree_');
  private boulders = ids('decal_boulder_');
  private bushes = ids('decal_bush_');
  private grassPatches = ids('decal_patch_grass_');
  private tufts = ids('decal_tuft_');

  constructor(scene: Phaser.Scene, sim: Simulation) {
    this.scene = scene;
    this.sim = sim;
    this.buildAtlas();
    const { map } = sim.state;
    for (let i = 0; i < map.w * map.h; i++) this.placeTile(i);
    this.syncBuildings();
  }

  private atlasFrames: [string, number, number, number][] = [];
  private atlasTex: Phaser.Textures.CanvasTexture | null = null;

  /** Redraws the flat-decal atlas from the current textures (after a season change). */
  redrawAtlas(): void {
    if (!this.atlasTex) return;
    const ctx = this.atlasTex.context;
    ctx.clearRect(0, 0, this.atlasTex.width, this.atlasTex.height);
    for (const [k, fx, fw, fh] of this.atlasFrames) ctx.drawImage(this.scene.textures.get(k).getSourceImage() as CanvasImageSource, fx, 0, fw, fh);
    this.atlasTex.refresh();
  }

  /** Flat decals share one runtime atlas so a single Blitter draws them all. */
  private buildAtlas(): void {
    const flat = ids('decal_').filter((k) => !this.trees.includes(k) && !this.boulders.includes(k) && !this.bushes.includes(k));
    const canvas = document.createElement('canvas');
    canvas.width = flat.reduce((n, k) => n + MANIFEST.sprites[k].w + 2, 0);
    canvas.height = Math.max(...flat.map((k) => MANIFEST.sprites[k].h));
    const ctx = canvas.getContext('2d')!;
    let x = 0;
    const frames: [string, number, number, number][] = [];
    for (const k of flat) {
      const e = MANIFEST.sprites[k];
      ctx.drawImage(this.scene.textures.get(k).getSourceImage() as CanvasImageSource, x, 0, e.w, e.h);
      frames.push([k, x, e.w, e.h]);
      x += e.w + 2;
    }
    if (this.scene.textures.exists('decal_atlas')) this.scene.textures.remove('decal_atlas');
    const tex = this.scene.textures.addCanvas('decal_atlas', canvas)!;
    for (const [k, fx, fw, fh] of frames) tex.add(k, 0, fx, 0, fw, fh);
    this.atlasFrames = frames;
    this.atlasTex = tex;
    this.blitter = this.scene.add.blitter(0, 0, 'decal_atlas').setDepth(-0.5);
  }

  private flat(p: Placed, key: string, wx: number, wy: number): void {
    const e = MANIFEST.sprites[key];
    p.flat.push(this.blitter.create(wx - e.w * e.anchor[0], wy - e.h * e.anchor[1], key));
  }

  private tall(p: Placed, key: string, wx: number, wy: number): void {
    const e = MANIFEST.sprites[key];
    const img = this.scene.add.image(wx, wy, key).setOrigin(e.anchor[0], e.anchor[1]).setDepth(wy);
    p.tall.push(img);
  }

  /** Scatter decals for one tile according to its terrain. Positions may spill into neighbours. */
  private placeTile(i: number): void {
    const { map } = this.sim.state;
    const t = TERRAIN_IDS[map.terrain[i]];
    const r = tileRng(i, 0x51ed);
    const tx = (i % map.w) * TILE;
    const ty = Math.floor(i / map.w) * TILE;
    const at = (lo: number, hi: number) => (lo + r() * (hi - lo)) * TILE;
    const p: Placed = { tall: [], flat: [] };
    const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
    if (t === 'grass') {
      const patches = 1 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < patches; k++) this.flat(p, pick(this.grassPatches), tx + at(-0.1, 1.1), ty + at(-0.1, 1.1));
      const tufts = 1 + Math.floor(r() * 4);
      for (let k = 0; k < tufts; k++) this.flat(p, pick(this.tufts), tx + at(0.05, 0.95), ty + at(0.05, 0.95));
      if (r() < 0.08) this.flat(p, 'decal_flower_1', tx + at(0.1, 0.9), ty + at(0.1, 0.9));
      this.edges(i, p, r, tx, ty);
    } else if (t === 'forest') {
      if (r() < 0.5) this.flat(p, `decal_patch_forest_${1 + Math.floor(r() * 3)}`, tx + at(0, 1), ty + at(0, 1));
      // About 2 big trees per tile in random quarters with wide jitter (crossing tile edges), so the canopy
      // is closed but never lines up with the grid.
      const quarters = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]].sort(() => r() - 0.5);
      const n = 2 + (r() < 0.6 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const [qx, qy] = quarters[k];
        this.tall(p, pick(this.trees), tx + at(qx - 0.1, qx + 0.6), ty + at(qy + 0.2, qy + 0.75));
      }
      if (r() < 0.25) this.tall(p, pick(this.bushes), tx + at(0.1, 0.9), ty + at(0.6, 1.0));
    } else if (t === 'rock') {
      if (r() < 0.7) this.flat(p, `decal_patch_rock_${1 + Math.floor(r() * 3)}`, tx + at(0, 1), ty + at(0, 1));
      // Mostly one big or medium boulder per tile with wide jitter, sometimes a small one beside it:
      // reads as a rocky outcrop, not gravel.
      const roll = r();
      if (roll < 0.4) this.tall(p, this.boulders[0], tx + at(0.2, 0.8), ty + at(0.5, 0.95));
      else if (roll < 0.85) this.tall(p, this.boulders[1], tx + at(0.15, 0.85), ty + at(0.45, 0.95));
      if (r() < 0.5) this.tall(p, pick(this.boulders.slice(2)), tx + at(0, 1), ty + at(0.2, 1));
      if (r() < 0.3) this.flat(p, 'decal_pebbles_1', tx + at(0.1, 0.9), ty + at(0.1, 0.9));
    }
    this.byTile.set(i, p);
  }

  /** Grass next to forest or rock gets a few bushes, saplings or stones leaning in, so borders are not straight lines. */
  private edges(i: number, p: Placed, r: () => number, tx: number, ty: number): void {
    const { map } = this.sim.state;
    const x = i % map.w;
    const y = Math.floor(i / map.w);
    const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      const nt = TERRAIN_IDS[map.terrain[ny * map.w + nx]];
      // Position on the side facing the neighbour.
      const px = tx + (dx === 0 ? r() : dx > 0 ? 0.7 + r() * 0.3 : r() * 0.3) * TILE;
      const py = ty + (dy === 0 ? 0.3 + r() * 0.7 : dy > 0 ? 0.75 + r() * 0.25 : 0.2 + r() * 0.3) * TILE;
      if (nt === 'forest' && r() < 0.6) {
        if (r() < 0.4) this.tall(p, this.trees[this.trees.length - 1], px, py);
        else this.tall(p, this.bushes[Math.floor(r() * this.bushes.length)], px, py);
        if (r() < 0.5) this.flat(p, `decal_patch_forest_${1 + Math.floor(r() * 3)}`, px, py - 0.2 * TILE);
      } else if (nt === 'rock' && r() < 0.85) {
        // Rock patch straddling the border hides the straight tile edge.
        const bx = tx + (dx > 0 ? 1 : dx < 0 ? 0 : r()) * TILE;
        const by = ty + (dy > 0 ? 1 : dy < 0 ? 0 : r()) * TILE;
        this.flat(p, `decal_patch_rock_${1 + Math.floor(r() * 3)}`, bx, by);
        if (r() < 0.5) this.tall(p, this.boulders[this.boulders.length - 1], px, py);
        else this.flat(p, 'decal_pebbles_1', px, py);
      }
    }
  }

  /** Terrain changed (a forest tile was cut down): rebuild that tile's decals. */
  retile(i: number): void {
    const p = this.byTile.get(i);
    if (p) {
      for (const img of p.tall) img.destroy();
      for (const b of p.flat) b.destroy();
    }
    this.placeTile(i);
    if (this.hidden.has(i)) this.setVisible(i, false);
  }

  private setVisible(i: number, v: boolean): void {
    const p = this.byTile.get(i);
    if (!p) return;
    for (const img of p.tall) img.setVisible(v);
  }

  /** Tall decals on building footprints are hidden so trees and boulders never poke through buildings. */
  syncBuildings(): void {
    const s = this.sim.state;
    const now = new Set<number>();
    for (const b of Object.values(s.buildings)) {
      const def = BUILDINGS[b.type];
      for (let y = b.y; y < b.y + def.h; y++) for (let x = b.x; x < b.x + def.w; x++) now.add(y * s.map.w + x);
    }
    for (const i of this.hidden) if (!now.has(i)) this.setVisible(i, true);
    for (const i of now) if (!this.hidden.has(i)) this.setVisible(i, false);
    this.hidden = now;
  }
}
