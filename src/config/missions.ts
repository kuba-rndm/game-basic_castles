// Intro missions as data. Objectives are checked by src/sim/systems/missions.ts; texts live in strings.cs.ts.

import type { BuildingId } from './buildings';
import type { ResourceBag, ResourceId } from './resources';

export type Objective =
  | { kind: 'build'; building: BuildingId; count: number }
  /** Produced since the mission started. */
  | { kind: 'produce'; res: ResourceId; qty: number }
  | { kind: 'population'; count: number }
  /** Different kinds of food in the granaries at once. */
  | { kind: 'foodTypes'; count: number };

export interface MissionDef {
  id: string;
  objectives: Objective[];
  reward: ResourceBag;
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'wood',
    objectives: [
      { kind: 'build', building: 'woodcutter', count: 1 },
      { kind: 'produce', res: 'wood', qty: 20 },
    ],
    reward: { stone: 20 },
  },
  {
    id: 'food',
    objectives: [
      { kind: 'build', building: 'hunter_lodge', count: 1 },
      { kind: 'foodTypes', count: 2 },
      { kind: 'build', building: 'hovel', count: 1 },
      { kind: 'population', count: 12 },
    ],
    reward: { gold: 100 },
  },
];
