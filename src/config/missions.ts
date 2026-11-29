// Missions as data, played in order. Objectives are checked by src/sim/systems/missions.ts; titles and
// intros live in strings.cs.ts under the same id.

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
  | { kind: 'stock'; res: ResourceId; qty: number };

export interface MissionDef {
  id: string;
  objectives: Objective[];
  reward: ResourceBag;
}

const b = (building: BuildingId, count = 1): Objective => ({ kind: 'build', building, count });
const produce = (res: ResourceId, qty: number): Objective => ({ kind: 'produce', res, qty });
const stock = (res: ResourceId, qty: number): Objective => ({ kind: 'stock', res, qty });
const people = (count: number): Objective => ({ kind: 'population', count });

export const MISSIONS: MissionDef[] = [
  { id: 'wood', objectives: [b('woodcutter'), produce('wood', 20)], reward: { stone: 20 } },
  { id: 'food', objectives: [b('hunter_lodge'), { kind: 'foodTypes', count: 2 }, b('hovel'), people(12)], reward: { gold: 100 } },
  { id: 'stone', objectives: [b('quarry'), produce('stone', 15)], reward: { wood: 30 } },
  { id: 'orchard', objectives: [b('orchard'), produce('apple', 12)], reward: { gold: 50 } },
  { id: 'roofs', objectives: [b('hovel', 3), people(20)], reward: { wood: 40 } },
  { id: 'treasury', objectives: [{ kind: 'gold', qty: 600 }], reward: { stone: 20 } },
  { id: 'grain', objectives: [b('wheat_farm'), b('mill'), produce('flour', 9)], reward: { gold: 60 } },
  { id: 'bread', objectives: [b('bakery'), produce('bread', 15)], reward: { gold: 80 } },
  { id: 'feast', objectives: [{ kind: 'foodTypes', count: 3 }], reward: { gold: 100 } },
  { id: 'content', objectives: [{ kind: 'popularity', value: 70 }], reward: { wood: 50 } },
  { id: 'store2', objectives: [b('stockpile', 2), stock('wood', 150)], reward: { stone: 30 } },
  { id: 'village', objectives: [people(30)], reward: { gold: 100 } },
  { id: 'forestry', objectives: [b('woodcutter', 3), produce('wood', 100)], reward: { gold: 80 } },
  { id: 'guard', objectives: [b('barracks'), { kind: 'soldiers', count: 2 }], reward: { gold: 100 } },
  { id: 'hunt', objectives: [b('hunter_lodge', 2), produce('meat', 40)], reward: { wood: 40 } },
  { id: 'winter', objectives: [b('granary', 2), stock('bread', 50)], reward: { gold: 120 } },
  { id: 'garrison', objectives: [{ kind: 'soldiers', count: 6 }, { kind: 'popularity', value: 60 }], reward: { stone: 40 } },
  { id: 'chest', objectives: [{ kind: 'gold', qty: 1500 }], reward: { wood: 80 } },
  { id: 'quarries', objectives: [b('quarry', 2), stock('stone', 120)], reward: { gold: 150 } },
  { id: 'mills', objectives: [b('mill', 2), b('bakery', 2), produce('bread', 100)], reward: { gold: 150 } },
  { id: 'town', objectives: [people(60)], reward: { gold: 200 } },
  { id: 'lord', objectives: [{ kind: 'popularity', value: 80 }, { kind: 'soldiers', count: 8 }, { kind: 'foodTypes', count: 3 }], reward: { gold: 300 } },
];
