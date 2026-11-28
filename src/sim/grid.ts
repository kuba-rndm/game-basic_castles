// Derived grid data (not serialized): which tiles are blocked by water or buildings.

import { BUILDINGS, type BuildingDef } from '../config/buildings';
import { TERRAIN, TERRAIN_IDS } from '../config/terrain';
import type { Building, GameState } from './state';

export class Grid {
  readonly w: number;
  readonly h: number;
  /** Building id per tile, -1 if free. */
  readonly occ: Int32Array;
  /** 1 if peasants cannot walk the tile. */
  readonly blocked: Uint8Array;

  constructor(state: GameState) {
    this.w = state.map.w;
    this.h = state.map.h;
    this.occ = new Int32Array(this.w * this.h).fill(-1);
    this.blocked = new Uint8Array(this.w * this.h);
    this.rebuild(state);
  }

  rebuild(state: GameState): void {
    this.occ.fill(-1);
    for (let i = 0; i < this.w * this.h; i++) {
      this.blocked[i] = TERRAIN[TERRAIN_IDS[state.map.terrain[i]]].walkable ? 0 : 1;
    }
    for (const b of Object.values(state.buildings)) this.mark(b);
  }

  mark(b: Building): void {
    const def = BUILDINGS[b.type];
    for (let y = b.y; y < b.y + def.h; y++)
      for (let x = b.x; x < b.x + def.w; x++) {
        const i = y * this.w + x;
        this.occ[i] = b.id;
        this.blocked[i] = 1;
      }
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  idx(x: number, y: number): number {
    return y * this.w + x;
  }
}

/** Tile in front of the building (below the bottom-centre of the footprint). Peasants enter here. */
export function doorTile(def: BuildingDef, x: number, y: number): { x: number; y: number } {
  return { x: x + Math.floor(def.w / 2), y: y + def.h };
}

export function buildingDoorIndex(state: GameState, b: Building): number {
  const d = doorTile(BUILDINGS[b.type], b.x, b.y);
  return d.y * state.map.w + d.x;
}

export function buildingCenter(b: Building): { x: number; y: number } {
  const def = BUILDINGS[b.type];
  return { x: b.x + def.w / 2, y: b.y + def.h / 2 };
}
