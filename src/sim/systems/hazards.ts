// Phase 2 hazards: water and sickness, fire, and bandits on the roads. All checks run every popularity period
// (fire spread and firefighting every 10 ticks). Results show up as notices and popularity factors.

import { BALANCE } from '../../config/balance';
import { BUILDINGS } from '../../config/buildings';
import { buildingCenter, buildingDoorIndex } from '../grid';
import { nextFloat, nextInt } from '../rng';
import type { Simulation } from '../sim';
import type { Building, Notice, Peasant } from '../state';
import { calendar } from './seasons';
import { dropCarry, sendToCampfire, wait, walkTo } from './workers';

const MAX_NOTICES = 12;

export function notify(sim: Simulation, n: Omit<Notice, 'tick'>): void {
  const s = sim.state;
  s.notices.push({ ...n, tick: s.tick });
  if (s.notices.length > MAX_NOTICES) s.notices.splice(0, s.notices.length - MAX_NOTICES);
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const of = (sim: Simulation, type: string) => Object.values(sim.state.buildings).filter((b) => b.type === type);

// ---------- water and sickness ----------

/** Share of houses (keep and hovels) with a well within BALANCE.health.wellRadius. */
export function waterShare(sim: Simulation): number {
  const houses = Object.values(sim.state.buildings).filter((b) => b.type === 'keep' || b.type === 'hovel');
  if (houses.length === 0) return 1;
  const wells = of(sim, 'well').map(buildingCenter);
  const good = houses.filter((h) => wells.some((w) => dist(buildingCenter(h), w) <= BALANCE.health.wellRadius)).length;
  return good / houses.length;
}

export function sickPeople(sim: Simulation): Peasant[] {
  return Object.values(sim.state.peasants).filter((p) => p.sickUntil !== undefined);
}

export function sicknessChance(sim: Simulation): number {
  const H = BALANCE.health;
  const crowd = Math.max(0, sim.population() - sim.housing());
  const cut = Math.min(0.7, of(sim, 'bathhouse').length * H.bathhouseCut);
  return (H.base + (1 - sim.state.water) * H.badWater + crowd * H.overcrowding) * (1 - cut);
}

export function updateHealth(sim: Simulation): void {
  const s = sim.state;
  s.water = waterShare(sim);
  if (nextFloat(s.rng) >= sicknessChance(sim)) return;
  const H = BALANCE.health;
  const healthy = Object.values(s.peasants).filter((p) => !p.soldier && p.task !== 'leaving' && p.sickUntil === undefined && p.awayUntil === undefined);
  const n = Math.min(healthy.length, nextInt(s.rng, H.sickAtOnce[0], H.sickAtOnce[1]));
  const ticks = of(sim, 'bathhouse').length > 0 ? H.sickTicks / 2 : H.sickTicks;
  for (let k = 0; k < n; k++) {
    const p = healthy.splice(nextInt(s.rng, 0, healthy.length - 1), 1)[0];
    dropCarry(sim, p);
    p.sickUntil = s.tick + ticks;
    p.fireAt = undefined;
    p.task = 'sick';
    p.path = [];
    p.pathPos = 0;
  }
  if (n > 0) notify(sim, { kind: 'sick' });
}

/** Sick: rest by the campfire until healthy, then back to work. */
export function updateSick(sim: Simulation, p: Peasant): boolean {
  const s = sim.state;
  if (p.sickUntil === undefined) return false;
  if (s.tick >= p.sickUntil) {
    p.sickUntil = undefined;
    if (p.jobId !== null) wait(p);
    else sendToCampfire(sim, p);
    return true;
  }
  if (p.task !== 'sick') p.task = 'sick';
  return true;
}

export function healthFactor(sim: Simulation): number {
  const H = BALANCE.health;
  const sick = sickPeople(sim).length;
  return Math.max(H.sickMax, -Math.floor(sick / H.sickPerPoint)) + (sim.state.water >= 0.8 ? 1 : 0);
}

// ---------- fire ----------

export function updateFireIgnition(sim: Simulation): void {
  const s = sim.state;
  const F = BALANCE.fire;
  const season = calendar(s.tick).season;
  const seasonMult = season === 1 ? 2 : season === 3 ? 0.5 : 1;
  const watch = 1 - Math.min(F.watchMax, sim.soldiers().length * F.watchPerSoldier);
  for (const b of Object.values(s.buildings)) {
    if (!BUILDINGS[b.type].wooden || b.fire !== undefined) continue;
    const chance = F.chance * seasonMult * watch * (b.type === 'bakery' ? 3 : 1);
    if (nextFloat(s.rng) < chance) ignite(sim, b);
  }
}

export function ignite(sim: Simulation, b: Building): void {
  if (b.fire !== undefined) return;
  b.fire = 10;
  notify(sim, { kind: 'fire', building: b.type });
}

/** Every 10 ticks: fires grow, spread, get doused by firefighters (when a well is near) or burn the building down. */
export function updateFires(sim: Simulation): void {
  const s = sim.state;
  const F = BALANCE.fire;
  const wells = of(sim, 'well').map(buildingCenter);
  for (const b of Object.values(s.buildings)) {
    if (b.fire === undefined) continue;
    const c = buildingCenter(b);
    const hasWell = wells.some((w) => dist(c, w) <= F.wellRadius);
    callFirefighters(sim, b, hasWell);
    const door = buildingDoorIndex(s, b);
    const atDoor = Object.values(s.peasants).filter((p) => p.fireAt === b.id && p.task === 'firefight' && p.pathPos >= p.path.length && sim.tileOf(p) === door).length;
    b.fire += F.heatPerStep - (hasWell ? atDoor * F.douse : 0);
    if (b.fire <= 0) {
      b.fire = undefined;
      releaseFirefighters(sim, b.id);
      s.stats.firesOut = (s.stats.firesOut ?? 0) + 1;
      notify(sim, { kind: 'fireOut', building: b.type });
      continue;
    }
    if (b.fire >= 100) {
      releaseFirefighters(sim, b.id);
      s.stats.burned = (s.stats.burned ?? 0) + 1;
      notify(sim, { kind: 'burned', building: b.type });
      sim.removeBuilding(b);
      continue;
    }
    if (b.fire >= F.spreadHeat && nextFloat(s.rng) < F.spreadChance) {
      const def = BUILDINGS[b.type];
      const near = Object.values(s.buildings).filter((o) => {
        if (o.id === b.id || o.fire !== undefined || !BUILDINGS[o.type].wooden) return false;
        const od = BUILDINGS[o.type];
        const gapX = Math.max(0, Math.max(o.x - (b.x + def.w), b.x - (o.x + od.w)));
        const gapY = Math.max(0, Math.max(o.y - (b.y + def.h), b.y - (o.y + od.h)));
        return Math.max(gapX, gapY) <= F.spreadTiles;
      });
      if (near.length) ignite(sim, near[nextInt(s.rng, 0, near.length - 1)]);
    }
  }
}

/** Idle people (and the building's own worker) run to put the fire out, up to BALANCE.fire.firefighters. */
function callFirefighters(sim: Simulation, b: Building, hasWell: boolean): void {
  if (!hasWell) return;
  const s = sim.state;
  const already = Object.values(s.peasants).filter((p) => p.fireAt === b.id).length;
  let need = BALANCE.fire.firefighters - already;
  if (need <= 0) return;
  const door = buildingDoorIndex(s, b);
  const candidates = Object.values(s.peasants).filter(
    (p) => p.fireAt === undefined && !p.soldier && p.sickUntil === undefined && p.awayUntil === undefined && p.task !== 'leaving' && (p.jobId === null || p.jobId === b.id),
  );
  for (const p of candidates) {
    if (need <= 0) break;
    dropCarry(sim, p);
    if (walkTo(sim, p, door, 'firefight', b.id)) {
      p.fireAt = b.id;
      need--;
    }
  }
}

function releaseFirefighters(sim: Simulation, id: number): void {
  for (const p of Object.values(sim.state.peasants)) {
    if (p.fireAt !== id) continue;
    p.fireAt = undefined;
    if (p.jobId !== null && sim.state.buildings[p.jobId] && p.jobId !== id) wait(p);
    else {
      if (p.jobId === id) p.jobId = null;
      sendToCampfire(sim, p);
    }
  }
}

/** Firefighter: walk to the burning building and stay at its door. */
export function updateFirefighter(sim: Simulation, p: Peasant, step: (p: Peasant) => boolean): boolean {
  if (p.fireAt === undefined) return false;
  const b = sim.state.buildings[p.fireAt];
  if (!b || b.fire === undefined) {
    p.fireAt = undefined;
    sendToCampfire(sim, p);
    return true;
  }
  if (p.pathPos < p.path.length) step(p);
  return true;
}

// ---------- bandits ----------

export function updateBandits(sim: Simulation): void {
  const s = sim.state;
  const B = BALANCE.bandits;
  const keep = of(sim, 'keep')[0];
  if (!keep) return;
  const home = buildingCenter(keep);
  const guards = Object.values(s.peasants).filter((p) => p.soldier).map((p) => ({ x: p.x, y: p.y }));
  for (const p of Object.values(s.peasants)) {
    if (!p.carry || p.carry.raw) continue;
    if (dist(p, home) <= B.safeTiles) continue;
    if (guards.some((g) => dist(g, p) <= B.guardTiles)) continue;
    if (nextFloat(s.rng) >= B.chance) continue;
    p.carry = null;
    s.events.mods.push({ kind: 'pop', amount: B.effect, until: s.tick + B.periods * BALANCE.popularity.periodTicks });
    s.stats.thefts = (s.stats.thefts ?? 0) + 1;
    notify(sim, { kind: 'theft' });
    if (p.jobId !== null) wait(p);
  }
}
