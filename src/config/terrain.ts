// Terrain types. Index in this array is the value stored in GameState.map.terrain.

export const TERRAIN_IDS = ['grass', 'forest', 'rock', 'fertile', 'water'] as const;
export type TerrainId = (typeof TERRAIN_IDS)[number];

export const T = {
  grass: 0,
  forest: 1,
  rock: 2,
  fertile: 3,
  water: 4,
} as const satisfies Record<TerrainId, number>;

export interface TerrainDef {
  id: TerrainId;
  walkable: boolean;
  /** Placeholder colour when no sprite is set in the manifest. */
  color: string;
}

export const TERRAIN: Record<TerrainId, TerrainDef> = {
  grass: { id: 'grass', walkable: true, color: '#7fae55' },
  forest: { id: 'forest', walkable: true, color: '#3f6b35' },
  rock: { id: 'rock', walkable: true, color: '#8d8a80' },
  fertile: { id: 'fertile', walkable: true, color: '#a58a4f' },
  water: { id: 'water', walkable: false, color: '#4a7fb5' },
};

export function terrainIdAt(index: number): TerrainId {
  return TERRAIN_IDS[index];
}
