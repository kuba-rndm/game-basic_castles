// Calendar and seasons: output per season, winter firewood, temporary modifiers from events.

import { BALANCE } from '../../config/balance';
import { BUILDINGS, type BuildingId } from '../../config/buildings';
import type { ResourceId } from '../../config/resources';
import { take } from '../logistics';
import type { Simulation } from '../sim';
import type { Building } from '../state';

export const SEASONS = 4;
export const WINTER = 3;

export function calendar(tick: number): { season: number; year: number; progress: number } {
  const len = BALANCE.seasons.lengthTicks;
  const n = Math.floor(tick / len);
  return { season: n % SEASONS, year: Math.floor(n / SEASONS) + 1, progress: (tick % len) / len };
}

/** Tick at which the current season ends. */
export function seasonEnd(tick: number): number {
  const len = BALANCE.seasons.lengthTicks;
  return (Math.floor(tick / len) + 1) * len;
}

/** Output multiplier of a building right now: season times any event modifier on its resource. */
export function outputMultiplier(sim: Simulation, type: BuildingId): number {
  const s = sim.state;
  const season = calendar(s.tick).season;
  let m = BALANCE.seasons.output[type]?.[season] ?? 1;
  const job = BUILDINGS[type].job;
  const res: ResourceId | undefined = job?.output;
  for (const mod of s.events.mods) if (mod.kind === 'yield' && mod.res === res && mod.until > s.tick) m *= mod.mult;
  return m;
}

/** Output multiplier of one building: season and events, times field fertility; a fallow field produces nothing. */
export function buildingMultiplier(sim: Simulation, b: Building): number {
  if (b.fallow) return 0;
  return outputMultiplier(sim, b.type) * (b.fertility ?? 1);
}

/** Three-field rotation: fallow fields regain fertility every food period. */
export function updateFields(sim: Simulation): void {
  const F = BALANCE.fields;
  for (const b of Object.values(sim.state.buildings)) {
    if (b.type !== 'wheat_farm' || !b.fallow) continue;
    b.fertility = Math.min(1, (b.fertility ?? 1) + F.regainPerPeriod);
  }
}

/** A harvested batch tires the soil. */
export function tireField(b: Building): void {
  if (b.type !== 'wheat_farm') return;
  b.fertility = Math.max(BALANCE.fields.min, (b.fertility ?? 1) - BALANCE.fields.lossPerBatch);
}

/** Tithe at the end of each autumn: the church takes a share of food and grain, or is angry for a year. */
export function updateTithe(sim: Simulation): void {
  const s = sim.state;
  const len = BALANCE.seasons.lengthTicks;
  if (s.tick % len !== 0 || calendar(s.tick).season !== WINTER) return;
  const D = BALANCE.dues;
  if (!s.dues.tithe) {
    s.dues.church = D.titheRefused;
    return;
  }
  for (const res of ['wheat', 'flour', 'bread', 'apple', 'meat'] as ResourceId[]) {
    for (const b of Object.values(s.buildings)) {
      if (!BUILDINGS[b.type].storage) continue;
      const have = b.store[res] ?? 0;
      take(b, res, Math.floor(have * D.titheShare));
    }
  }
  s.dues.church = D.tithePaid;
  s.dues.lastTitheTick = s.tick;
}

/** Winter heating: called every food period. Burns wood from storage; no wood = people are cold. */
export function updateHeating(sim: Simulation): void {
  const s = sim.state;
  if (calendar(s.tick - 1).season !== WINTER) {
    s.cold = false;
    return;
  }
  let mult = 1;
  for (const mod of s.events.mods) if (mod.kind === 'wood' && mod.until > s.tick) mult *= mod.mult;
  const houses = Object.values(s.buildings).filter((b) => b.type === 'keep' || b.type === 'hovel').length;
  let need = Math.ceil(houses * BALANCE.seasons.woodPerHouse * mult);
  for (const b of Object.values(s.buildings)) {
    if (need <= 0) break;
    if (BUILDINGS[b.type].storage !== 'stockpile') continue;
    need -= take(b, 'wood', need);
  }
  s.cold = need > 0;
}

/** Drops expired modifiers. */
export function pruneModifiers(sim: Simulation): void {
  const s = sim.state;
  s.events.mods = s.events.mods.filter((m) => m.until > s.tick);
}
