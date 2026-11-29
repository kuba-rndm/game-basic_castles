// Commands the view sends to the simulation.

import type { BuildingId } from '../config/buildings';

export type Command =
  | { type: 'build'; building: BuildingId; x: number; y: number }
  | { type: 'demolish'; id: number }
  | { type: 'setTax'; level: number }
  | { type: 'setRations'; level: number }
  | { type: 'recruit'; barracksId: number };

export type CommandResult = { ok: true; id?: number } | { ok: false; reason: string };
