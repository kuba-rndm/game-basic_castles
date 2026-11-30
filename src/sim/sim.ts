// Simulation facade: fixed 10 Hz tick, commands in, plain JSON state out. Never imports Phaser.

import { BALANCE } from '../config/balance';
import { BUILDINGS, type BuildingId } from '../config/buildings';
import { T, TERRAIN_IDS } from '../config/terrain';
import type { Command, CommandResult } from './commands';
import { generateMap, startCenter } from './mapgen';
import { buildingDoorIndex, doorTile, Grid } from './grid';
import { canAfford, pay, refund } from './logistics';
import { Pathfinder } from './pathfinding';
import { createRng, nextInt } from './rng';
import type { Building, GameState, Peasant } from './state';
import { updateFood } from './systems/food';
import { MISSION_CHECK_TICKS, updateMissions } from './systems/missions';
import { updatePopularity } from './systems/popularity';
import { chooseEvent, updateEvents } from './systems/events';
import { updateFields, updateHeating, updateTithe } from './systems/seasons';
import { updateBandits, updateFireIgnition, updateFires, updateHealth } from './systems/hazards';
import { assignJobs, dismissSoldier, releaseWorker, sendToCampfire, updatePeasant, wait, walkTo } from './systems/workers';
import { edgeTile } from './systems/popularity';

export type PlaceCheck = { ok: true } | { ok: false; reason: PlaceError };
export type PlaceError = 'bounds' | 'terrain' | 'occupied' | 'door' | 'needsTerrain' | 'cost' | 'notBuildable' | 'blocksPath';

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
        factors: { food: 0, rations: 0, variety: 0, tax: 0, overcrowding: 0, safety: 0, cold: 0, events: 0, church: 0, health: 0 },
        trend: 0,
      },
      food: { debt: 0, eatenTypes: [], effectiveRations: 2, shortage: false },
      missions: { index: 0, baseline: {}, completed: [], pending: {} },
      events: { active: null, next: BALANCE.events.firstAfterTicks, history: [], mods: [] },
      cold: false,
      dues: { tithe: true, church: 0 },
      notices: [],
      hazards: true,
      water: 0,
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
    if (s.tick % BALANCE.food.periodTicks === 0) {
      updateFood(this);
      updateHeating(this);
      updateFields(this);
    }
    updateTithe(this);
    updateEvents(this);
    if (s.tick % BALANCE.popularity.periodTicks === 0) {
      if (s.hazards) {
        updateHealth(this);
        updateFireIgnition(this);
        updateBandits(this);
      }
      updatePopularity(this);
    }
    if (s.tick % 10 === 0) updateFires(this);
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
        // Stored goods move to the other storages; only what does not fit anywhere is lost.
        if (BUILDINGS[b.type].storage) refund(s, b.store);
        const back: Record<string, number> = {};
        for (const [r, v] of Object.entries(BALANCE.cost[b.type])) back[r] = Math.floor((v ?? 0) * BALANCE.demolishRefund);
        refund(s, back);
        return { ok: true };
      }
      case 'setTax':
        s.tax = Math.max(BALANCE.tax.min, Math.min(BALANCE.tax.max, Math.round(cmd.level)));
        return { ok: true };
      case 'recruit': {
        const b = s.buildings[cmd.barracksId];
        if (!b || b.type !== 'barracks') return { ok: false, reason: 'missing' };
        const recruits = Object.values(s.peasants).filter((p) => p.soldier && p.jobId === b.id).length;
        if (recruits >= BALANCE.military.soldiersPerBarracks) return { ok: false, reason: 'barracksFull' };
        if (!canAfford(s, BALANCE.military.recruitCost)) return { ok: false, reason: 'cost' };
        const free = Object.values(s.peasants).find((p) => p.jobId === null && !p.soldier && (p.task === 'idle' || p.task === 'arriving'));
        if (!free) return { ok: false, reason: 'noPeasant' };
        pay(s, BALANCE.military.recruitCost);
        free.soldier = true;
        free.jobId = b.id; // the barracks he serves; not a workplace
        free.task = 'wait';
        free.timer = 1;
        return { ok: true, id: free.id };
      }
      case 'setFallow': {
        const b = s.buildings[cmd.id];
        if (!b || b.type !== 'wheat_farm') return { ok: false, reason: 'missing' };
        b.fallow = cmd.fallow;
        b.progress = 0;
        return { ok: true };
      }
      case 'setTithe':
        s.dues.tithe = cmd.pay;
        return { ok: true };
      case 'chooseEvent':
        return chooseEvent(this, cmd.choice) ? { ok: true } : { ok: false, reason: 'cost' };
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
    if (!this.keepsDoorsReachable(def.w, def.h, x, y, di)) return { ok: false, reason: 'blocksPath' };
    if (!ignoreCost && !canAfford(this.state, BALANCE.cost[type])) return { ok: false, reason: 'cost' };
    return { ok: true };
  }

  private fill: Uint32Array | null = null;
  private fillGen = 0;
  private fillQueue: Int32Array | null = null;

  /**
   * True when, with the footprint blocked, every existing door and the new door stay reachable
   * from the campfire (4-connected flood fill, a few µs on 64x64).
   */
  private keepsDoorsReachable(w: number, h: number, x: number, y: number, newDoor: number): boolean {
    const fire = this.campfire();
    if (!fire) return true;
    const g = this.grid;
    const n = g.w * g.h;
    this.fill ??= new Uint32Array(n);
    this.fillQueue ??= new Int32Array(n);
    const seen = this.fill;
    const q = this.fillQueue;
    const gen = ++this.fillGen;
    const inFoot = (i: number) => {
      const tx = i % g.w;
      const ty = (i - tx) / g.w;
      return tx >= x && tx < x + w && ty >= y && ty < y + h;
    };
    const start = g.idx(fire.x, fire.y + 1);
    let head = 0;
    let tail = 0;
    q[tail++] = start;
    seen[start] = gen;
    while (head < tail) {
      const c = q[head++];
      const cx = c % g.w;
      const cy = (c - cx) / g.w;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
        const ni = ny * g.w + nx;
        if (seen[ni] === gen || g.blocked[ni] || inFoot(ni)) continue;
        seen[ni] = gen;
        q[tail++] = ni;
      }
    }
    if (seen[newDoor] !== gen) return false;
    for (const b of Object.values(this.state.buildings)) {
      if (b.type === 'campfire') continue;
      if (seen[buildingDoorIndex(this.state, b)] !== gen) return false;
    }
    return true;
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
    if (type === 'wheat_farm') b.fertility = BALANCE.fields.start;
    s.buildings[b.id] = b;
    // Nobody stays inside a new building: peasants on its footprint step out to its door.
    const def = BUILDINGS[type];
    const door = doorTile(def, x, y);
    for (const p of Object.values(s.peasants)) {
      if (p.x >= x && p.x < x + def.w && p.y >= y && p.y < y + def.h) {
        p.x = door.x + 0.5;
        p.y = door.y + 0.5;
      }
    }
    const tiles: number[] = [];
    for (let ty = y; ty < y + def.h; ty++) for (let tx = x; tx < x + def.w; tx++) tiles.push(ty * s.map.w + tx);
    this.mapChanged(tiles);
    return b;
  }

  removeBuilding(b: Building): void {
    releaseWorker(this, b);
    for (const p of Object.values(this.state.peasants)) if (p.soldier && p.jobId === b.id) dismissSoldier(this, p);
    delete this.state.buildings[b.id];
    // Freed tiles never break existing routes, so nobody needs a new one.
    this.mapChanged([]);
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

  /**
   * Walkability changed: rebuild the grid and drop cached routes. Walkers whose remaining route crosses
   * a newly blocked tile get a new route (`blocked` undefined = check everyone, e.g. terrain edits in tests).
   */
  mapChanged(blocked?: number[]): void {
    this.state.mapVersion++;
    this.grid.rebuild(this.state);
    this.pf.invalidate();
    const hit = blocked ? new Set(blocked) : null;
    for (const p of Object.values(this.state.peasants)) {
      if (p.pathPos >= p.path.length) continue;
      const goal = p.path[p.path.length - 1];
      if (hit) {
        let crosses = false;
        for (let k = p.pathPos; k < p.path.length - 1 && !crosses; k++) crosses = hit.has(p.path[k]);
        if (!crosses) continue;
      }
      const route = this.pf.find(this.tileOf(p), goal);
      if (route) {
        p.path = route;
        p.pathPos = 0;
      } else if (p.task === 'leaving') {
        const exit = edgeTile(this);
        if (exit < 0 || !walkTo(this, p, exit, 'leaving', null)) {
          delete this.state.peasants[p.id];
          this.state.stats.left++;
        }
      } else if (p.jobId !== null) {
        wait(p); // keeps the job, retries from where he stands
      } else {
        sendToCampfire(this, p);
      }
    }
  }

  tileOf(p: Peasant): number {
    return Math.floor(p.y) * this.state.map.w + Math.floor(p.x);
  }

  soldiers(): Peasant[] {
    return Object.values(this.state.peasants).filter((p) => p.soldier && p.task !== 'leaving');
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
