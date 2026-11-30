// Campaign missions as data, played in order and grouped into chapters. Objectives are checked by
// src/sim/systems/missions.ts; titles, intros and facts live in strings.cs.ts under the same id.

import type { BuildingId } from './buildings';
import type { ResourceBag, ResourceId } from './resources';

export type Objective =
  | { kind: 'build'; building: BuildingId; count: number }
  /** Produced since the mission started. */
  | { kind: 'produce'; res: ResourceId; qty: number }
  | { kind: 'population'; count: number }
  /** Different kinds of food in the granaries at once. */
  | { kind: 'foodTypes'; count: number }
  | { kind: 'popularity'; value: number }
  | { kind: 'gold'; qty: number }
  | { kind: 'soldiers'; count: number }
  /** In storage right now. */
  | { kind: 'stock'; res: ResourceId; qty: number }
  /** All food together in storage right now. */
  | { kind: 'foodStock'; qty: number }
  /** The calendar has reached this season of this year (0 spring … 3 winter). */
  | { kind: 'reachSeason'; season: number; year: number }
  /** Number of wheat fields lying fallow right now. */
  | { kind: 'fallowFields'; count: number }
  /** The tithe was paid at the end of an autumn after the mission started. */
  | { kind: 'tithePaid' }
  /** This event was decided after the mission started. */
  | { kind: 'eventDone'; id: string };

export interface MissionDef {
  id: string;
  chapter: number;
  objectives: Objective[];
  reward: ResourceBag;
  /** Event the mission brings about as soon as it can happen (its season and conditions). */
  forceEvent?: string;
}

const b = (building: BuildingId, count = 1): Objective => ({ kind: 'build', building, count });
const produce = (res: ResourceId, qty: number): Objective => ({ kind: 'produce', res, qty });

export const MISSIONS: MissionDef[] = [
  // Chapter 1: Osada (survive the first year)
  { id: 'c1_shelter', chapter: 1, objectives: [b('hovel', 2), { kind: 'population', count: 12 }], reward: { wood: 20 } },
  { id: 'c1_forest', chapter: 1, objectives: [b('woodcutter'), produce('wood', 30)], reward: { stone: 20 } },
  { id: 'c1_game', chapter: 1, objectives: [b('hunter_lodge'), produce('meat', 12)], reward: { gold: 40 } },
  { id: 'c1_apples', chapter: 1, objectives: [b('orchard'), { kind: 'foodTypes', count: 2 }, { kind: 'foodStock', qty: 50 }], reward: { wood: 30 } },
  {
    id: 'c1_winter',
    chapter: 1,
    objectives: [{ kind: 'reachSeason', season: 0, year: 2 }, { kind: 'population', count: 10 }],
    reward: { gold: 80 },
  },
  // Chapter 2: Pole (bread, and who takes a share of it)
  { id: 'c2_fields', chapter: 2, objectives: [b('wheat_farm', 2), { kind: 'fallowFields', count: 1 }, produce('wheat', 20)], reward: { wood: 30 } },
  { id: 'c2_mill', chapter: 2, objectives: [b('mill'), produce('flour', 15)], reward: { gold: 50 } },
  { id: 'c2_bread', chapter: 2, objectives: [b('bakery'), produce('bread', 20), { kind: 'eventDone', id: 'baker_small' }], reward: { gold: 60 }, forceEvent: 'baker_small' },
  { id: 'c2_tithe', chapter: 2, objectives: [{ kind: 'tithePaid' }, { kind: 'popularity', value: 55 }], reward: { stone: 30 } },
  {
    id: 'c2_rain',
    chapter: 2,
    objectives: [{ kind: 'eventDone', id: 'rainy_summer' }, { kind: 'foodStock', qty: 80 }],
    reward: { gold: 120 },
    forceEvent: 'rainy_summer',
  },
];
