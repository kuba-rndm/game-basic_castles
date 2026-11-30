// Peasant behaviour: job assignment and the per-peasant state machine.
// Every trip is a real walk along an A* route, so distance directly costs output.

import { BALANCE } from '../../config/balance';
import { BUILDINGS } from '../../config/buildings';
import { T, TERRAIN_IDS } from '../../config/terrain';
import { buildingDoorIndex } from '../grid';
import { deposit, findDeliveryTarget, findFetchSource, inputBatch, refund, take } from '../logistics';
import { nextInt } from '../rng';
import { buildingMultiplier, tireField } from './seasons';
import { updateFirefighter, updateSick } from './hazards';
import type { Simulation } from '../sim';
import type { Building, Peasant, Task } from '../state';

type JobBalance = { radius?: number; chopTicks?: number; processTicks?: number; workTicks?: number; input?: number; output: number };

function jobBalance(b: Building): JobBalance {
  return (BALANCE.jobs as Record<string, JobBalance>)[b.type];
}

/** Gives every unstaffed workplace the nearest free peasant (in building id order). */
export function assignJobs(sim: Simulation): void {
  const s = sim.state;
  let free: Peasant[] | null = null;
  for (const b of Object.values(s.buildings)) {
    if (!BUILDINGS[b.type].job || b.workerId !== null) continue;
    free ??= Object.values(s.peasants).filter((p) => p.jobId === null && (p.task === 'idle' || p.task === 'arriving'));
    if (free.length === 0) return;
    const door = buildingDoorIndex(s, b);
    const w = s.map.w;
    const dx = door % w;
    const dy = Math.floor(door / w);
    // Nearest first; skip anyone without a route (e.g. walled in) instead of giving up on the building.
    const order = free
      .map((p, i) => ({ i, d: Math.abs(p.x - dx) + Math.abs(p.y - dy) }))
      .sort((a, c) => a.d - c.d || free![a.i].id - free![c.i].id);
    for (const { i } of order) {
      const p = free[i];
      if (!walkTo(sim, p, door, 'toJob', b.id)) continue;
      free.splice(i, 1);
      p.jobId = b.id;
      b.workerId = p.id;
      break;
    }
  }
}

/** Frees the worker of a building (demolition, emigration). */
export function releaseWorker(sim: Simulation, b: Building): void {
  if (b.workerId === null) return;
  const p = sim.state.peasants[b.workerId];
  b.workerId = null;
  if (!p) return;
  p.jobId = null;
  dropCarry(sim, p);
  sendToCampfire(sim, p);
}

/** Puts finished goods a peasant carries into storage (raw logs are lost). */
export function dropCarry(sim: Simulation, p: Peasant): void {
  if (p.carry && !p.carry.raw) refund(sim.state, { [p.carry.res]: p.carry.qty });
  p.carry = null;
}

/** Sends a jobless peasant to stand by the campfire. */
export function sendToCampfire(sim: Simulation, p: Peasant): void {
  const fire = sim.campfire();
  p.target = null;
  if (!fire) {
    setTask(p, 'idle');
    return;
  }
  const w = sim.state.map.w;
  for (let attempt = 0; attempt < 6; attempt++) {
    const tx = fire.x + nextInt(sim.state.rng, -2, 2);
    const ty = fire.y + nextInt(sim.state.rng, 1, 2);
    if (!sim.grid.inBounds(tx, ty)) continue;
    const i = ty * w + tx;
    if (sim.grid.blocked[i]) continue;
    if (walkTo(sim, p, i, 'arriving', null)) return;
  }
  setTask(p, 'idle');
}

function setTask(p: Peasant, task: Task): void {
  p.task = task;
  p.path = [];
  p.pathPos = 0;
}

/** Starts a walk. Returns false when there is no route. */
export function walkTo(sim: Simulation, p: Peasant, tile: number, task: Task, target: number | null): boolean {
  const route = sim.pf.find(sim.tileOf(p), tile);
  if (!route) return false;
  p.path = route;
  p.pathPos = 0;
  p.task = task;
  p.target = target;
  return true;
}

/** Advances along the route. Returns true once the last tile centre is reached. */
function step(sim: Simulation, p: Peasant): boolean {
  const w = sim.state.map.w;
  let budget: number = BALANCE.peasant.speed;
  while (budget > 0 && p.pathPos < p.path.length) {
    const t = p.path[p.pathPos];
    const tx = (t % w) + 0.5;
    const ty = Math.floor(t / w) + 0.5;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1e-9) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : dy > 0 ? 0 : 3;
    if (dist <= budget) {
      p.x = tx;
      p.y = ty;
      budget -= dist;
      p.pathPos++;
    } else {
      p.x += (dx / dist) * budget;
      p.y += (dy / dist) * budget;
      budget = 0;
    }
  }
  return p.pathPos >= p.path.length;
}

export function wait(p: Peasant): void {
  setTask(p, 'wait');
  p.timer = BALANCE.peasant.retryTicks;
}

export function updatePeasant(sim: Simulation, p: Peasant): void {
  const s = sim.state;
  if (p.soldier && p.task !== 'leaving') return updateSoldier(sim, p);
  if (p.task !== 'leaving' && updateSick(sim, p)) return;
  if (p.task !== 'leaving' && updateFirefighter(sim, p, (q) => step(sim, q))) return;
  if (p.awayUntil !== undefined && p.task !== 'leaving') return updateRobota(sim, p);
  switch (p.task) {
    case 'idle':
      return;
    case 'arriving':
      if (step(sim, p)) setTask(p, 'idle');
      return;
    case 'leaving':
      if (step(sim, p)) {
        delete s.peasants[p.id];
        s.stats.left++;
      }
      return;
    case 'wait':
      if (--p.timer <= 0) decide(sim, p);
      return;
    case 'toJob':
      if (step(sim, p)) arrivedHome(sim, p);
      return;
    case 'toResource':
      if (step(sim, p)) {
        const tile = p.target ?? -1;
        const home0 = jobOf(sim, p);
        const gj = home0 ? BUILDINGS[home0.type].job : undefined;
        const ok = gj?.kind === 'gather' && (!gj.depletes || s.map.logs[tile] > 0);
        if (tile >= 0 && ok) {
          const home = jobOf(sim, p);
          setTask(p, 'harvest');
          p.timer = home ? (jobBalance(home).chopTicks ?? 1) : 1;
        } else decide(sim, p);
      }
      return;
    case 'harvest':
      if (--p.timer <= 0) finishHarvest(sim, p);
      return;
    case 'work':
      tickWork(sim, p);
      return;
    case 'toDeliver':
      if (step(sim, p)) arrivedDeliver(sim, p);
      return;
    case 'toFetch':
      if (step(sim, p)) arrivedFetch(sim, p);
      return;
  }
}

/** Picks people for robota (idle first, then workers) and sends them to the keep for BALANCE.dues.robotaTicks. */
export function sendToRobota(sim: Simulation): void {
  const s = sim.state;
  const pool = Object.values(s.peasants).filter((p) => !p.soldier && p.task !== 'leaving' && p.awayUntil === undefined);
  pool.sort((a, b) => Number(a.jobId !== null) - Number(b.jobId !== null) || a.id - b.id);
  for (const p of pool.slice(0, BALANCE.dues.robotaPeople)) {
    dropCarry(sim, p);
    p.awayUntil = s.tick + BALANCE.dues.robotaTicks;
    p.task = 'robota';
    p.path = [];
    p.pathPos = 0;
  }
}

/** On robota: walk to the keep and stay; afterwards back to own work (or the campfire). */
function updateRobota(sim: Simulation, p: Peasant): void {
  const s = sim.state;
  if (s.tick >= (p.awayUntil ?? 0)) {
    p.awayUntil = undefined;
    if (p.jobId !== null) wait(p);
    else sendToCampfire(sim, p);
    return;
  }
  if (p.pathPos < p.path.length) {
    step(sim, p);
    return;
  }
  if (p.task !== 'robota' || p.path.length === 0) {
    const keep = Object.values(s.buildings).find((b) => b.type === 'keep');
    p.task = 'robota';
    if (keep) {
      const route = sim.pf.find(sim.tileOf(p), buildingDoorIndex(s, keep));
      if (route && route.length > 0) {
        p.path = route;
        p.pathPos = 0;
        return;
      }
    }
    p.path = [sim.tileOf(p)];
    p.pathPos = 1;
  }
}

/** Soldiers patrol around the keep: walk to a random nearby tile, stand guard, repeat. */
function updateSoldier(sim: Simulation, p: Peasant): void {
  if (p.task === 'patrol' && p.pathPos < p.path.length) {
    step(sim, p);
    return;
  }
  if (--p.timer > 0) return;
  const s = sim.state;
  // Soldiers patrol around their own barracks, so where you build it decides which roads are safe.
  const home = (p.jobId !== null ? s.buildings[p.jobId] : undefined) ?? Object.values(s.buildings).find((b) => b.type === 'keep');
  const r = BALANCE.military.patrolRadius;
  const cx = home ? home.x + 1 : Math.floor(p.x);
  const cy = home ? home.y + 3 : Math.floor(p.y);
  for (let attempt = 0; attempt < 8; attempt++) {
    const tx = cx + nextInt(s.rng, -r, r);
    const ty = cy + nextInt(s.rng, -r, r);
    if (!sim.grid.inBounds(tx, ty) || sim.grid.blocked[ty * s.map.w + tx]) continue;
    if (walkTo(sim, p, ty * s.map.w + tx, 'patrol', null)) {
      p.timer = BALANCE.military.standTicks;
      return;
    }
  }
  wait(p);
}

/** Ends military service: the soldier becomes a free peasant again. */
export function dismissSoldier(sim: Simulation, p: Peasant): void {
  p.soldier = false;
  p.jobId = null;
  sendToCampfire(sim, p);
}

function jobOf(sim: Simulation, p: Peasant): Building | null {
  return p.jobId === null ? null : (sim.state.buildings[p.jobId] ?? null);
}

/** Picks the next step of the work cycle from wherever the peasant stands. */
function decide(sim: Simulation, p: Peasant): void {
  const b = jobOf(sim, p);
  if (!b) {
    p.jobId = null;
    sendToCampfire(sim, p);
    return;
  }
  const door = buildingDoorIndex(sim.state, b);
  if (p.carry && !p.carry.raw) {
    startDelivery(sim, p);
    return;
  }
  if (p.carry?.raw && sim.tileOf(p) === door) return arrivedHome(sim, p);
  if (sim.tileOf(p) !== door) {
    if (!walkTo(sim, p, door, 'toJob', b.id)) wait(p);
    return;
  }
  const job = BUILDINGS[b.type].job!;
  const bal = jobBalance(b);
  // Out of season (fields and orchards in winter) or burning: nothing to do, check again later.
  if (buildingMultiplier(sim, b) <= 0 || b.fire !== undefined) {
    wait(p);
    return;
  }
  if (job.kind === 'gather') {
    const tree = findTree(sim, b, bal.radius ?? 8, job.terrain, job.depletes);
    if (tree < 0 || !walkTo(sim, p, tree, 'toResource', tree)) wait(p);
    return;
  }
  if (job.input) {
    const need = inputBatch(b);
    if ((b.store[job.input] ?? 0) >= need) {
      startWork(p, b, bal.workTicks ?? 1);
      return;
    }
    const src = findFetchSource(sim.state, job.input, door);
    if (!src || !walkTo(sim, p, buildingDoorIndex(sim.state, src), 'toFetch', src.id)) wait(p);
    return;
  }
  startWork(p, b, bal.workTicks ?? 1);
}

function startWork(p: Peasant, b: Building, ticks: number): void {
  setTask(p, 'work');
  p.timer = ticks;
  b.progress = 0;
}

function arrivedHome(sim: Simulation, p: Peasant): void {
  const b = jobOf(sim, p);
  if (!b) return decide(sim, p);
  const job = BUILDINGS[b.type].job!;
  if (p.carry?.raw) {
    // Raw log brought home: process it into finished goods here.
    p.carry = null;
    startWork(p, b, jobBalance(b).processTicks ?? 1);
    return;
  }
  if (p.carry && job.kind === 'produce' && p.carry.res === job.input) {
    deposit(b, p.carry.res, p.carry.qty);
    p.carry = null;
  }
  decide(sim, p);
}

function tickWork(sim: Simulation, p: Peasant): void {
  const b = jobOf(sim, p);
  if (!b) return decide(sim, p);
  b.progress++;
  if (--p.timer > 0) return;
  const job = BUILDINGS[b.type].job!;
  const bal = jobBalance(b);
  if (job.kind === 'produce' && job.input) {
    if (take(b, job.input, inputBatch(b)) < inputBatch(b)) return decide(sim, p);
  }
  b.progress = 0;
  // Season and event modifiers scale the batch (e.g. a rich autumn harvest, a rainy summer).
  const qty = Math.max(1, Math.round(bal.output * buildingMultiplier(sim, b)));
  tireField(b);
  p.carry = { res: job.output, qty };
  const st = sim.state.stats.produced;
  st[job.output] = (st[job.output] ?? 0) + qty;
  startDelivery(sim, p);
}

function startDelivery(sim: Simulation, p: Peasant): void {
  const carry = p.carry!;
  const target = findDeliveryTarget(sim.state, carry.res, carry.qty, sim.tileOf(p));
  if (!target || !walkTo(sim, p, buildingDoorIndex(sim.state, target), 'toDeliver', target.id)) wait(p);
}

function arrivedDeliver(sim: Simulation, p: Peasant): void {
  const target = p.target === null ? null : sim.state.buildings[p.target];
  if (target && p.carry) {
    const job = BUILDINGS[target.type].job;
    const accepts = BUILDINGS[target.type].storage ? true : job?.kind === 'produce' && job.input === p.carry.res;
    if (accepts) {
      const left = deposit(target, p.carry.res, p.carry.qty, true);
      p.carry = left > 0 ? { res: p.carry.res, qty: left } : null;
    }
  }
  decide(sim, p);
}

function arrivedFetch(sim: Simulation, p: Peasant): void {
  const b = jobOf(sim, p);
  const src = p.target === null ? null : sim.state.buildings[p.target];
  const job = b ? BUILDINGS[b.type].job : undefined;
  if (b && src && job?.kind === 'produce' && job.input) {
    const got = take(src, job.input, inputBatch(b) * BALANCE.fetchBatches);
    if (got > 0) {
      p.carry = { res: job.input, qty: got };
      if (!walkTo(sim, p, buildingDoorIndex(sim.state, b), 'toJob', b.id)) wait(p);
      return;
    }
  }
  if (p.carry) p.carry = null;
  decide(sim, p);
}

function finishHarvest(sim: Simulation, p: Peasant): void {
  const s = sim.state;
  const tile = p.target ?? -1;
  const b = jobOf(sim, p);
  const job = b ? BUILDINGS[b.type].job : undefined;
  if (tile >= 0 && b && job?.kind === 'gather' && (!job.depletes || s.map.logs[tile] > 0)) {
    if (job.depletes) {
      s.map.logs[tile]--;
      if (s.map.logs[tile] === 0) {
        s.map.terrain[tile] = T.grass;
        sim.dirtyTiles.push(tile);
      }
    }
    p.carry = { res: job.output, qty: 1, raw: true };
    if (walkTo(sim, p, buildingDoorIndex(s, b), 'toJob', b.id)) return;
  }
  decide(sim, p);
}

/** Nearest tile of `terrain` (with logs left, if gathering depletes it) within radius of the hut, -1 if none. */
function findTree(sim: Simulation, b: Building, radius: number, terrain: string, depletes: boolean): number {
  const s = sim.state;
  const w = s.map.w;
  const want = TERRAIN_IDS.indexOf(terrain as (typeof TERRAIN_IDS)[number]);
  const def = BUILDINGS[b.type];
  const cx = b.x + def.w / 2;
  const cy = b.y + def.h / 2;
  let best = -1;
  let bestD = Infinity;
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(s.map.h - 1, cy + radius); y++)
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(w - 1, cx + radius); x++) {
      const i = y * w + x;
      if (s.map.terrain[i] !== want || (depletes && s.map.logs[i] <= 0) || sim.grid.blocked[i]) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= radius && d < bestD) {
        bestD = d;
        best = i;
      }
    }
  return best;
}
