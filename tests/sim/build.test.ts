import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { T } from '../../src/config/terrain';
import { totals } from '../../src/sim/logistics';
import { build, flatSim, paint, rich } from './helpers';

describe('building from config', () => {
  it('places a building, pays its cost and blocks the tiles', () => {
    const sim = flatSim();
    const before = totals(sim.state).wood!;
    const id = build(sim, 'hovel', 10, 10);
    expect(totals(sim.state).wood).toBe(before - BALANCE.cost.hovel.wood!);
    expect(sim.grid.occ[sim.grid.idx(10, 10)]).toBe(id);
    expect(sim.housing()).toBe(BALANCE.housing.keep + BALANCE.housing.hovel);
  });

  it('rejects occupied tiles, blocked doors, water and missing money', () => {
    const sim = flatSim();
    build(sim, 'hovel', 10, 10);
    expect(sim.canPlace('hovel', 10, 10)).toEqual({ ok: false, reason: 'occupied' });
    // The hovel's door is (10, 11): nothing may be built on it.
    expect(sim.canPlace('hovel', 10, 11)).toEqual({ ok: false, reason: 'door' });
    paint(sim, T.water, 20, 20, 3, 3);
    expect(sim.canPlace('granary', 20, 20)).toEqual({ ok: false, reason: 'terrain' });
    sim.state.gold = 0;
    expect(sim.canPlace('mill', 5, 5)).toEqual({ ok: false, reason: 'cost' });
  });

  it('enforces terrain rules: fields on fertile soil, quarry on rock, woodcutter near forest', () => {
    const sim = flatSim();
    rich(sim);
    expect(sim.canPlace('wheat_farm', 5, 5)).toEqual({ ok: false, reason: 'terrain' });
    paint(sim, T.fertile, 5, 5, 3, 3);
    expect(sim.canPlace('wheat_farm', 5, 5).ok).toBe(true);
    expect(sim.canPlace('quarry', 10, 5)).toEqual({ ok: false, reason: 'needsTerrain' });
    paint(sim, T.rock, 10, 5, 2, 1);
    expect(sim.canPlace('quarry', 10, 5).ok).toBe(true);
    expect(sim.canPlace('woodcutter', 50, 50)).toEqual({ ok: false, reason: 'needsTerrain' });
    paint(sim, T.forest, 54, 50, 2, 2);
    expect(sim.canPlace('woodcutter', 50, 50).ok).toBe(true);
  });

  it('demolition refunds half and protects start buildings', () => {
    const sim = flatSim();
    const id = build(sim, 'granary', 10, 10);
    const wood = totals(sim.state).wood!;
    expect(sim.dispatch({ type: 'demolish', id }).ok).toBe(true);
    expect(totals(sim.state).wood).toBe(wood + Math.floor(BALANCE.cost.granary.wood! * BALANCE.demolishRefund));
    expect(sim.grid.occ[sim.grid.idx(10, 10)]).toBe(-1);
    const keep = Object.values(sim.state.buildings).find((b) => b.type === 'keep')!;
    expect(sim.dispatch({ type: 'demolish', id: keep.id }).ok).toBe(false);
  });
});
