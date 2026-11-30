// Cheap "living map" layers of the procedural style: desire paths worn by walking peasants and light weather particles.
// Pure view state (nothing in the simulation), updated a few times per second at most.

import * as Phaser from 'phaser';
import { T } from '../../config/terrain';
import type { Simulation } from '../../sim/sim';
import { TILE } from '../assets';

const WEAR_STEP_MS = 500;
const DECAY_EVERY_MS = 6000;
const WEAR_MAX = 60;
/** Wear needed for path level 1, 2, 3. */
const LEVELS = [6, 20, 40];

export class Ambient {
  private scene: Phaser.Scene;
  private sim: Simulation;
  private wear: Uint8Array;
  private bobs: (Phaser.GameObjects.Bob | null)[];
  private blitter: Phaser.GameObjects.Blitter;
  private wearTimer = 0;
  private decayTimer = 0;
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor(scene: Phaser.Scene, sim: Simulation) {
    this.scene = scene;
    this.sim = sim;
    const n = sim.state.map.w * sim.state.map.h;
    this.wear = new Uint8Array(n);
    this.bobs = new Array(n).fill(null);
    // Path frames live in one small atlas so a single Blitter draws every worn tile.
    const atlas = document.createElement('canvas');
    atlas.width = TILE * 3;
    atlas.height = TILE;
    if (scene.textures.exists('path_atlas')) scene.textures.remove('path_atlas');
    const tex = scene.textures.addCanvas('path_atlas', atlas)!;
    for (let l = 0; l < 3; l++) tex.add(`p${l + 1}`, 0, l * TILE, 0, TILE, TILE);
    this.pathAtlas = tex;
    this.redrawPaths();
    this.blitter = scene.add.blitter(0, 0, 'path_atlas').setDepth(-0.6);
  }

  private pathAtlas: Phaser.Textures.CanvasTexture;

  /** After a season change the path textures changed: copy them into the atlas again. */
  redrawPaths(): void {
    const ctx = this.pathAtlas.context;
    ctx.clearRect(0, 0, TILE * 3, TILE);
    for (let l = 0; l < 3; l++) ctx.drawImage(this.scene.textures.get(`path_${l + 1}`).getSourceImage() as CanvasImageSource, l * TILE, 0, TILE, TILE);
    this.pathAtlas.refresh();
  }

  /** Weather particles across the screen; recreated per season (every few minutes). */
  setSeason(season: number): void {
    this.redrawPaths();
    this.emitter?.destroy();
    const cam = this.scene.cameras.main;
    const cfg = [
      { speedX: { min: -8, max: 8 }, speedY: { min: -6, max: 6 }, quantity: 1, frequency: 260, lifespan: 6000, alpha: { start: 0.9, end: 0 } },
      { speedX: { min: -4, max: 4 }, speedY: { min: -10, max: -2 }, quantity: 1, frequency: 320, lifespan: 5000, alpha: { start: 0.8, end: 0 } },
      { speedX: { min: 10, max: 30 }, speedY: { min: 14, max: 30 }, quantity: 1, frequency: 220, lifespan: 7000, rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0.6 } },
      { speedX: { min: -6, max: 10 }, speedY: { min: 18, max: 34 }, quantity: 2, frequency: 120, lifespan: 9000, alpha: { start: 1, end: 0.5 } },
    ][season];
    this.emitter = this.scene.add
      .particles(0, 0, 'weather', {
        ...cfg,
        x: { min: -40, max: cam.width + 40 },
        y: { min: -40, max: cam.height },
        scale: { min: 1, max: 1.6 },
        maxAliveParticles: 140,
      })
      .setScrollFactor(0)
      .setDepth(8e5);
  }

  update(delta: number): void {
    const s = this.sim.state;
    const w = s.map.w;
    this.wearTimer += delta;
    this.decayTimer += delta;
    if (this.wearTimer >= WEAR_STEP_MS) {
      this.wearTimer = 0;
      // Every walking peasant wears the tile under its feet.
      for (const p of Object.values(s.peasants)) {
        if (p.pathPos >= p.path.length) continue;
        const i = Math.floor(p.y) * w + Math.floor(p.x);
        if (this.wear[i] < WEAR_MAX) this.wear[i]++;
      }
    }
    const decay = this.decayTimer >= DECAY_EVERY_MS;
    if (decay) this.decayTimer = 0;
    if (!decay && this.wearTimer !== 0) return;
    for (let i = 0; i < this.wear.length; i++) {
      if (decay && this.wear[i] > 0) this.wear[i]--;
      const lvl = this.wear[i] >= LEVELS[2] ? 3 : this.wear[i] >= LEVELS[1] ? 2 : this.wear[i] >= LEVELS[0] ? 1 : 0;
      const t = s.map.terrain[i];
      const blocked = t === T.water || this.sim.grid.occ[i] >= 0;
      const bob = this.bobs[i];
      if (lvl === 0 || blocked) {
        if (bob) bob.setVisible(false);
        continue;
      }
      if (!bob) this.bobs[i] = this.blitter.create((i % w) * TILE, Math.floor(i / w) * TILE, `p${lvl}`);
      else bob.setFrame(`p${lvl}`).setVisible(true);
    }
  }
}

