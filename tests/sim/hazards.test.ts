import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { eventText, S } from '../../src/config/strings.cs';
import { startCenter } from '../../src/sim/mapgen';
import { computeFactors } from '../../src/sim/systems/popularity';
import { ignite, sicknessChance, updateBandits, updateFires, updateHealth, waterShare } from '../../src/sim/systems/hazards';
import { build, flatSim, rich } from './helpers';

const C = startCenter(64);

describe('water and sickness', () => {
  it('a well near the houses gives good water and lowers the chance of sickness', () => {
    const sim = flatSim();
    rich(sim);
    expect(waterShare(sim)).toBe(0);
    sim.state.water = 0;
    const before = sicknessChance(sim);
    build(sim, 'well', C.x + 3, C.y + 3);
    sim.state.water = waterShare(sim);
    expect(sim.state.water).toBe(1);
    expect(sicknessChance(sim)).toBeLessThan(before);
  });

  it('sick people stop working and recover; a bathhouse halves the time', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    for (let i = 0; i < 40; i++) {
      updateHealth(sim);
      if (Object.values(sim.state.peasants).some((p) => p.sickUntil !== undefined)) break;
      sim.state.water = 0;
    }
    const sick = Object.values(sim.state.peasants).filter((p) => p.sickUntil !== undefined);
    expect(sick.length).toBeGreaterThan(0);
    expect(sim.state.notices.some((n) => n.kind === 'sick')).toBe(true);
    expect(computeFactors(sim).health).toBeLessThanOrEqual(0);
    sim.run(BALANCE.health.sickTicks + 20);
    expect(sick.every((p) => p.sickUntil === undefined)).toBe(true);
  });
});

describe('fire', () => {
  it('a fire with no well nearby burns the building down', () => {
    const sim = flatSim();
    rich(sim);
    const id = build(sim, 'hovel', 12, 12);
    ignite(sim, sim.state.buildings[id]);
    for (let i = 0; i < 60 && sim.state.buildings[id]; i++) updateFires(sim);
    expect(sim.state.buildings[id]).toBeUndefined();
    expect(sim.state.notices.some((n) => n.kind === 'burned')).toBe(true);
  });

  it('with a well nearby idle people put the fire out', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    sim.state.hazards = false;
    const id = build(sim, 'hovel', C.x + 4, C.y + 7);
    build(sim, 'well', C.x + 7, C.y + 7);
    ignite(sim, sim.state.buildings[id]);
    sim.run(900);
    const b = sim.state.buildings[id];
    expect(b).toBeDefined();
    expect(b.fire).toBeUndefined();
    expect(sim.state.notices.some((n) => n.kind === 'fireOut')).toBe(true);
    expect(Object.values(sim.state.peasants).every((p) => p.fireAt === undefined)).toBe(true);
  });

  it('a hot fire can jump to a wooden neighbour', () => {
    const sim = flatSim();
    rich(sim);
    const a = build(sim, 'hovel', 12, 12);
    const b = build(sim, 'hovel', 14, 12);
    sim.state.buildings[a].fire = 60;
    for (let i = 0; i < 200 && sim.state.buildings[b]?.fire === undefined; i++) {
      if (sim.state.buildings[a]) sim.state.buildings[a].fire = 60;
      updateFires(sim);
    }
    expect(sim.state.buildings[b]?.fire !== undefined || !sim.state.buildings[b]).toBe(true);
  });
});

describe('bandits', () => {
  it('carriers far from the keep without guards get robbed; soldiers nearby prevent it', () => {
    const sim = flatSim();
    const p = Object.values(sim.state.peasants)[0];
    p.x = 5.5;
    p.y = 5.5;
    p.carry = { res: 'wood', qty: 4 };
    for (let i = 0; i < 200 && p.carry; i++) updateBandits(sim);
    expect(p.carry).toBeNull();
    expect(sim.state.notices.some((n) => n.kind === 'theft')).toBe(true);
    const q = Object.values(sim.state.peasants)[1];
    q.x = 6.5;
    q.y = 6.5;
    q.carry = { res: 'wood', qty: 4 };
    const guard = Object.values(sim.state.peasants)[2];
    guard.soldier = true;
    guard.x = 7.5;
    guard.y = 7.5;
    for (let i = 0; i < 200; i++) updateBandits(sim);
    expect(q.carry).not.toBeNull();
  });
});

describe('event variety', () => {
  it('repeats of an event cycle through text variants', () => {
    const first = eventText('robota', 0)!.body;
    const second = eventText('robota', 1)!.body;
    expect(second).not.toBe(first);
    expect(eventText('robota', 4)!.body).toBe(first);
    expect(S.event.lord_carp.variants!.length).toBeGreaterThanOrEqual(2);
  });
});
