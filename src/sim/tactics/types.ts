// Tactics mode: state and commands. Everything in TacState is plain JSON.
import type { BattleEvent, Look, Side, UnitKind } from '../../config/battles';
import type { RngState } from '../rng';

export type { Side } from '../../config/battles';
export type TacKind = UnitKind | 'tower' | 'ballista' | 'cauldron';
export type WorkName = 'stakes' | 'pits';
/** The extra rule of a campaign version and its state, see twist.ts. */
export type TwistName = 'ink' | 'light' | 'feast';
export type Twist =
  | { k: 'ink'; left: number; bridges: { t: number; until: number }[] }
  | { k: 'light'; x: number; y: number; tx: number; ty: number }
  | { k: 'feast'; food: { x: number; y: number; side: Side; kind: TacKind }[]; eaten: Record<number, number> };

export interface TacSquadSpec {
  side: Side;
  kind: TacKind;
  /** Key into the battle's unit names; bought squads use the kind's own name. */
  name: string;
  x: number;
  y: number;
  men?: number;
  morale?: number;
  range?: number;
  inside?: boolean;
  aura?: boolean;
}

export interface TacScenario {
  id: string;
  player: Side;
  map: string[];
  squads: TacSquadSpec[];
  events: BattleEvent[];
  timeLimit: number;
  stormAfter: number;
  asleep?: boolean;
  night?: boolean;
  wood?: boolean;
  tents?: boolean;
  look: { atk: Look; def: Look };
  season: number;
  clock?: [number, number];
  /** What the player may add before the battle: gold, kinds of squads and works. */
  supply: { gold: number; kinds: TacKind[]; works: WorkName[] };
  /** Open battle without walls: the player's army is bought, not given. */
  field: boolean;
  twist?: TwistName;
}

/** Campaign: the army and the gold that come from the battle before. */
export interface Carry { gold: number; army: { kind: TacKind; men: number; xp: number }[] }

/** What the player may pick between two campaign battles. */
export type Boon = 'heal' | 'recruit' | 'delay' | 'drill' | 'raid';

/** Level: 0 on the ground, 1 on top of a wall. */
export type Level = 0 | 1;

export interface Order {
  kind: 'hold' | 'move' | 'attack' | 'siege';
  /** Goal point and level (move), or the tile centre (siege). */
  x: number;
  y: number;
  l: Level;
  /** Target squad (attack). */
  foe?: number;
  /** Target tile index (siege: ram, ladders, tower, catapult, cannon). */
  tile?: number;
  /** Direction the line faces, and its width in men. */
  face?: number;
  width?: number;
}

export interface Engine {
  x: number;
  y: number;
  hp: number;
  max: number;
  /** Ticks to the next shot or blow. */
  load: number;
  /** Shots left (cauldron) or ladders left (ladders). */
  uses: number;
  /** Tick of the last action (for the picture). */
  acted: number;
  /** Direction the engine points to. */
  f: number;
}

export interface Squad {
  id: number;
  side: Side;
  kind: TacKind;
  name: string;
  men0: number;
  /** Men able to fight right now (kept up to date every tick). */
  n: number;
  x: number;
  y: number;
  /** Most of the squad stands on a wall. */
  l: Level;
  order: Order;
  queue: Order[];
  /** Tick of the last order (men ignore enemies for a moment after it). */
  since: number;
  arrived: boolean;
  /** No way to the goal yet: the squad waits until one opens. */
  waits: boolean;
  /** Where the men walk for an attack or a siege. */
  goal?: { x: number; y: number; l: Level };
  morale: number;
  moraleMax: number;
  state: 'ok' | 'rout' | 'gone';
  /** Ticks without an enemy near (routed squads rally). */
  calm: number;
  rallies: number;
  aura: boolean;
  range: number;
  /** Squad the shooters aim at. */
  aim: number;
  engine?: Engine;
  kills: number;
  fighting: number;
  /** AI: the place it returns to, and what it is doing. */
  post: { x: number; y: number; l: Level };
  job: string;
  bought: boolean;
  /** Campaign: enemies beaten in the battles before, and the veteran stars that gives (0 to 3). */
  xp: number;
  vet: number;
  inside: boolean;
  /** Tick when somebody last hit it from behind (the event is told once in a while). */
  flanked?: number;
}

export interface Man {
  id: number;
  q: number;
  x: number;
  y: number;
  l: Level;
  hp: number;
  /** Ticks to the next blow or shot. */
  cd: number;
  /** Facing angle. */
  f: number;
  /** Place in the formation. */
  sx: number;
  sy: number;
  sl: Level;
  /** Next point on the way. */
  wx: number;
  wy: number;
  wt: number;
  /** Enemy man he fights (id) or -1. */
  tg: number;
  /** Climbing: link index, progress in ticks, direction (1 up, -1 down). */
  ln: number;
  lt: number;
  ld: number;
  /** Ticks spent running (horsemen). */
  run: number;
  /** Tick of the last blow or shot, ticks he stays down. */
  act: number;
  down: number;
  /** How far he moved this tick (for the picture). */
  mv: number;
}

export interface Link {
  kind: 'stairs' | 'ladder' | 'tower' | 'secret';
  /** Ground tile and wall tile. */
  g: number;
  w: number;
  hp: number;
  /** Ladder is being raised until this tick. */
  ready: number;
  /** Tick when the last man stepped on it. */
  last: number;
  on: boolean;
}

export interface Shot {
  kind: 'arrow' | 'bolt' | 'ball' | 'rock' | 'iron' | 'spear' | 'oil';
  side: Side;
  q: number;
  x0: number;
  y0: number;
  l0: Level;
  x1: number;
  y1: number;
  l1: Level;
  t0: number;
  t1: number;
  dmg: number;
  pierce: boolean;
  /** Tile the shot is meant for (catapult, cannon). */
  tile: number;
  /** Man it was aimed at. */
  man: number;
  /** Engine squad it was aimed at. */
  eng: number;
}

/** What the view shows and plays; cleared at the start of every tick. */
export interface TacEvent {
  k: string;
  x: number;
  y: number;
  n?: number;
  q?: number;
  side?: Side;
  l?: Level;
}

export interface Work {
  kind: WorkName;
  tile: number;
  side: Side;
  hp: number;
  seen: boolean;
  /** Drawn in ink: the tick when it dries up. */
  until?: number;
}

export interface TacState {
  id: string;
  seed: number;
  rng: RngState;
  tick: number;
  phase: 'deploy' | 'play' | 'over';
  player: Side;
  w: number;
  h: number;
  /** Tile characters, as in battles.ts. Broken walls and gates become rubble 'r'. */
  tiles: string[];
  hp: number[];
  hpMax: number[];
  /** Region depth of ground tiles: 0 = where the attackers come from, more = behind more walls, -1 = not ground. */
  depth: number[];
  /** Gate tiles: ticks the gate stays open (999999 = for good). */
  open: Record<number, number>;
  opening: Record<number, number>;
  links: Link[];
  works: Work[];
  flag: number;
  squads: Squad[];
  men: Man[];
  nextMan: number;
  shots: Shot[];
  gold: number;
  capture: number;
  captureBest: number;
  /** Ticks at the flag that win the battle for the attackers. */
  captureTicks: number;
  /** The side that gave up and when; its men run for a moment before the end. */
  beaten: { side: Side; at: number } | null;
  timeLimit: number;
  eventsDone: number;
  /** Night attack: the garrison sleeps until the alarm. */
  asleep: boolean;
  alarm: number;
  /** Bumped whenever the ground changes (paths are recomputed, the view repaints). */
  version: number;
  outcome: null | { win: boolean; why: string };
  /** Things worth telling at the end: [tick, key, squad name or empty]. */
  log: [number, string, string][];
  ev: TacEvent[];
  lost: { atk: number; def: number };
  tw?: Twist;
}

export type TacCommand =
  | { c: 'place'; id: number; x: number; y: number }
  | { c: 'order'; ids: number[]; x: number; y: number; l: Level; foe?: number; x2?: number; y2?: number; add?: boolean }
  | { c: 'halt'; ids: number[] }
  | { c: 'buy'; kind: TacKind }
  | { c: 'sell'; id: number }
  | { c: 'build'; work: WorkName; x: number; y: number }
  | { c: 'ink'; x: number; y: number }
  | { c: 'light'; x: number; y: number }
  | { c: 'start' }
  | { c: 'yield' };
