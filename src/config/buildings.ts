// Building definitions. A new building = one record here + costs/jobs in balance.ts + a sprite in the manifest.

import type { ResourceId } from './resources';
import type { TerrainId } from './terrain';

export const BUILDING_IDS = [
  'keep',
  'stockpile',
  'granary',
  'campfire',
  'woodcutter',
  'quarry',
  'hunter_lodge',
  'orchard',
  'wheat_farm',
  'mill',
  'bakery',
  'hovel',
  'barracks',
  'well',
  'bathhouse',
] as const;
export type BuildingId = (typeof BUILDING_IDS)[number];

export type JobDef =
  /** Walks to a terrain tile, harvests, returns home, processes, delivers. */
  | { kind: 'gather'; terrain: TerrainId; output: ResourceId; depletes: boolean }
  /** Works on site; optional input from its buffer (delivered or fetched). */
  | { kind: 'produce'; input?: ResourceId; output: ResourceId };

export interface PlacementRule {
  /** Every footprint tile must be one of these. */
  allowed: TerrainId[];
  /** At least this many footprint tiles must be of `terrain`. */
  requireTiles?: { terrain: TerrainId; count: number };
  /** A tile of this terrain must exist within the radius from the footprint centre. */
  near?: { terrain: TerrainId; radius: number };
}

export interface BuildingDef {
  id: BuildingId;
  w: number;
  h: number;
  /** Shown in the build bar. Start-only buildings are false. */
  buildable: boolean;
  category: 'base' | 'industry' | 'food' | 'housing' | 'military' | 'care';
  /** Wooden buildings can catch fire. */
  wooden?: boolean;
  placement: PlacementRule;
  job?: JobDef;
  storage?: 'stockpile' | 'granary';
  /** Placeholder colour. */
  color: string;
}

const LAND: TerrainId[] = ['grass', 'fertile'];

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  keep: { id: 'keep', w: 3, h: 3, buildable: false, category: 'base', placement: { allowed: LAND }, color: '#6b5b7a' },
  stockpile: { id: 'stockpile', wooden: true, w: 3, h: 3, buildable: true, category: 'base', placement: { allowed: LAND }, storage: 'stockpile', color: '#8a6d4b' },
  granary: { id: 'granary', wooden: true, w: 2, h: 2, buildable: true, category: 'food', placement: { allowed: LAND }, storage: 'granary', color: '#b0884e' },
  campfire: { id: 'campfire', w: 1, h: 1, buildable: false, category: 'base', placement: { allowed: LAND }, color: '#d8642a' },
  woodcutter: {
    id: 'woodcutter', wooden: true, w: 1, h: 1, buildable: true, category: 'industry',
    placement: { allowed: LAND, near: { terrain: 'forest', radius: 8 } },
    job: { kind: 'gather', terrain: 'forest', output: 'wood', depletes: true }, color: '#7a4f2a',
  },
  quarry: {
    id: 'quarry', w: 2, h: 2, buildable: true, category: 'industry',
    placement: { allowed: ['grass', 'fertile', 'rock'], requireTiles: { terrain: 'rock', count: 2 } },
    job: { kind: 'produce', output: 'stone' }, color: '#6f7377',
  },
  hunter_lodge: {
    id: 'hunter_lodge', wooden: true, w: 1, h: 1, buildable: true, category: 'food',
    placement: { allowed: LAND, near: { terrain: 'forest', radius: 10 } },
    job: { kind: 'gather', terrain: 'forest', output: 'meat', depletes: false }, color: '#5f6b3a',
  },
  orchard: {
    id: 'orchard', w: 3, h: 3, buildable: true, category: 'food',
    placement: { allowed: LAND }, job: { kind: 'produce', output: 'apple' }, color: '#5d8f3a',
  },
  wheat_farm: {
    id: 'wheat_farm', w: 3, h: 3, buildable: true, category: 'food',
    placement: { allowed: ['fertile'] }, job: { kind: 'produce', output: 'wheat' }, color: '#d2b24c',
  },
  mill: {
    id: 'mill', wooden: true, w: 2, h: 2, buildable: true, category: 'food',
    placement: { allowed: LAND }, job: { kind: 'produce', input: 'wheat', output: 'flour' }, color: '#cfc2a4',
  },
  bakery: {
    id: 'bakery', wooden: true, w: 2, h: 2, buildable: true, category: 'food',
    placement: { allowed: LAND }, job: { kind: 'produce', input: 'flour', output: 'bread' }, color: '#b5643a',
  },
  barracks: { id: 'barracks', w: 2, h: 2, buildable: true, category: 'military', placement: { allowed: LAND }, color: '#5b5f7a' },
  well: { id: 'well', w: 1, h: 1, buildable: true, category: 'care', placement: { allowed: LAND }, color: '#6f8fa8' },
  bathhouse: { id: 'bathhouse', w: 2, h: 2, buildable: true, category: 'care', placement: { allowed: LAND }, color: '#8fa8b8' },
  hovel: { id: 'hovel', wooden: true, w: 1, h: 1, buildable: true, category: 'housing', placement: { allowed: LAND }, color: '#9c8063' },
};
