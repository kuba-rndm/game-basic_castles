// Simulation state. Everything is plain data so JSON.stringify/parse round-trips it.

import type { BuildingId } from '../config/buildings';
import type { ResourceBag, ResourceId } from '../config/resources';
import type { RngState } from './rng';

export interface MapState {
  w: number;
  h: number;
  /** Index into TERRAIN_IDS, row-major (i = y * w + x). */
  terrain: number[];
  /** Remaining logs on forest tiles. */
  logs: number[];
}

export interface Building {
  id: number;
  type: BuildingId;
  /** Top-left footprint tile. */
  x: number;
  y: number;
  workerId: number | null;
  /** Storage buildings: stored goods. Producers: input buffer. */
  store: ResourceBag;
  /** Work progress in ticks for the current batch. */
  progress: number;
  /** Fields only: soil fertility 0..1 (three-field rotation) and whether the field lies fallow. */
  fertility?: number;
  fallow?: boolean;
  /** Burning: heat 0..100 (100 = burns down). */
  fire?: number;
}

export type Task =
  | 'idle' // waiting at the campfire
  | 'arriving' // new immigrant walking in
  | 'leaving' // emigrant walking to the map edge
  | 'toJob' // walking to own workplace
  | 'toResource' // gatherer walking to a tree
  | 'harvest' // gatherer chopping
  | 'work' // producing at the workplace
  | 'toDeliver' // carrying goods to a target building
  | 'toFetch' // walking to storage to pick up input
  | 'wait' // blocked, retries after a timer
  | 'patrol' // soldier walking or standing guard
  | 'robota' // labour duty for the lord at the keep
  | 'sick' // resting until healthy
  | 'firefight'; // carrying water to a burning building

export interface Peasant {
  id: number;
  /** Position in tile units; tile centre is ix + 0.5. */
  x: number;
  y: number;
  /** Remaining route as tile indices; pathPos points at the next tile. */
  path: number[];
  pathPos: number;
  task: Task;
  timer: number;
  jobId: number | null;
  /** raw = unprocessed (a log on the way to the woodcutter's hut). */
  carry: { res: ResourceId; qty: number; raw?: boolean } | null;
  /** Building id (deliver/fetch) or tile index (resource) the peasant is heading to. */
  target: number | null;
  /** Facing for the view: 0 s, 1 w, 2 e, 3 n. */
  dir: number;
  /** On robota (labour for the lord) until this tick: walks to the keep and does no own work. */
  awayUntil?: number;
  /** Sick until this tick: rests at the campfire, does no work. */
  sickUntil?: number;
  /** Fighting the fire of this building. */
  fireAt?: number;
  /** Soldier: no job, patrols around the keep, costs upkeep, adds safety. */
  soldier?: boolean;
}

export type FactorId = 'food' | 'rations' | 'variety' | 'tax' | 'overcrowding' | 'safety' | 'cold' | 'events' | 'church' | 'health';

export interface PopularityState {
  value: number;
  factors: Record<FactorId, number>;
  /** Sum of factors, change per period is trend * step. */
  trend: number;
}

export interface FoodState {
  /** Fractional food owed, eaten once it reaches whole units. */
  debt: number;
  /** Food types eaten during the last period. */
  eatenTypes: ResourceId[];
  /** Ration level actually achieved in the last period. */
  effectiveRations: number;
  shortage: boolean;
}

export interface MissionState {
  /** Index into MISSIONS; equals MISSIONS.length when all are done. */
  index: number;
  /** stats.produced when the current mission started. */
  baseline: ResourceBag;
  completed: string[];
  /** Rewards waiting for free storage. */
  pending: ResourceBag;
  /** Tick when the current mission started. */
  startTick?: number;
  /** stats counters when the current mission started. */
  counters?: { firesOut: number; thefts: number };
  /** The current mission already set its fire. */
  fireForced?: boolean;
}

/** Temporary effects from event choices. `until` is a tick. */
export type Modifier =
  | { kind: 'pop'; amount: number; until: number }
  | { kind: 'yield'; res: ResourceId; mult: number; until: number }
  | { kind: 'wood'; mult: number; until: number };

export interface EventState {
  /** Id of the event waiting for the player's choice, or null. */
  active: string | null;
  /** Tick of the next roll. */
  next: number;
  history: { id: string; choice: string; tick: number }[];
  mods: Modifier[];
}

/** Things the player should hear about (fire, robbery, sickness); the HUD shows new ones as toasts. */
export interface Notice {
  kind: 'fire' | 'burned' | 'sick' | 'theft' | 'fireOut';
  tick: number;
  building?: string;
}

export interface GameState {
  version: 1;
  seed: number;
  tick: number;
  rng: RngState;
  map: MapState;
  mapVersion: number;
  buildings: Record<number, Building>;
  peasants: Record<number, Peasant>;
  gold: number;
  /** Tax level, BALANCE.tax.min..max, 0 neutral. */
  tax: number;
  /** 0 none, 1 half, 2 normal, 3 double. */
  rations: number;
  popularity: PopularityState;
  food: FoodState;
  missions: MissionState;
  events: EventState;
  /** True while people had no firewood in the last winter food period. */
  cold: boolean;
  /** Dues: whether the tithe is paid, and the church's mood from the last tithe (popularity factor). */
  dues: { tithe: boolean; church: number; lastTitheTick?: number };
  notices: Notice[];
  /** Random hazards (sickness, fire, bandits) on/off; off only in sandbox tests. */
  hazards: boolean;
  /** Share of houses with a well nearby (0..1), updated every popularity period. */
  water: number;
  nextId: number;
  /** Counters for tests and the HUD. */
  stats: { produced: ResourceBag; arrived: number; left: number; firesOut?: number; thefts?: number; burned?: number };
}
