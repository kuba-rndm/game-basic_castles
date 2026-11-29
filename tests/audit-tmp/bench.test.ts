import { it } from 'vitest';
import { T } from '../../src/config/terrain';
import type { BuildingId } from '../../src/config/buildings';
import { Simulation } from '../../src/sim/sim';
import { sendToCampfire } from '../../src/sim/systems/workers';
import { flatSim, paint } from '../sim/helpers';

function place(sim: Simulation, type: BuildingId, x0: number, y0: number, x1: number, y1: number): boolean {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (sim.canPlace(type, x, y, true).ok) { sim.addBuilding(type, x, y); return true; }
  }
  return false;
}

export function setup(nPeas: number, seed = 1): Simulation {
  const sim = flatSim(seed);
  paint(sim, T.forest, 2, 2, 14, 20);
  paint(sim, T.rock, 48, 2, 10, 8);
  paint(sim, T.fertile, 40, 42, 20, 20);
  paint(sim, T.water, 20, 50, 10, 6);
  sim.state.gold = 1e6;
  const plan: [BuildingId, number, number, number, number, number][] = [
    ['woodcutter', 6, 16, 2, 22, 30],
    ['hunter_lodge', 2, 16, 2, 22, 30],
    ['quarry', 3, 46, 2, 60, 14],
    ['orchard', 3, 20, 10, 45, 28],
    ['wheat_farm', 4, 40, 42, 60, 60],
    ['mill', 2, 30, 40, 40, 50],
    ['bakery', 2, 30, 40, 40, 50],
    ['stockpile', 2, 20, 36, 40, 48],
    ['granary', 2, 36, 20, 46, 30],
    ['hovel', Math.ceil(Math.max(0, nPeas - 8) / 6), 10, 36, 30, 62],
  ];
  for (const [t, n, ...r] of plan) for (let k = 0; k < n; k++) if (!place(sim, t, r[0], r[1], r[2], r[3])) console.log('fail', t);
  // fill granary with food so people stay
  for (const b of Object.values(sim.state.buildings)) if (b.type === 'granary') { b.store.apple = 200; }
  const fire = sim.campfire()!;
  for (let i = sim.population(); i < nPeas; i++) {
    const p = sim.addPeasant(fire.x + (i % 5) - 2, fire.y + 2);
    sendToCampfire(sim, p);
  }
  return sim;
}

function bench(n: number, ticks: number) {
  const sim = setup(n);
  const nb = Object.keys(sim.state.buildings).length;
  const json0 = sim.toJSON().length;
  sim.run(200);
  const times: number[] = [];
  const g = globalThis as any;
  const m0 = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  for (let i = 0; i < ticks; i++) {
    const a = performance.now();
    sim.tick();
    times.push(performance.now() - a);
  }
  const total = performance.now() - t0;
  times.sort((a, b) => a - b);
  const pf = (sim.pf as any);
  const json = sim.toJSON();
  const peas = Object.values(sim.state.peasants);
  const paths = peas.reduce((s, p) => s + p.path.length, 0);
  console.log(JSON.stringify({
    peasants: n, livePeas: peas.length, buildings: nb, ticks,
    msPerTick: +(total / ticks).toFixed(4), p50: +times[Math.floor(ticks / 2)].toFixed(4),
    p99: +times[Math.floor(ticks * 0.99)].toFixed(4), max: +times[ticks - 1].toFixed(3),
    msPerFrameAt3x60fps: +((total / ticks) * 0.5).toFixed(4),
    searches: pf.stats.searches, hits: pf.stats.hits, cacheSize: pf.cache.size,
    jsonStart: json0, jsonEnd: json.length, pathTilesInJson: paths,
    workers: peas.filter((p) => p.jobId !== null).length,
    tasks: peas.reduce((o: any, p) => ((o[p.task] = (o[p.task] ?? 0) + 1), o), {}),
    stats: sim.state.stats, heapDeltaMB: +((process.memoryUsage().heapUsed - m0) / 1e6).toFixed(1),
  }));
  return sim;
}

it('bench', () => {
  bench(150, 3000);
  bench(300, 3000);
  bench(150, 18000);
}, 600000);

it('mapChanged cost', () => {
  const sim = setup(150);
  sim.run(500);
  const walking = Object.values(sim.state.peasants).filter((p) => p.pathPos < p.path.length).length;
  const s0 = (sim.pf as any).stats.searches;
  const t0 = performance.now();
  const N = 20;
  for (let i = 0; i < N; i++) { sim.mapChanged(); }
  const dt = (performance.now() - t0) / N;
  console.log(JSON.stringify({ mapChangedMs: +dt.toFixed(3), walking, searchesPerCall: ((sim.pf as any).stats.searches - s0) / N }));
  // a cold A* across map
  const pf = sim.pf as any;
  pf.invalidate();
  const t1 = performance.now();
  let k = 0;
  for (let i = 0; i < 200; i++) { pf.cache.clear(); pf.find(1 * 64 + 1, 62 * 64 + 62); k++; }
  console.log('coldAstarCornerToCornerMs', ((performance.now() - t1) / k).toFixed(3));
  // canPlace cost (ghost per frame)
  const t2 = performance.now();
  for (let i = 0; i < 10000; i++) sim.canPlace('woodcutter', 20, 20);
  console.log('canPlaceWoodcutterUs', ((performance.now() - t2) / 10000 * 1000).toFixed(2));
  const t3 = performance.now();
  for (let i = 0; i < 10000; i++) sim.canPlace('stockpile', 20, 20);
  console.log('canPlaceStockpileUs', ((performance.now() - t3) / 10000 * 1000).toFixed(2));
});
