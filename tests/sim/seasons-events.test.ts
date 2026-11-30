import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { EVENTS } from '../../src/config/events';
import { S } from '../../src/config/strings.cs';
import { T } from '../../src/config/terrain';
import { totals } from '../../src/sim/logistics';
import { startCenter } from '../../src/sim/mapgen';
import { Simulation } from '../../src/sim/sim';
import { calendar, outputMultiplier } from '../../src/sim/systems/seasons';
import { computeFactors } from '../../src/sim/systems/popularity';
import { build, flatSim, paint, rich, stock } from './helpers';

const C = startCenter(64);
const SEASON = BALANCE.seasons.lengthTicks;

describe('seasons', () => {
  it('cycles spring, summer, autumn, winter and counts years', () => {
    expect(calendar(0)).toMatchObject({ season: 0, year: 1 });
    expect(calendar(SEASON).season).toBe(1);
    expect(calendar(SEASON * 3).season).toBe(3);
    expect(calendar(SEASON * 4)).toMatchObject({ season: 0, year: 2 });
  });

  it('fields do not produce in winter and give more in autumn', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    sim.state.tick = SEASON * 3; // winter
    expect(outputMultiplier(sim, 'wheat_farm')).toBe(0);
    const before = sim.state.stats.produced.wheat ?? 0;
    sim.run(SEASON - 10);
    expect(sim.state.stats.produced.wheat ?? 0).toBe(before);
    sim.state.tick = SEASON * 2; // autumn
    expect(outputMultiplier(sim, 'wheat_farm')).toBeGreaterThan(1);
  });

  it('winter burns firewood; without wood people are cold', () => {
    const sim = flatSim();
    const sp = Object.values(sim.state.buildings).find((b) => b.type === 'stockpile')!;
    sp.store.wood = 10;
    sim.state.tick = SEASON * 3 - 1;
    sim.run(BALANCE.food.periodTicks + 1);
    expect(stock(sim, 'stockpile').wood).toBe(9); // keep = 1 house
    sp.store.wood = 0;
    sim.run(BALANCE.food.periodTicks);
    expect(sim.state.cold).toBe(true);
    expect(computeFactors(sim).cold).toBe(BALANCE.seasons.coldEffect);
  });
});

describe('events', () => {
  it('every event has Czech texts for its title and all choices', () => {
    for (const e of EVENTS) {
      const t = S.event[e.id];
      expect(t?.title).toBeTruthy();
      for (const c of e.choices) {
        expect(t.choices[c.id]).toBeTruthy();
        expect(t.result[c.id]).toBeTruthy();
      }
    }
  });

  it('an event fires from the seeded roll and stays open until a choice', () => {
    const sim = Simulation.create(5);
    sim.run(BALANCE.events.firstAfterTicks + BALANCE.events.checkTicks * 6);
    expect(sim.state.events.active).not.toBeNull();
    const open = sim.state.events.active;
    sim.run(BALANCE.events.checkTicks * 2);
    expect(sim.state.events.active).toBe(open);
  });

  it('choices apply resources, popularity and yield modifiers that expire', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.active = 'goat_well';
    const gold = sim.state.gold;
    expect(sim.dispatch({ type: 'chooseEvent', choice: 'rescue' }).ok).toBe(true);
    expect(sim.state.gold).toBe(gold - 5);
    expect(sim.state.events.active).toBeNull();
    expect(computeFactors(sim).events).toBe(1);
    sim.state.events.next = 1e9;
    sim.run(BALANCE.popularity.periodTicks * 5);
    expect(computeFactors(sim).events).toBe(0);

    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    sim.state.tick = SEASON + 10; // summer
    sim.state.events.active = 'rainy_summer';
    sim.dispatch({ type: 'chooseEvent', choice: 'endure' });
    expect(outputMultiplier(sim, 'wheat_farm')).toBe(0.5);
    sim.run(SEASON);
    expect(outputMultiplier(sim, 'wheat_farm')).toBeGreaterThan(1); // autumn, modifier gone
  });

  it('a choice that cannot be paid is refused', () => {
    const sim = flatSim();
    sim.state.gold = 10;
    sim.state.events.active = 'relic_seller';
    expect(sim.dispatch({ type: 'chooseEvent', choice: 'buy' }).ok).toBe(false);
    expect(sim.state.events.active).toBe('relic_seller');
    expect(sim.dispatch({ type: 'chooseEvent', choice: 'chase' }).ok).toBe(true);
    expect(totals(sim.state).gold).toBe(10);
  });

  it('stays deterministic through save and load with events and seasons', () => {
    const a = Simulation.create(21);
    a.run(SEASON * 2);
    if (a.state.events.active) a.dispatch({ type: 'chooseEvent', choice: S && Object.keys(S.event[a.state.events.active].choices).at(-1)! });
    const b = Simulation.fromJSON(a.toJSON());
    a.run(SEASON * 2);
    b.run(SEASON * 2);
    expect(b.toJSON()).toBe(a.toJSON());
  });
});
