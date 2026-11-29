import { describe, expect, it } from 'vitest';
import { T } from '../../src/config/terrain';
import { startCenter } from '../../src/sim/mapgen';
import { Simulation } from '../../src/sim/sim';
import { inputBufferMax } from '../../src/sim/logistics';
import { build, flatSim, paint, rich, stock } from './helpers';

const C = startCenter(64);

/** Woodcutter at distance `dx` west of the start stockpile, forest right next to its hut. */
function woodRun(dx: number, ticks: number): number {
  const sim = flatSim();
  rich(sim);
  const x = C.x - 6 - dx;
  const y = C.y - 1;
  paint(sim, T.forest, x - 3, y - 2, 2, 5);
  build(sim, 'woodcutter', x, y);
  const before = stock(sim, 'stockpile').wood;
  sim.run(ticks);
  return stock(sim, 'stockpile').wood - before;
}

describe('production and carrying', () => {
  it('a woodcutter chops trees and carries wood to the stockpile', () => {
    const gained = woodRun(4, 3000);
    expect(gained).toBeGreaterThanOrEqual(8);
    expect(gained % 4).toBe(0);
  });

  it('distance to the stockpile costs output', () => {
    const near = woodRun(3, 4000);
    const far = woodRun(24, 4000);
    expect(near).toBeGreaterThan(far * 1.4);
  });

  it('chopped forest runs out and turns into grass', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.forest, C.x - 12, C.y - 1, 1, 1);
    build(sim, 'woodcutter', C.x - 10, C.y - 1);
    sim.run(3000);
    expect(sim.state.map.terrain[(C.y - 1) * 64 + C.x - 12]).toBe(T.grass);
    expect(sim.dirtyTiles).toContain((C.y - 1) * 64 + C.x - 12);
  });

  it('a hunter brings meat to the granary without using up the forest', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.forest, C.x - 14, C.y + 3, 3, 3);
    const logsBefore = sim.state.map.logs.reduce((a, b) => a + b, 0);
    build(sim, 'hunter_lodge', C.x - 9, C.y + 4);
    const before = stock(sim, 'granary').meat ?? 0;
    sim.run(3000);
    expect(stock(sim, 'granary').meat ?? 0).toBeGreaterThan(before);
    expect(sim.state.map.logs.reduce((a, b) => a + b, 0)).toBe(logsBefore);
    const hunter = Object.values(sim.state.peasants).find((p) => p.jobId !== null && sim.state.buildings[p.jobId].type === 'hunter_lodge');
    expect(hunter).toBeDefined();
  });

  it('a quarry delivers stone', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.rock, C.x - 12, C.y + 2, 2, 2);
    build(sim, 'quarry', C.x - 12, C.y + 2);
    const before = stock(sim, 'stockpile').stone;
    sim.run(2000);
    expect(stock(sim, 'stockpile').stone).toBeGreaterThan(before);
  });

  it('wheat goes to the mill, flour to the bakery and bread to the granary', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    const mill = build(sim, 'mill', C.x + 2, C.y + 6);
    build(sim, 'bakery', C.x - 3, C.y + 6);
    sim.run(6000);
    expect(sim.state.stats.produced.wheat).toBeGreaterThan(0);
    expect(sim.state.stats.produced.flour).toBeGreaterThan(0);
    expect(stock(sim, 'granary').bread).toBeGreaterThan(0);
    // The mill's buffer never overflows; surplus wheat goes to the stockpile instead.
    expect(sim.state.buildings[mill].store.wheat ?? 0).toBeLessThanOrEqual(inputBufferMax(sim.state.buildings[mill]));
  });

  it('a mill without a farm fetches wheat from the stockpile', () => {
    const sim = flatSim();
    rich(sim);
    Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!.store.wheat = 12;
    build(sim, 'mill', C.x + 2, C.y + 6);
    sim.run(1500);
    expect(stock(sim, 'stockpile').wheat).toBeLessThan(12);
    expect((stock(sim, 'stockpile').flour ?? 0) + (sim.state.stats.produced.flour ?? 0)).toBeGreaterThan(0);
  });

  it('an unstaffed workplace waits until someone is free', () => {
    const sim = flatSim();
    rich(sim);
    for (let i = 0; i < 9; i++) build(sim, 'hovel', 5 + i * 2, 5);
    for (let i = 0; i < 9; i++) build(sim, 'orchard', 5 + (i % 5) * 4, 12 + Math.floor(i / 5) * 5);
    sim.run(5);
    const staffed = Object.values(sim.state.buildings).filter((b) => b.type === 'orchard' && b.workerId !== null);
    expect(staffed.length).toBe(8);
  });
});

describe('performance', () => {
  it('ticks 150+ peasants with paths fast enough for 60 FPS at 3x speed', () => {
    const sim = Simulation.create(11);
    const s = sim.state;
    const fire = sim.campfire()!;
    for (let i = 0; i < 150; i++) sim.addPeasant(fire.x + (i % 5) - 2, fire.y + 1 + (i % 2));
    // Send everyone on long walks between random walkable tiles.
    const w = s.map.w;
    let k = 1;
    for (const p of Object.values(s.peasants)) {
      for (let tries = 0; tries < 20; tries++) {
        k = (k * 1103515245 + 12345) & 0x7fffffff;
        const t = k % (w * w);
        if (sim.grid.blocked[t]) continue;
        const route = sim.pf.find(sim.tileOf(p), t);
        if (route) {
          p.path = route;
          p.pathPos = 0;
          p.task = 'arriving';
          break;
        }
      }
    }
    const t0 = performance.now();
    sim.run(600);
    const perTick = (performance.now() - t0) / 600;
    // 3x speed = 30 ticks/s = 0.5 tick per 60 FPS frame; keep a tick well under 2 ms.
    expect(perTick).toBeLessThan(2);
  });
});
