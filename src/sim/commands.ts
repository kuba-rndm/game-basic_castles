// Commands the view sends to the simulation.

import type { BuildingId } from '../config/buildings';

export type Command =
  | { type: 'build'; building: BuildingId; x: number; y: number }
  | { type: 'demolish'; id: number }
  | { type: 'setTax'; level: number }
  | { type: 'setRations'; level: number }
  | { type: 'recruit'; barracksId: number }
  | { type: 'chooseEvent'; choice: string }
  | { type: 'setFallow'; id: number; fallow: boolean }
  | { type: 'setTithe'; pay: boolean };

export type CommandResult = { ok: true; id?: number } | { ok: false; reason: string };
