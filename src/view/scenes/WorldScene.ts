import * as Phaser from 'phaser';
import { BUILDINGS } from '../../config/buildings';
import { TERRAIN_IDS } from '../../config/terrain';
import { MANIFEST, STYLE, terrainVariants, TILE } from '../assets';
import { applyBlend, applySeason } from '../procgen/runtime';
import type { Controller } from '../controller';
import { Decor } from '../render/Decor';
import { Ambient } from '../render/Ambient';
import { calendar } from '../../sim/systems/seasons';

const DIRS = ['s', 'w', 'e', 'n'];
/** Colour grade per season: spring, summer, autumn, winter. */
const SEASON_TINT: [number, number][] = [[0xffffff, 0], [0xfff1c0, 0.05], [0xff9a3c, 0.09], [0xdcebff, 0.24]];
/** Unit sprite per workplace type. */
const UNIT_FOR_JOB: Record<string, string> = { hunter_lodge: 'hunter', barracks: 'soldier' };
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2;
const DRAG_THRESHOLD = 6;

interface PeasantView {
  body: Phaser.GameObjects.Image;
  carry: Phaser.GameObjects.Image;
}

/** Renders the map, buildings and peasants from simulation state and turns input into commands. */
export class WorldScene extends Phaser.Scene {
  private ctrl!: Controller;
  private terrainLayer!: Phaser.Tilemaps.TilemapLayer;
  private decor!: Decor;
  private ambient: Ambient | null = null;
  private builtVersion = -1;
  private seasonTint!: Phaser.GameObjects.Rectangle;
  private tintAlpha = 0;
  /** Texture key -> tile index in the runtime terrain atlas. */
  private terrainIndex = new Map<string, number>();
  private terrainAtlas: Phaser.Textures.CanvasTexture | null = null;
  private terrainKeys: string[] = [];
  private shownSeason = -1;
  private buildings = new Map<number, Phaser.GameObjects.Image>();
  private peasants = new Map<number, PeasantView>();
  private ghost!: Phaser.GameObjects.Image;
  private overlay!: Phaser.GameObjects.Graphics;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  private hoverTile = { x: -1, y: -1 };

  constructor() {
    super('world');
  }

  create(): void {
    this.ctrl = this.registry.get('ctrl') as Controller;
    const { map } = this.ctrl.sim.state;

    this.buildTerrainLayer();
    this.decor = new Decor(this, this.ctrl.sim);
    if (STYLE === 'pixel') this.ambient = new Ambient(this, this.ctrl.sim);

    this.overlay = this.add.graphics().setDepth(1e6);
    // Screen-wide colour grade per season (winter cold and pale, autumn warm), above the map, below the UI overlay.
    this.seasonTint = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(9e5);
    this.scale.on('resize', (size: Phaser.Structs.Size) => this.seasonTint.setSize(size.width, size.height));
    this.ghost = this.add.image(0, 0, 'hovel').setAlpha(0.65).setVisible(false).setDepth(1e6 + 1);

    const cam = this.cameras.main;
    cam.setBounds(-TILE * 4, -TILE * 4, (map.w + 8) * TILE, (map.h + 8) * TILE);
    cam.setBackgroundColor('#1d2a1a');
    const keep = Object.values(this.ctrl.sim.state.buildings).find((b) => b.type === 'keep');
    if (keep) cam.centerOn((keep.x + 1.5) * TILE, (keep.y + 3) * TILE);
    cam.setZoom(0.8);

    this.setupInput();
  }

  private setupInput(): void {
    this.input.mouse?.disableContextMenu();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,ESC', false) as Record<string, Phaser.Input.Keyboard.Key>;
    this.keys.ESC.on('down', () => this.cancel());

    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      const z0 = cam.zoom;
      const z1 = Phaser.Math.Clamp(z0 * (dy > 0 ? 0.9 : 1.1), ZOOM_MIN, ZOOM_MAX);
      cam.setZoom(z1);
      // Keep the world point under the cursor fixed (zoom pivots on the camera centre).
      cam.scrollX += (pointer.x - cam.width / 2) * (1 / z0 - 1 / z1);
      cam.scrollY += (pointer.y - cam.height / 2) * (1 / z0 - 1 / z1);
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.rightButtonDown()) {
        this.cancel();
        return;
      }
      const cam = this.cameras.main;
      this.drag = { x: p.x, y: p.y, sx: cam.scrollX, sy: cam.scrollY, moved: false };
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      this.hoverTile = { x: Math.floor(wp.x / TILE), y: Math.floor(wp.y / TILE) };
      if (!this.drag || !p.isDown) return;
      const dx = p.x - this.drag.x;
      const dy = p.y - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      this.drag.moved = true;
      const cam = this.cameras.main;
      cam.scrollX = this.drag.sx - dx / cam.zoom;
      cam.scrollY = this.drag.sy - dy / cam.zoom;
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const wasDrag = this.drag?.moved;
      this.drag = null;
      if (wasDrag || p.rightButtonReleased()) return;
      this.updateHover();
      this.click();
    });
  }

  private cancel(): void {
    if (this.ctrl.mode.kind !== 'select') this.ctrl.setMode({ kind: 'select' });
    else this.ctrl.select(null);
  }

  /** Top-left tile for placing `type` with the pointer at the footprint centre. */
  private placeOrigin(w: number, h: number): { x: number; y: number } {
    return { x: this.hoverTile.x - Math.floor((w - 1) / 2), y: this.hoverTile.y - Math.floor((h - 1) / 2) };
  }

  private click(): void {
    const mode = this.ctrl.mode;
    const sim = this.ctrl.sim;
    if (mode.kind === 'build') {
      const def = BUILDINGS[mode.building];
      const o = this.placeOrigin(def.w, def.h);
      const r = this.ctrl.dispatch({ type: 'build', building: mode.building, x: o.x, y: o.y });
      if (!r.ok) this.ctrl.flash(r.reason);
      return;
    }
    const { x, y } = this.hoverTile;
    const id = sim.grid.inBounds(x, y) ? sim.grid.occ[sim.grid.idx(x, y)] : -1;
    if (mode.kind === 'demolish') {
      if (id >= 0) {
        const r = this.ctrl.dispatch({ type: 'demolish', id });
        if (!r.ok) this.ctrl.flash(r.reason);
      }
      return;
    }
    this.ctrl.select(id >= 0 ? id : null);
  }

  override update(_time: number, delta: number): void {
    this.panWithKeys(delta);
    this.updateHover();
    this.ctrl.advance(delta);
    this.syncTerrain();
    this.syncBuildings();
    this.syncPeasants();
    this.drawOverlay();
    this.updateSeasonTint(delta);
    if (this.ctrl.speed > 0) this.ambient?.update(delta * this.ctrl.speed);
  }

  /**
   * Procedural style: the season changes in 3 dithered steps over the last 15 % of a season, then fully at its start.
   * Each step redraws the seasonal textures and the atlases (a few ms, a handful of times per 3 minutes).
   */
  private updateSeasonArt(season: number): void {
    if (STYLE !== 'pixel') return;
    const progress = calendar(this.ctrl.sim.state.tick).progress;
    const step = progress >= 0.95 ? 3 : progress >= 0.9 ? 2 : progress >= 0.85 ? 1 : 0;
    const stage = season * 4 + step;
    if (stage === this.shownSeason) return;
    this.shownSeason = stage;
    if (step === 0) applySeason(this.textures, season);
    else applyBlend(this.textures, season, (season + 1) % 4, step * 0.25);
    if (this.terrainAtlas) {
      const ctx = this.terrainAtlas.context;
      ctx.imageSmoothingEnabled = false;
      this.terrainKeys.forEach((k, n) => {
        ctx.clearRect(n * TILE, 0, TILE, TILE);
        ctx.drawImage(this.textures.get(k).getSourceImage() as CanvasImageSource, n * TILE, 0, TILE, TILE);
      });
      this.terrainAtlas.refresh();
    }
    this.decor.redrawAtlas();
    if (step === 0 || !this.ambient) this.ambient?.setSeason(season);
    else this.ambient.redrawPaths();
  }

  private updateSeasonTint(delta: number): void {
    const season = calendar(this.ctrl.sim.state.tick).season;
    this.updateSeasonArt(season);
    const [color, tintAlpha] = SEASON_TINT[season];
    // The procedural art already shows the season; keep only a faint grade there.
    const alpha = STYLE === 'pixel' ? tintAlpha * 0.25 : tintAlpha;
    // Ease toward the target so season changes fade in over a few seconds.
    this.tintAlpha += (alpha - this.tintAlpha) * Math.min(1, delta / 1500);
    this.seasonTint.setFillStyle(color, this.tintAlpha);
  }

  /** Tile under the pointer, recomputed each frame so keyboard panning never leaves it stale. */
  private updateHover(): void {
    const p = this.input.activePointer;
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    this.hoverTile = { x: Math.floor(wp.x / TILE), y: Math.floor(wp.y / TILE) };
  }

  private panWithKeys(delta: number): void {
    const cam = this.cameras.main;
    const k = this.keys;
    const v = (0.9 * delta) / cam.zoom;
    if (k.A.isDown || k.LEFT.isDown) cam.scrollX -= v;
    if (k.D.isDown || k.RIGHT.isDown) cam.scrollX += v;
    if (k.W.isDown || k.UP.isDown) cam.scrollY -= v;
    if (k.S.isDown || k.DOWN.isDown) cam.scrollY += v;
  }

  /**
   * Terrain as one tilemap layer over a runtime atlas of all terrain textures (base + variants):
   * one texture, culled to the camera, instead of 4096 separate images.
   */
  private buildTerrainLayer(): void {
    const { map } = this.ctrl.sim.state;
    const keys = TERRAIN_IDS.flatMap((t) => terrainVariants(t));
    const atlas = document.createElement('canvas');
    atlas.width = TILE * keys.length;
    atlas.height = TILE;
    const ctx = atlas.getContext('2d')!;
    keys.forEach((k, n) => {
      ctx.drawImage(this.textures.get(k).getSourceImage() as CanvasImageSource, n * TILE, 0, TILE, TILE);
      this.terrainIndex.set(k, n);
    });
    if (this.textures.exists('terrain_atlas')) this.textures.remove('terrain_atlas');
    this.terrainAtlas = this.textures.addCanvas('terrain_atlas', atlas);
    this.terrainKeys = keys;
    const data: number[][] = [];
    for (let y = 0; y < map.h; y++) {
      const row: number[] = [];
      for (let x = 0; x < map.w; x++) row.push(this.terrainIndex.get(this.terrainKey(y * map.w + x))!);
      data.push(row);
    }
    const tm = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tileset = tm.addTilesetImage('terrain_atlas', 'terrain_atlas', TILE, TILE, 0, 0)!;
    this.terrainLayer = (tm.createLayer(0, tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer).setDepth(-1);
  }

  /** Variant texture for a tile, stable per position (integer hash), so the 64 px grid does not repeat visibly. */
  private terrainKey(i: number): string {
    const keys = terrainVariants(TERRAIN_IDS[this.ctrl.sim.state.map.terrain[i]]);
    let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return keys[(h >>> 0) % keys.length];
  }

  private syncTerrain(): void {
    const sim = this.ctrl.sim;
    const w = sim.state.map.w;
    for (const i of sim.dirtyTiles) {
      this.terrainLayer.putTileAt(this.terrainIndex.get(this.terrainKey(i))!, i % w, Math.floor(i / w));
      this.decor.retile(i);
    }
    if (this.builtVersion !== sim.state.mapVersion) {
      this.builtVersion = sim.state.mapVersion;
      this.decor.syncBuildings();
    }
    sim.dirtyTiles.length = 0;
  }

  private syncBuildings(): void {
    const state = this.ctrl.sim.state;
    for (const [id, img] of this.buildings) {
      if (!state.buildings[id]) {
        img.destroy();
        this.buildings.delete(id);
      }
    }
    // Burning buildings flicker red.
    const flick = Math.floor(this.time.now / 160) % 2 === 0;
    for (const b of Object.values(state.buildings)) {
      const shown = this.buildings.get(b.id);
      if (shown) {
        if (b.fire !== undefined) shown.setTint(flick ? 0xff7a50 : 0xffb070);
        else if (shown.isTinted) shown.clearTint();
      }
    }
    for (const b of Object.values(state.buildings)) {
      if (this.buildings.has(b.id)) continue;
      const def = BUILDINGS[b.type];
      const e = MANIFEST.sprites[b.type];
      const img = this.add.image((b.x + def.w / 2) * TILE, (b.y + def.h) * TILE, b.type);
      img.setOrigin(e.anchor[0], e.anchor[1]).setDisplaySize(e.w, e.h).setDepth((b.y + def.h) * TILE);
      this.buildings.set(b.id, img);
    }
  }

  private syncPeasants(): void {
    const { state } = this.ctrl.sim;
    const a = this.ctrl.alpha;
    const e = MANIFEST.sprites.peasant;
    const frame = Math.floor(this.time.now / 140) % 4;
    for (const [id, v] of this.peasants) {
      if (!state.peasants[id]) {
        v.body.destroy();
        v.carry.destroy();
        this.peasants.delete(id);
      }
    }
    for (const p of Object.values(state.peasants)) {
      let v = this.peasants.get(p.id);
      if (!v) {
        const body = this.add.image(0, 0, 'peasant', 's0').setOrigin(e.anchor[0], e.anchor[1]);
        const carry = this.add.image(0, 0, 'wood').setDisplaySize(18, 18).setVisible(false);
        v = { body, carry };
        this.peasants.set(p.id, v);
      }
      const prev = this.ctrl.prev.get(p.id) ?? p;
      const x = (prev.x + (p.x - prev.x) * a) * TILE;
      const y = (prev.y + (p.y - prev.y) * a) * TILE;
      const moving = this.ctrl.speed > 0 && (prev.x !== p.x || prev.y !== p.y);
      const tex = this.unitTexture(p.jobId);
      if (v.body.texture.key !== tex) v.body.setTexture(tex, 's0');
      v.body.setPosition(x, y).setDepth(y).setFrame(`${DIRS[p.dir]}${moving ? frame : 0}`);
      if (p.carry) {
        v.carry.setTexture(p.carry.res).setDisplaySize(18, 18).setPosition(x, y - e.h - 6).setDepth(y + 1).setVisible(true);
      } else v.carry.setVisible(false);
    }
  }

  /** Workers may have their own unit sprite (hunter_lodge -> 'hunter'); everyone else is a peasant. */
  private unitTexture(jobId: number | null): string {
    const job = jobId === null ? undefined : this.ctrl.sim.state.buildings[jobId];
    const unit = job ? UNIT_FOR_JOB[job.type] : undefined;
    return unit && this.textures.exists(unit) ? unit : 'peasant';
  }

  private drawOverlay(): void {
    const g = this.overlay;
    g.clear();
    const sim = this.ctrl.sim;
    const mode = this.ctrl.mode;

    if (this.ctrl.selected !== null) {
      const b = sim.state.buildings[this.ctrl.selected];
      if (b) {
        const def = BUILDINGS[b.type];
        g.lineStyle(3, 0xffe9a8, 1).strokeRect(b.x * TILE, b.y * TILE, def.w * TILE, def.h * TILE);
      }
    }

    if (mode.kind === 'build') {
      const def = BUILDINGS[mode.building];
      const e = MANIFEST.sprites[mode.building];
      const o = this.placeOrigin(def.w, def.h);
      const check = sim.canPlace(mode.building, o.x, o.y);
      const color = check.ok ? 0x9be27a : 0xff6a5a;
      g.fillStyle(color, 0.25).fillRect(o.x * TILE, o.y * TILE, def.w * TILE, def.h * TILE);
      g.lineStyle(2, color, 0.9).strokeRect(o.x * TILE, o.y * TILE, def.w * TILE, def.h * TILE);
      // Door tile marker.
      const dx = o.x + Math.floor(def.w / 2);
      const dy = o.y + def.h;
      g.lineStyle(2, 0xffffff, 0.8).strokeRect(dx * TILE + 16, dy * TILE + 16, TILE - 32, TILE - 32);
      if (def.placement.near) {
        g.lineStyle(2, 0xffffff, 0.35).strokeCircle((o.x + def.w / 2) * TILE, (o.y + def.h / 2) * TILE, def.placement.near.radius * TILE);
      }
      this.ghost
        .setTexture(mode.building)
        .setOrigin(e.anchor[0], e.anchor[1])
        .setDisplaySize(e.w, e.h)
        .setPosition((o.x + def.w / 2) * TILE, (o.y + def.h) * TILE)
        .setVisible(true);
      if (check.ok) this.ghost.clearTint();
      else this.ghost.setTint(0xff8a80);
    } else {
      this.ghost.setVisible(false);
    }

    if (mode.kind === 'demolish' && sim.grid.inBounds(this.hoverTile.x, this.hoverTile.y)) {
      const id = sim.grid.occ[sim.grid.idx(this.hoverTile.x, this.hoverTile.y)];
      const b = id >= 0 ? sim.state.buildings[id] : undefined;
      if (b) {
        const def = BUILDINGS[b.type];
        g.fillStyle(0xff4a3a, 0.3).fillRect(b.x * TILE, b.y * TILE, def.w * TILE, def.h * TILE);
      }
    }
  }
}
