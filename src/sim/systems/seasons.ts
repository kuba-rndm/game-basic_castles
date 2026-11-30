// Calendar and seasons: output per season, winter firewood, temporary modifiers from events.

import { BALANCE } from '../../config/balance';
import { BUILDINGS, type BuildingId } from '../../config/buildings';
import type { ResourceId } from '../../config/resources';
import { take } from '../logistics';
import type { Simulation } from '../sim';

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
