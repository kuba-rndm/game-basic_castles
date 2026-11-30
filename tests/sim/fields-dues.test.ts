import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { T } from '../../src/config/terrain';
import { startCenter } from '../../src/sim/mapgen';
import { calendar } from '../../src/sim/systems/seasons';
import { computeFactors } from '../../src/sim/systems/popularity';
import { build, flatSim, paint, rich, stock } from './helpers';

const C = startCenter(64);
const SEASON = BALANCE.seasons.lengthTicks;

function farmSim() {
  const sim = flatSim();
  rich(sim);
  paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
  const id = build(sim, 'wheat_farm', C.x + 6, C.y + 5);
  sim.state.tick = SEASON; // summer
  sim.state.events.next = 1e9;
  return { sim, id };
}

describe('three-field rotation', () => {
  it('harvests tire the field and lower its output', () => {
    const { sim, id } = farmSim();
    const b = sim.state.buildings[id];
    expect(b.fertility).toBe(1);
    sim.run(SEASON - 20);
    expect(b.fertility!).toBeLessThan(1);
    expect(b.fertility!).toBeGreaterThanOrEqual(BALANCE.fields.min);
  });

  it('a fallow field produces nothing and regains fertility', () => {
    const { sim, id } = farmSim();
    const b = sim.state.buildings[id];
    b.fertility = 0.5;
    sim.dispatch({ type: 'setFallow', id, fallow: true });
    const wheat = sim.state.stats.produced.wheat ?? 0;
    sim.run(BALANCE.food.periodTicks * 4);
    expect(sim.state.stats.produced.wheat ?? 0).toBe(wheat);
    expect(b.fertility).toBeCloseTo(0.5 + 4 * BALANCE.fields.regainPerPeriod, 5);
  });
});

describe('dues', () => {
  it('the tithe takes a tenth of food at the end of autumn and pleases the church', () => {
    const sim = flatSim();
    sim.state.events.next = 1e9;
    const g = Object.values(sim.state.buildings).find((b) => b.type === 'granary')!;
    g.store = { apple: 100 };
    sim.state.tick = SEASON * 3 - 1;
    sim.dispatch({ type: 'setRations', level: 0 });
    sim.run(1);
    expect(calendar(sim.state.tick).season).toBe(3);
    expect(stock(sim, 'granary').apple).toBe(90);
    expect(computeFactors(sim).church).toBe(BALANCE.dues.tithePaid);
  });

  it('refusing the tithe angers the church', () => {
    const sim = flatSim();
    sim.dispatch({ type: 'setTithe', pay: false });
    sim.state.tick = SEASON * 3 - 1;
    sim.run(1);
    expect(computeFactors(sim).church).toBe(BALANCE.dues.titheRefused);
  });

  it('royal tax arrives every summer as a scheduled event', () => {
    const sim = flatSim();
    sim.state.events.next = 1e9;
    sim.state.tick = SEASON;
    sim.run(SEASON * 0.2);
    expect(sim.state.events.active).toBe('royal_tax');
    const gold = sim.state.gold;
    sim.dispatch({ type: 'chooseEvent', choice: 'pay' });
    expect(sim.state.gold).toBe(gold - 60);
    sim.run(SEASON * 0.5);
    expect(sim.state.events.active).toBeNull(); // only once a year
  });

  it('robota takes people away from their work for a while, then they return', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    const orchard = build(sim, 'orchard', 40, 30);
    sim.run(50);
    const workerId = sim.state.buildings[orchard].workerId!;
    sim.state.tick = SEASON * 4 + 1; // spring of year 2
    sim.run(SEASON * 0.2);
    expect(sim.state.events.active).toBe('robota');
    sim.dispatch({ type: 'chooseEvent', choice: 'send' });
    const away = Object.values(sim.state.peasants).filter((p) => p.awayUntil !== undefined);
    expect(away.length).toBe(BALANCE.dues.robotaPeople);
    sim.run(100);
    expect(away.every((p) => p.task === 'robota')).toBe(true);
    sim.run(BALANCE.dues.robotaTicks);
    expect(away.every((p) => p.awayUntil === undefined && p.task !== 'robota')).toBe(true);
    expect(sim.state.peasants[workerId].jobId).toBe(orchard);
  });
});
