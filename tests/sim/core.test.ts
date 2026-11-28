import { describe, expect, it } from 'vitest';
import { T } from '../../src/config/terrain';
import { Grid } from '../../src/sim/grid';
import { generateMap, startCenter } from '../../src/sim/mapgen';
import { Pathfinder } from '../../src/sim/pathfinding';
import { createRng, nextFloat } from '../../src/sim/rng';
import { Simulation } from '../../src/sim/sim';
import { flatSim, paint } from './helpers';

describe('rng', () => {
  it('is deterministic per seed and serializable', () => {
    const a = createRng(42);
    const b = createRng(42);
    nextFloat(a);
    const copy = JSON.parse(JSON.stringify(a));
    expect(nextFloat(a)).toBe(nextFloat(copy));
    nextFloat(b);
    nextFloat(b);
    expect(nextFloat(a)).toBe(nextFloat(b));
  });
});

describe('mapgen', () => {
  it('builds a 64x64 map with all terrain types and a clear start', () => {
    const m = generateMap(7);
    expect(m.terrain.length).toBe(64 * 64);
    for (const t of [T.grass, T.forest, T.rock, T.fertile]) expect(m.terrain).toContain(t);
    const c = startCenter(64);
    expect(m.terrain[c.y * 64 + c.x]).toBe(T.grass);
    expect(generateMap(7)).toEqual(m);
    expect(generateMap(8)).not.toEqual(m);
  });
});

describe('pathfinding', () => {
  it('routes around buildings and caches routes', () => {
    const sim = flatSim();
    const grid = new Grid(sim.state);
    const pf = new Pathfinder(grid);
    const keep = Object.values(sim.state.buildings).find((b) => b.type === 'keep')!;
    const from = (keep.y + 1) * 64 + keep.x - 1;
    const to = (keep.y + 1) * 64 + keep.x + 3;
    const path = pf.find(from, to)!;
    expect(path).not.toBeNull();
    expect(path.at(-1)).toBe(to);
    for (const i of path) expect(grid.blocked[i] === 0 || i === to).toBe(true);
    expect(path.length).toBeGreaterThan(4);
    pf.find(from, to);
    expect(pf.stats.hits).toBe(1);
  });

  it('returns null when the goal is walled off by water', () => {
    const sim = flatSim();
    paint(sim, T.water, 0, 10, 64, 1);
    const pf = new Pathfinder(new Grid(sim.state));
    expect(pf.find(5 * 64 + 5, 20 * 64 + 5)).toBeNull();
  });
});

describe('serialization', () => {
  it('round-trips mid game and stays deterministic', () => {
    const a = Simulation.create(3);
    a.dispatch({ type: 'setTax', level: 2 });
    a.run(500);
    const b = Simulation.fromJSON(a.toJSON());
    a.run(1500);
    b.run(1500);
    expect(b.toJSON()).toBe(a.toJSON());
  });
});
