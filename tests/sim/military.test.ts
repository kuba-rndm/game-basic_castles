import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { computeFactors } from '../../src/sim/systems/popularity';
import { build, flatSim, rich } from './helpers';

function withBarracks() {
  const sim = flatSim();
  rich(sim);
  const id = build(sim, 'barracks', 20, 20);
  return { sim, id };
}

describe('soldiers', () => {
  it('recruiting turns a free peasant into a soldier for gold', () => {
    const { sim, id } = withBarracks();
    const gold = sim.state.gold;
    const r = sim.dispatch({ type: 'recruit', barracksId: id });
    expect(r.ok).toBe(true);
    expect(sim.soldiers().length).toBe(1);
    expect(sim.state.gold).toBe(gold - BALANCE.military.recruitCost.gold!);
    sim.run(200);
    const s = sim.soldiers()[0];
    expect(['patrol', 'wait']).toContain(s.task);
    expect(s.carry).toBeNull();
  });

  it('a barracks holds a limited number and needs free people', () => {
    const { sim, id } = withBarracks();
    for (let i = 0; i < BALANCE.military.soldiersPerBarracks; i++) expect(sim.dispatch({ type: 'recruit', barracksId: id }).ok).toBe(true);
    expect(sim.dispatch({ type: 'recruit', barracksId: id })).toEqual({ ok: false, reason: 'barracksFull' });
    const id2 = build(sim, 'barracks', 26, 20);
    for (const p of Object.values(sim.state.peasants)) if (!p.soldier) p.jobId = 999;
    expect(sim.dispatch({ type: 'recruit', barracksId: id2 })).toEqual({ ok: false, reason: 'noPeasant' });
  });

  it('soldiers raise safety and cost upkeep; unpaid soldiers leave the service', () => {
    const { sim, id } = withBarracks();
    for (let i = 0; i < 3; i++) sim.dispatch({ type: 'recruit', barracksId: id });
    expect(computeFactors(sim).safety).toBe(1);
    const gold = sim.state.gold;
    sim.run(BALANCE.popularity.periodTicks);
    expect(sim.state.gold).toBeCloseTo(gold - 3 * BALANCE.military.upkeep, 5);
    sim.state.gold = 0;
    sim.run(BALANCE.popularity.periodTicks);
    expect(sim.soldiers().length).toBe(2);
  });

  it('soldiers never take jobs and demolishing the barracks sends them home', () => {
    const { sim, id } = withBarracks();
    sim.dispatch({ type: 'recruit', barracksId: id });
    const s = sim.soldiers()[0];
    const orchard = build(sim, 'orchard', 40, 30);
    sim.run(5);
    expect(sim.state.buildings[orchard].workerId).not.toBe(s.id);
    sim.dispatch({ type: 'demolish', id });
    expect(s.soldier).toBe(false);
    expect(s.jobId).toBeNull();
  });
});
