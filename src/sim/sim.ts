// Simulation facade: fixed 10 Hz tick, commands in, plain JSON state out. Never imports Phaser.

import { BALANCE } from '../config/balance';
import { BUILDINGS, type BuildingId } from '../config/buildings';
import { T, TERRAIN_IDS } from '../config/terrain';
import type { Command, CommandResult } from './commands';
import { generateMap, startCenter } from './mapgen';
import { doorTile, Grid } from './grid';
import { canAfford, pay, refund } from './logistics';
import { Pathfinder } from './pathfinding';
import { createRng, nextInt } from './rng';
import type { Building, GameState, Peasant } from './state';
import { updateFood } from './systems/food';
import { MISSION_CHECK_TICKS, updateMissions } from './systems/missions';
import { updatePopularity } from './systems/popularity';
import { assignJobs, releaseWorker, sendToCampfire, updatePeasant } from './systems/workers';

export type PlaceCheck = { ok: true } | { ok: false; reason: PlaceError };
export type PlaceError = 'bounds' | 'terrain' | 'occupied' | 'door' | 'needsTerrain' | 'cost' | 'notBuildable';

export class Simulation {
  state: GameState;
  grid: Grid;
  pf: Pathfinder;
  /** Tiles whose terrain changed since the view last drained them. Not serialized. */
  dirtyTiles: number[] = [];

  constructor(state: GameState) {
    this.state = state;
    this.grid = new Grid(state);
    this.pf = new Pathfinder(this.grid);
  }

  static create(seed: number): Simulation {
    const map = generateMap(seed);
    const state: GameState = {
      version: 1,
      seed,
      tick: 0,
      rng: createRng(seed),
      map,
      mapVersion: 0,
      buildings: {},
      peasants: {},
      gold: BALANCE.start.gold,
      tax: 0,
      rations: 2,
      popularity: {
        value: BALANCE.start.popularity,
        factors: { food: 0, rations: 0, variety: 0, tax: 0, overcrowding: 0 },
        trend: 0,
      },
      food: { debt: 0, eatenTypes: [], effectiveRations: 2, shortage: false },
      missions: { index: 0, baseline: {}, completed: [] },
      nextId: 1,
      stats: { produced: {}, arrived: 0, left: 0 },
    };
    const sim = new Simulation(state);
    const c = startCenter(map.w);
    sim.addBuilding('keep', c.x - 1, c.y - 1);
    const sp = sim.addBuilding('stockpile', c.x - 6, c.y - 1);
    const gr = sim.addBuilding('granary', c.x + 3, c.y - 1);
    const fire = sim.addBuilding('campfire', c.x, c.y + 4);
    Object.assign(sp.store, BALANCE.start.stockpile);
    Object.assign(gr.store, BALANCE.start.granary);
    for (let i = 0; i < BALANCE.start.peasants; i++) {
      const ox = nextInt(state.rng, -2, 2);
      const oy = nextInt(state.rng, 1, 2);
      const p = sim.addPeasant(fire.x + ox, fire.y + oy);
      p.task = 'idle';
    }
    return sim;
  }

  static fromJSON(json: string): Simulation {
    return new Simulation(JSON.parse(json) as GameState);
  }

  toJSON(): string {
    return JSON.stringify(this.state);
  }

  // ---------- tick ----------

  tick(): void {
    const s = this.state;
    s.tick++;
    assignJobs(this);
    for (const p of Object.values(s.peasants)) updatePeasant(this, p);
    if (s.tick % BALANCE.food.periodTicks === 0) updateFood(this);
    if (s.tick % BALANCE.popularity.periodTicks === 0) updatePopularity(this);
    if (s.tick % MISSION_CHECK_TICKS === 0) updateMissions(this);
  }

  run(ticks: number): void {
    for (let i = 0; i < ticks; i++) this.tick();
  }

  // ---------- commands ----------

  dispatch(cmd: Command): CommandResult {
    const s = this.state;
    switch (cmd.type) {
      case 'build': {
        const check = this.canPlace(cmd.building, cmd.x, cmd.y);
        if (!check.ok) return { ok: false, reason: check.reason };
        pay(s, BALANCE.cost[cmd.building]);
        const b = this.addBuilding(cmd.building, cmd.x, cmd.y);
        return { ok: true, id: b.id };
      }
      case 'demolish': {
        const b = s.buildings[cmd.id];
        if (!b) return { ok: false, reason: 'missing' };
        if (!BUILDINGS[b.type].buildable) return { ok: false, reason: 'protected' };
        this.removeBuilding(b);
        const back: Record<string, number> = {};
        for (const [r, v] of Object.entries(BALANCE.cost[b.type])) back[r] = Math.floor((v ?? 0) * BALANCE.demolishRefund);
        refund(s, back);
        return { ok: true };
      }
      case 'setTax':
        s.tax = Math.max(BALANCE.tax.min, Math.min(BALANCE.tax.max, Math.round(cmd.level)));
        return { ok: true };
      case 'setRations':
        s.rations = Math.max(0, Math.min(3, Math.round(cmd.level)));
        return { ok: true };
    }
  }

  // ---------- placement ----------

  canPlace(type: BuildingId, x: number, y: number, ignoreCost = false): PlaceCheck {
    const def = BUILDINGS[type];
    const g = this.grid;
    const m = this.state.map;
    if (!def.buildable) return { ok: false, reason: 'notBuildable' };
    if (x < 0 || y < 0 || x + def.w > m.w || y + def.h >= m.h) return { ok: false, reason: 'bounds' };
    let required = 0;
    for (let ty = y; ty < y + def.h; ty++)
      for (let tx = x; tx < x + def.w; tx++) {
        const i = g.idx(tx, ty);
        if (g.occ[i] !== -1) return { ok: false, reason: 'occupied' };
        if (this.isDoor(i)) return { ok: false, reason: 'door' };
        const tid = TERRAIN_IDS[m.terrain[i]];
        if (!def.placement.allowed.includes(tid)) return { ok: false, reason: 'terrain' };
        if (def.placement.requireTiles && tid === def.placement.requireTiles.terrain) required++;
      }
    if (def.placement.requireTiles && required < def.placement.requireTiles.count) {
      return { ok: false, reason: 'needsTerrain' };
    }
    const d = doorTile(def, x, y);
    const di = g.idx(d.x, d.y);
    if (g.occ[di] !== -1 || m.terrain[di] === T.water) return { ok: false, reason: 'door' };
    if (def.placement.near) {
      const { terrain, radius } = def.placement.near;
      const want = TERRAIN_IDS.indexOf(terrain);
      const cx = x + def.w / 2;
      const cy = y + def.h / 2;
      let found = false;
      for (let ty = Math.floor(cy - radius); ty <= cy + radius && !found; ty++)
        for (let tx = Math.floor(cx - radius); tx <= cx + radius; tx++) {
          if (!g.inBounds(tx, ty) || Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) > radius) continue;
          if (m.terrain[g.idx(tx, ty)] === want) {
            found = true;
            break;
          }
        }
      if (!found) return { ok: false, reason: 'needsTerrain' };
    }
    if (!ignoreCost && !canAfford(this.state, BALANCE.cost[type])) return { ok: false, reason: 'cost' };
    return { ok: true };
  }

  private isDoor(i: number): boolean {
    for (const b of Object.values(this.state.buildings)) {
      const d = doorTile(BUILDINGS[b.type], b.x, b.y);
      if (this.grid.idx(d.x, d.y) === i) return true;
    }
    return false;
  }

  // ---------- entity helpers (used by setup, commands and systems) ----------

  addBuilding(type: BuildingId, x: number, y: number): Building {
    const s = this.state;
    const b: Building = { id: s.nextId++, type, x, y, workerId: null, store: {}, progress: 0 };
    s.buildings[b.id] = b;
    this.mapChanged();
    return b;
  }

  removeBuilding(b: Building): void {
    releaseWorker(this, b);
    delete this.state.buildings[b.id];
    this.mapChanged();
  }

  addPeasant(tx: number, ty: number): Peasant {
    const s = this.state;
    const p: Peasant = {
      id: s.nextId++,
      x: tx + 0.5,
      y: ty + 0.5,
      path: [],
      pathPos: 0,
      task: 'idle',
      timer: 0,
      jobId: null,
      carry: null,
      target: null,
      dir: 0,
    };
    s.peasants[p.id] = p;
    return p;
  }

  /** Walkability changed: rebuild the grid, drop cached routes, replan everyone walking. */
  mapChanged(): void {
    this.state.mapVersion++;
    this.grid.rebuild(this.state);
    this.pf.invalidate();
    for (const p of Object.values(this.state.peasants)) {
      if (p.pathPos >= p.path.length) continue;
      const goal = p.path[p.path.length - 1];
      const route = this.pf.find(this.tileOf(p), goal);
      if (route) {
        p.path = route;
        p.pathPos = 0;
      } else {
        sendToCampfire(this, p);
      }
    }
  }

  tileOf(p: Peasant): number {
    return Math.floor(p.y) * this.state.map.w + Math.floor(p.x);
  }

  population(): number {
    let n = 0;
    for (const p of Object.values(this.state.peasants)) if (p.task !== 'leaving') n++;
    return n;
  }

  housing(): number {
    let n = 0;
    for (const b of Object.values(this.state.buildings)) {
      if (b.type === 'keep') n += BALANCE.housing.keep;
      if (b.type === 'hovel') n += BALANCE.housing.hovel;
    }
    return n;
  }

  campfire(): Building | null {
    return Object.values(this.state.buildings).find((b) => b.type === 'campfire') ?? null;
  }
}
