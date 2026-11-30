// Regression tests for the code audit of 29. 11. 2026.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { T } from '../../src/config/terrain';
import { buildingDoorIndex } from '../../src/sim/grid';
import { inputBufferMax, totals } from '../../src/sim/logistics';
import { startCenter } from '../../src/sim/mapgen';
import { Simulation } from '../../src/sim/sim';
import { computeFactors, updatePopularity } from '../../src/sim/systems/popularity';
import { build, flatSim, paint, rich, stock } from './helpers';

const C = startCenter(64);

describe('audit fixes', () => {
  it('H1: a worker cut off by a map change keeps his job and resumes', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.forest, C.x - 13, C.y - 2, 2, 5);
    const wc = build(sim, 'woodcutter', C.x - 10, C.y - 1);
    sim.run(300);
    paint(sim, T.water, 0, C.y + 3, 64, 1); // may cut routes
    paint(sim, T.water, C.x - 8, 0, 1, 64);
    paint(sim, T.grass, C.x - 8, 0, 1, 64);
    paint(sim, T.grass, 0, C.y + 3, 64, 1);
    const worker = sim.state.peasants[sim.state.buildings[wc].workerId!];
    expect(worker.jobId).toBe(wc);
    const before = stock(sim, 'stockpile').wood;
    sim.run(3000);
    expect(stock(sim, 'stockpile').wood).toBeGreaterThan(before);
  });

  it('H2: a building may not seal off a door', () => {
    const sim = flatSim();
    rich(sim);
    const sp = Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!;
    const d = buildingDoorIndex(sim.state, sp);
    const dx = d % 64;
    const dy = Math.floor(d / 64);
    build(sim, 'hovel', dx - 1, dy);
    build(sim, 'hovel', dx + 1, dy);
    expect(sim.canPlace('hovel', dx, dy + 1)).toEqual({ ok: false, reason: 'blocksPath' });
  });

  it('H3: peasants inside a new footprint step out and the next free one takes the job', () => {
    const sim = flatSim();
    rich(sim);
    const p = Object.values(sim.state.peasants)[0];
    p.x = 10.5;
    p.y = 10.5;
    build(sim, 'stockpile', 9, 9);
    expect(sim.grid.blocked[Math.floor(p.y) * 64 + Math.floor(p.x)]).toBe(0);
    const orchard = build(sim, 'orchard', 16, 9);
    sim.run(5);
    expect(sim.state.buildings[orchard].workerId).not.toBeNull();
  });

  it('M1: the last affordable bribe still raises popularity', () => {
    const sim = flatSim();
    sim.dispatch({ type: 'setTax', level: -3 });
    sim.state.gold = 8 * -BALANCE.tax.goldPerPerson[0] + 0.5;
    updatePopularity(sim);
    expect(sim.state.popularity.factors.tax).toBe(BALANCE.tax.effect[0]);
    expect(computeFactors(sim).tax).toBe(0); // next period it is no longer affordable
  });

  it('M2: a mission reward waits for free storage instead of vanishing', () => {
    const sim = flatSim();
    const sp = Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!;
    sp.store = { wood: BALANCE.storage.stockpileCapacity };
    sim.state.missions.index = 1; // c1_forest: woodcutter + 30 wood, reward 20 stone
    sim.state.events.next = 1e9;
    sim.addBuilding('woodcutter', 5, 5);
    sim.state.stats.produced.wood = 30;
    sim.run(5);
    expect(sim.state.missions.pending.stone).toBe(20);
    sp.store.wood = 0;
    sim.run(5);
    expect(stock(sim, 'stockpile').stone).toBe(20);
    expect(sim.state.missions.pending.stone ?? 0).toBe(0);
  });

  it('M3: demolishing a storage moves its goods to another one', () => {
    const sim = flatSim();
    rich(sim);
    const second = build(sim, 'stockpile', 10, 10);
    sim.state.buildings[second].store = { stone: 30 };
    const stone = totals(sim.state).stone!;
    sim.dispatch({ type: 'demolish', id: second });
    expect(totals(sim.state).stone).toBe(stone);
  });

  it('M4: many farms do not overflow the mill buffer', () => {
    const sim = flatSim();
    rich(sim);
    const mill = build(sim, 'mill', 30, 40);
    for (let i = 0; i < 6; i++) {
      paint(sim, T.fertile, 4 + i * 4, 44, 3, 3);
      build(sim, 'wheat_farm', 4 + i * 4, 44);
    }
    Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!.store.wood = 150;
    for (let i = 0; i < 6; i++) build(sim, 'hovel', 4 + i * 2, 52);
    sim.state.popularity.value = 90;
    let max = 0;
    for (let t = 0; t < 6000; t++) {
      sim.tick();
      max = Math.max(max, sim.state.buildings[mill].store.wheat ?? 0);
    }
    expect(max).toBeLessThanOrEqual(inputBufferMax(sim.state.buildings[mill]));
  });

  it('L4: a fired worker puts his goods into storage', () => {
    const sim = flatSim();
    rich(sim);
    const q = build(sim, 'orchard', 40, 30);
    sim.run(5);
    const w = sim.state.peasants[sim.state.buildings[q].workerId!];
    w.carry = { res: 'apple', qty: 4 };
    const apples = totals(sim.state).apple!;
    sim.dispatch({ type: 'demolish', id: q });
    expect(totals(sim.state).apple).toBe(apples + 4);
  });

  it('stays deterministic through save and load after the fixes', () => {
    const a = Simulation.create(9);
    a.run(800);
    const b = Simulation.fromJSON(a.toJSON());
    a.run(2000);
    b.run(2000);
    expect(b.toJSON()).toBe(a.toJSON());
  });
});
