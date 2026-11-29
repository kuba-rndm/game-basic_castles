import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { computeFactors } from '../../src/sim/systems/popularity';
import { build, flatSim, rich, stock } from './helpers';

const granary = (sim: ReturnType<typeof flatSim>) => Object.values(sim.state.buildings).find((b) => b.type === 'granary')!;
const FOOD = BALANCE.food.periodTicks;
const POP = BALANCE.popularity.periodTicks;

describe('food and rations', () => {
  it('eats from the granary according to the ration level', () => {
    const sim = flatSim();
    const g = granary(sim);
    g.store = { apple: 100 };
    sim.dispatch({ type: 'setRations', level: 3 });
    sim.run(FOOD * 4);
    // 8 people * 0.5 per period * 4 periods = 16
    expect(100 - g.store.apple!).toBe(16);
    expect(sim.state.food.effectiveRations).toBe(3);
    expect(computeFactors(sim).rations).toBe(BALANCE.food.rationEffect[3]);
  });

  it('no rations eat nothing and hurt popularity', () => {
    const sim = flatSim();
    granary(sim).store = { apple: 50 };
    sim.dispatch({ type: 'setRations', level: 0 });
    sim.run(FOOD * 2);
    expect(granary(sim).store.apple).toBe(50);
    expect(computeFactors(sim).rations).toBe(BALANCE.food.rationEffect[0]);
  });

  it('an empty granary is a shortage', () => {
    const sim = flatSim();
    granary(sim).store = {};
    sim.run(FOOD);
    expect(sim.state.food.shortage).toBe(true);
    const f = computeFactors(sim);
    expect(f.food).toBe(BALANCE.food.shortageEffect);
    expect(f.rations).toBe(BALANCE.food.rationEffect[0]);
  });

  it('two kinds of food give a variety bonus and both are eaten', () => {
    const sim = flatSim();
    const g = granary(sim);
    g.store = { apple: 30, bread: 30 };
    sim.run(FOOD * 2);
    expect(sim.state.food.eatenTypes.sort()).toEqual(['apple', 'bread']);
    expect(g.store.apple).toBeLessThan(30);
    expect(g.store.bread).toBeLessThan(30);
    expect(computeFactors(sim).variety).toBe(BALANCE.food.varietyPerExtraType);
  });

  it('three kinds of food give a bigger variety bonus', () => {
    const sim = flatSim();
    granary(sim).store = { apple: 30, bread: 30, meat: 30 };
    sim.run(FOOD * 3);
    expect(sim.state.food.eatenTypes.length).toBe(3);
    expect(computeFactors(sim).variety).toBe(2 * BALANCE.food.varietyPerExtraType);
  });
});

describe('taxes and popularity', () => {
  it('high taxes bring gold and lower popularity', () => {
    const sim = flatSim();
    granary(sim).store = { apple: 500 };
    const gold0 = sim.state.gold;
    const pop0 = sim.state.popularity.value;
    sim.dispatch({ type: 'setTax', level: 5 });
    sim.run(POP * 5);
    expect(sim.state.gold).toBeGreaterThan(gold0);
    expect(sim.state.popularity.factors.tax).toBe(BALANCE.tax.effect[5 - BALANCE.tax.min]);
    expect(sim.state.popularity.value).toBeLessThan(pop0);
  });

  it('bribes cost gold and raise popularity; unpaid bribes count as neutral', () => {
    const sim = flatSim();
    granary(sim).store = { apple: 500 };
    sim.dispatch({ type: 'setTax', level: -3 });
    const gold0 = sim.state.gold;
    sim.run(POP * 3);
    expect(sim.state.gold).toBeLessThan(gold0);
    expect(sim.state.popularity.factors.tax).toBeGreaterThan(0);
    sim.state.gold = 0;
    sim.run(POP);
    expect(sim.state.popularity.factors.tax).toBe(0);
  });

  it('popularity breakdown sums to the trend and value stays within 0..100', () => {
    const sim = flatSim();
    granary(sim).store = {};
    sim.dispatch({ type: 'setTax', level: 5 });
    sim.run(POP * 300);
    const f = sim.state.popularity.factors;
    expect(Object.values(f).reduce((a, b) => a + b, 0)).toBe(sim.state.popularity.trend);
    expect(sim.state.popularity.value).toBeGreaterThanOrEqual(0);
  });
});

describe('population', () => {
  it('people arrive when popular, up to the housing limit', () => {
    const sim = flatSim();
    rich(sim);
    granary(sim).store = { apple: 250 };
    build(sim, 'hovel', 20, 20);
    build(sim, 'hovel', 22, 20);
    sim.state.popularity.value = 90;
    sim.run(POP * 40);
    expect(sim.state.stats.arrived).toBeGreaterThan(0);
    expect(sim.population()).toBeLessThanOrEqual(sim.housing());
    expect(sim.population()).toBe(sim.housing());
  });

  it('people leave when unpopular', () => {
    const sim = flatSim();
    granary(sim).store = {};
    sim.state.popularity.value = 30;
    sim.run(POP * 20);
    expect(sim.state.stats.left).toBeGreaterThan(0);
    expect(sim.population()).toBeLessThan(8);
  });

  it('overcrowding counts people above housing', () => {
    const sim = flatSim();
    const fire = sim.campfire()!;
    for (let i = 0; i < 4; i++) sim.addPeasant(fire.x, fire.y + 1);
    expect(computeFactors(sim).overcrowding).toBe(-Math.floor(4 * BALANCE.popularity.overcrowdingPerPerson));
  });

  it('a full start economy keeps people fed with orchards', () => {
    const sim = flatSim();
    rich(sim);
    build(sim, 'orchard', 40, 30);
    build(sim, 'orchard', 40, 35);
    sim.run(FOOD * 20);
    expect(sim.state.stats.produced.apple).toBeGreaterThan(0);
    expect(stock(sim, 'granary').apple).toBeGreaterThan(0);
  });
});
