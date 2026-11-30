import { BALANCE } from '../../src/config/balance';
import type { BuildingId } from '../../src/config/buildings';
import { T } from '../../src/config/terrain';
import { Simulation } from '../../src/sim/sim';

/** A sim on an all-grass map with the standard start buildings. */
export function flatSim(seed = 1): Simulation {
  const sim = Simulation.create(seed);
  const m = sim.state.map;
  m.terrain.fill(T.grass);
  m.logs.fill(0);
  sim.mapChanged();
  // Sandbox: no random sickness, fire or bandits, so economy tests stay deterministic in what they measure.
  sim.state.hazards = false;
  return sim;
}

export function paint(sim: Simulation, terrain: number, x0: number, y0: number, w: number, h: number): void {
  const m = sim.state.map;
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      m.terrain[y * m.w + x] = terrain;
      m.logs[y * m.w + x] = terrain === T.forest ? BALANCE.map.logsPerTree : 0;
    }
  sim.mapChanged();
}

export function build(sim: Simulation, type: BuildingId, x: number, y: number): number {
  const r = sim.dispatch({ type: 'build', building: type, x, y });
  if (!r.ok) throw new Error(`build ${type} at ${x},${y} failed: ${r.reason}`);
  return r.id!;
}

/** Plenty of wood, stone and gold so tests are not limited by costs. */
export function rich(sim: Simulation): void {
  const sp = Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!;
  sp.store.wood = 150;
  sp.store.stone = 50;
  sim.state.gold = 5000;
}

export function stock(sim: Simulation, type: BuildingId): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of Object.values(sim.state.buildings)) {
    if (b.type !== type) continue;
    for (const [k, v] of Object.entries(b.store)) out[k] = (out[k] ?? 0) + (v ?? 0);
  }
  return out;
}
