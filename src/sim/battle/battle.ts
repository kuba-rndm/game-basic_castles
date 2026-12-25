// Battle mode: squads fighting over walls, gates and a flag. Fixed 10 Hz tick, seeded randomness, plain JSON
// state, no Phaser. The same simulation runs real-time or in turns (the view pauses every BATTLE.turnTicks).

import { BATTLE, TICKS_PER_SECOND } from '../../config/balance';
import { battleById, type BattleScenario, type Side, type SquadSpec, type UnitKind } from '../../config/battles';
import { createRng, nextFloat, type RngState } from '../rng';

export enum Tile {
  Grass, Rough, Trees, Road, Water, Wall, Tower, Gate, House, Court, Flag, Rubble, BrokenGate, Hidden, Cliff, Hill, Marsh, Ford,
}
const CHAR: Record<string, Tile> = {
  '.': Tile.Grass, ',': Tile.Rough, T: Tile.Trees, '=': Tile.Road, '~': Tile.Water, '#': Tile.Wall, O: Tile.Tower,
  G: Tile.Gate, H: Tile.House, '+': Tile.Court, F: Tile.Flag, r: Tile.Rubble, L: Tile.Hidden, '^': Tile.Cliff, h: Tile.Hill,
  m: Tile.Marsh, '%': Tile.Ford,
};

export type Order =
  | { t: 'hold' }
  | { t: 'move'; x: number; y: number }
  | { t: 'attack'; id: number }
  /** Siege engines and rams: batter this wall, tower or gate tile. */
  | { t: 'siege'; tile: number }
  /** Ladder squads: raise ladders against this wall tile. */
  | { t: 'ladder'; tile: number }
  /** Attackers inside the walls: unbar this gate from within. */
  | { t: 'open'; tile: number };

export interface Squad {
  id: number;
  side: Side;
  kind: UnitKind;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  morale: number;
  order: Order;
  /** Remaining waypoints (tile indices). */
  path: number[];
  /** What the current path leads to (tile index), -1 if none. */
  pathGoal: number;
  /** Tile the current path actually ends on (the goal, or the closest reachable tile to it). */
  pathEnd: number;
  pathVersion: number;
  cd: number;
  /** Ticks spent on the current ladder. */
  busy: number;
  routed: boolean;
  /** Ticks since the squad last dealt or took damage. */
  calm: number;
  /** Where it started (defenders return here, routed attackers flee here). */
  homeX: number;
  homeY: number;
  /** Extra missile range (tiles). */
  rangeAdd: number;
  /** Leader whose presence steadies nearby squads. */
  aura: boolean;
  /** Heading in radians (where it marched or struck last): attacks from the side or the back hurt more. */
  face?: number;
  /** Tiles marched without fighting: horsemen that have run up hit much harder with the first blow (a charge). */
  run?: number;
  /** Enemy men this squad has killed; veterans hit harder (see vetLevel). */
  xp?: number;
  /** How far it goes after enemies on its own: hold (never leaves its spot), guard (default, nearby), charge (far). */
  stance?: Stance;
  /** Campaign: came over from the previous battle (cannot be dismissed for gold). */
  carried?: boolean;
  /** Fell into a pit: cannot move or fight until this tick. */
  stuck?: number;
  /** Continuous mode: waits in the camp until this tick (0 = free). Released early when hit. */
  held?: number;
  /** Continuous mode: index of the spawn event this squad belongs to (its note shows when the first one leaves). */
  wave?: number;
}

export interface Fx {
  k: 'arrow' | 'shot' | 'ball' | 'stone' | 'hit' | 'fire' | 'pour' | 'trap';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
}

/** What a defending player can build (rules in BATTLE.works). */
export type WorkKind = 'cauldron' | 'palisade' | 'pits' | 'repair';
export interface Work {
  kind: WorkKind;
  tile: number;
  /** Tick when the men finish building it. */
  ready: number;
  /** Uses left (cauldron, pits) or strength (palisade). */
  left: number;
  cd: number;
  /** Squads already caught in these pits. */
  hit?: number[];
}

export type BattleOutcome = null | { winner: Side; reason: 'flag' | 'routed' | 'time' };

export interface BattleState {
  version: 1;
  scenario: string;
  seed: number;
  rng: RngState;
  tick: number;
  w: number;
  h: number;
  tiles: number[];
  hp: number[];
  /** Tiles with ladders raised against them. */
  ladders: number[];
  squads: Record<number, Squad>;
  nextId: number;
  flag: { x: number; y: number };
  capture: number;
  mapVersion: number;
  fx: Fx[];
  /** Burning tiles (view effect) and scenario notes that fired. */
  fires: { x: number; y: number; until: number }[];
  notes: number[];
  eventsDone: number[];
  /** Gates unbarred from inside (view shows them open). */
  opened: number[];
  /** Defenders are awake (always, unless the scenario starts at night; set when they are attacked or see an enemy). */
  alarm: boolean;
  /** Tick when the alarm was raised (-1 = not yet, or never asleep). A surprised garrison needs a while to arm. */
  alarmTick: number;
  outcome: BattleOutcome;
  /** waves: reinforcements arrive in waves (default); continuous: they wait in a camp and leave in small groups. */
  mode?: BattleMode;
  /** Field battles: gold to spend, recruits in training (ready at tick), and how many were raised (for names). */
  gold?: number;
  training?: { kind: UnitKind; ready: number }[];
  raised?: number;
  /** Defence works on the map and, in sieges, the points left to build more. */
  works?: Work[];
  points?: number;
}

export type BattleMode = 'waves' | 'continuous';

/** A squad that survived a campaign battle: what it is, how many men are left and what it has killed. */
export interface CarrySquad { kind: UnitKind; name: string; men: number; xp: number }
/** What a campaign brings into its next battle instead of the scenario's own budget. */
export interface Carry { gold: number; army: CarrySquad[] }

export type Stance = 'hold' | 'guard' | 'charge';

export type BattleCommand =
  | { type: 'order'; id: number; order: Order }
  | { type: 'stance'; id: number; stance: Stance }
  /** Defending player: build a work on this tile. */
  | { type: 'work'; kind: WorkKind; tile: number }
  /** Field battles: pay for a squad; before the battle starts (tick 0) it stands in the camp at once, later it trains first. */
  | { type: 'recruit'; kind: UnitKind }
  /** Field battles, before the start only: dismiss a mustered squad and get the gold back. */
  | { type: 'dismiss'; id: number };

/** Radius in which an idle squad goes after enemies on its own, by stance. */
function engageRadius(q: Squad): number {
  return q.stance === 'hold' ? BATTLE.meleeRange : q.stance === 'charge' ? BATTLE.chargeRadius : BATTLE.engageRadius;
}

const U = BATTLE.units;

export function scenarioOf(s: BattleState): BattleScenario {
  const sc = battleById(s.scenario);
  if (!sc) throw new Error(`unknown battle ${s.scenario}`);
  return sc;
}

/** Whether the battle has enemy reinforcements, so the continuous mode changes anything. */
export function hasEnemyWaves(id: string): boolean {
  const sc = battleById(id);
  if (!sc) return false;
  const foe: Side = sc.player === 'atk' ? 'def' : 'atk';
  return sc.events.some((e) => e.kind === 'spawn' && e.squads.some((q) => q.side === foe));
}

export function createBattle(id: string, seed = 1, mode: BattleMode = 'waves', carry?: Carry): BattleState {
  const sc = battleById(id);
  if (!sc) throw new Error(`unknown battle ${id}`);
  const h = sc.map.length;
  const w = sc.map[0].length;
  const tiles: number[] = [];
  const hp: number[] = [];
  let flag = { x: 0, y: 0 };
  for (let y = 0; y < h; y++) {
    if (sc.map[y].length !== w) throw new Error(`battle ${id}: row ${y} has ${sc.map[y].length} columns, expected ${w}`);
    for (let x = 0; x < w; x++) {
      const t = CHAR[sc.map[y][x]];
      if (t === undefined) throw new Error(`battle ${id}: unknown map char ${sc.map[y][x]}`);
      tiles.push(t);
      hp.push(t === Tile.Wall || t === Tile.Hidden ? BATTLE.hp.wall : t === Tile.Tower ? BATTLE.hp.tower : t === Tile.Gate ? BATTLE.hp.gate : 0);
      if (t === Tile.Flag) flag = { x: x + 0.5, y: y + 0.5 };
    }
  }
  const s: BattleState = {
    version: 1, scenario: id, seed, rng: createRng(seed), tick: 0, w, h, tiles, hp, ladders: [], squads: {}, nextId: 1,
    flag, capture: 0, mapVersion: 0, fx: [], fires: [], notes: [], eventsDone: [], opened: [], alarm: !sc.asleep, alarmTick: -1, outcome: null,
  };
  for (const q of sc.squads) addSquad(s, q);
  if (sc.player === 'def') {
    s.works = [];
    if (!sc.muster) s.points = BATTLE.works.start;
  }
  if (sc.muster) {
    s.gold = sc.muster.budget;
    s.training = [];
    s.raised = 0;
    if (carry) placeCarried(s, sc, carry);
  }
  if (mode === 'continuous') {
    s.mode = mode;
    const foe: Side = sc.player === 'atk' ? 'def' : 'atk';
    const C = BATTLE.continuous;
    sc.events.forEach((e, i) => {
      if (e.kind !== 'spawn' || !e.squads.some((q) => q.side === foe)) return;
      // The whole wave is on the map from the start; its notes (arrival messages) are shown on release instead.
      s.eventsDone.push(i);
      e.squads.forEach((q, k) => {
        addSquad(s, q);
        if (q.side !== foe) return;
        const sq = s.squads[s.nextId - 1];
        sq.held = Math.max(1, Math.round(e.tick * C.compress) + k * C.stagger);
        sq.wave = i;
      });
    });
  }
  return s;
}

/** Campaign: the survivors of the last battle take the first camp spots, with the gold that was left. */
function placeCarried(s: BattleState, sc: BattleScenario, carry: Carry): void {
  s.gold = carry.gold;
  const camp = sc.muster!.camp;
  carry.army.forEach((c, i) => {
    const [x, y] = camp[i % camp.length];
    addSquad(s, { side: sc.player, kind: c.kind, name: c.name, x, y });
    const q = s.squads[s.nextId - 1];
    q.hp = Math.min(q.maxHp, Math.max(1, c.men) * U[c.kind].hp);
    q.xp = c.xp;
    q.carried = true;
    const n = Number(/_(\d+)$/.exec(c.name)?.[1] ?? 0);
    s.raised = Math.max(s.raised ?? 0, n);
  });
}

/** Campaign: the player's squads that are still standing at the end (and recruits still in training, fresh). */
export function survivors(s: BattleState): CarrySquad[] {
  const sc = scenarioOf(s);
  const out: CarrySquad[] = alive(s, sc.player)
    .filter((q) => men(q) > 0)
    .map((q) => ({ kind: q.kind, name: q.name, men: men(q), xp: Math.round(q.xp ?? 0) }));
  let n = s.raised ?? 0;
  for (const t of s.training ?? []) out.push({ kind: t.kind, name: `r_${t.kind}_${++n}`, men: U[t.kind].men, xp: 0 });
  return out;
}

/**
 * Campaign: what a won battle brings into the next one. Wounded men come back between battles (half of each
 * squad's losses, BATTLE.campaignHeal) and the leftover gold gets the reward for the win.
 */
export function nextCarry(s: BattleState): Carry {
  const army = survivors(s).map((c) => {
    const full = U[c.kind].men;
    return { ...c, men: Math.min(full, c.men + Math.round((full - c.men) * BATTLE.campaignHeal)) };
  });
  return { gold: Math.floor(s.gold ?? 0) + BATTLE.campaignReward, army };
}

/** Field battles: pays for a squad of this kind (see the 'recruit' command). */
function recruit(s: BattleState, kind: UnitKind): boolean {
  const m = scenarioOf(s).muster;
  if (!m || s.outcome || !m.kinds.includes(kind) || (s.gold ?? 0) < U[kind].cost) return false;
  s.gold = (s.gold ?? 0) - U[kind].cost;
  if (s.tick === 0) placeRecruit(s, kind);
  else (s.training ??= []).push({ kind, ready: s.tick + U[kind].train * TICKS_PER_SECOND });
  return true;
}

/** A recruit takes the next free camp spot (spots are reused round-robin when all are taken). */
function placeRecruit(s: BattleState, kind: UnitKind): void {
  const sc = scenarioOf(s);
  const camp = sc.muster!.camp;
  const n = (s.raised = (s.raised ?? 0) + 1);
  const taken = (x: number, y: number) => Object.values(s.squads).some((q) => Math.floor(q.x) === x && Math.floor(q.y) === y);
  // Before the battle spots fill in order; during it a recruit appears at the free spot nearest the flag that is
  // out of the fighting (no enemy within 4 tiles), else at the safest one.
  const foes = alive(s, sc.player === 'atk' ? 'def' : 'atk');
  const safety = ([x, y]: [number, number]) => Math.min(99, ...foes.map((f) => Math.hypot(f.x - x - 0.5, f.y - y - 0.5)));
  const free = camp.filter(([x, y]) => !taken(x, y));
  const calm = free.filter((p) => safety(p) >= 4).sort((a, b) => Math.hypot(a[0] - sc.muster!.camp[0][0], a[1] - sc.muster!.camp[0][1]) - Math.hypot(b[0] - sc.muster!.camp[0][0], b[1] - sc.muster!.camp[0][1]));
  const spot = s.tick === 0 ? free[0] ?? camp[n % camp.length] : calm[0] ?? free.sort((a, b) => safety(b) - safety(a))[0] ?? camp[n % camp.length];
  addSquad(s, { side: sc.player, kind, name: `r_${kind}_${n}`, x: spot[0], y: spot[1] });
}

/** Field battles: income and recruits finishing their training. */
function runMuster(s: BattleState, sc: BattleScenario): void {
  if (!sc.muster) return;
  s.gold = (s.gold ?? 0) + sc.muster.income / (60 * TICKS_PER_SECOND);
  if (!s.training?.length) return;
  const done = s.training.filter((t) => t.ready <= s.tick);
  if (!done.length) return;
  s.training = s.training.filter((t) => t.ready > s.tick);
  for (const t of done) placeRecruit(s, t.kind);
}

/** Puts a new squad on the field (recruits, tests). Returns its id. */
export function spawnSquad(s: BattleState, q: SquadSpec): number {
  addSquad(s, q);
  return s.nextId - 1;
}

function addSquad(s: BattleState, q: SquadSpec): void {
  {
    const st = U[q.kind];
    const men = q.men ?? st.men;
    const id2 = s.nextId++;
    s.squads[id2] = {
      id: id2, side: q.side, kind: q.kind, name: q.name, x: q.x + 0.5, y: q.y + 0.5, hp: men * st.hp, maxHp: men * st.hp,
      morale: q.morale ?? 100, order: { t: 'hold' }, path: [], pathGoal: -1, pathEnd: -1, pathVersion: -1, cd: 0, busy: 0, routed: false,
      calm: 999, homeX: q.x + 0.5, homeY: q.y + 0.5, rangeAdd: q.range ?? 0, aura: !!q.aura,
    };
  }
}

// ---------- map queries ----------
export const idx = (s: BattleState, x: number, y: number) => y * s.w + x;
export const tileAt = (s: BattleState, x: number, y: number) => s.tiles[idx(s, Math.floor(x), Math.floor(y))];
const isWallTile = (t: number) => t === Tile.Wall || t === Tile.Tower || t === Tile.Gate || t === Tile.Hidden;
export const isBreakable = (t: number) => t === Tile.Wall || t === Tile.Tower || t === Tile.Gate || t === Tile.Hidden;

export function passable(s: BattleState, side: Side, i: number): boolean {
  const t = s.tiles[i];
  switch (t) {
    case Tile.Water:
    case Tile.House:
    case Tile.Cliff:
      return false;
    case Tile.Wall:
    case Tile.Tower:
      return side === 'def' || s.ladders.includes(i);
    case Tile.Gate:
      return side === 'def';
    case Tile.Hidden:
      return true;
    default:
      return true;
  }
}

function costOf(s: BattleState, side: Side, i: number): number {
  const t = s.tiles[i];
  const S = BATTLE.speed;
  if (side === 'atk' && s.works?.length && workAt(s, i)?.kind === 'palisade') return 1 / BATTLE.works.palisade.speed;
  if (t === Tile.Marsh) return 1 / S.marsh;
  if (t === Tile.Ford) return 1 / S.ford;
  if (side === 'atk' && (t === Tile.Wall || t === Tile.Tower || t === Tile.Hidden)) return 1 / S.ladder;
  if (t === Tile.Rough) return 1 / S.rough;
  if (t === Tile.Trees) return 1 / S.trees;
  if (t === Tile.Hill) return 1 / S.hill;
  if (t === Tile.Rubble || t === Tile.BrokenGate) return 1 / S.rubble;
  if (t === Tile.Road) return 1 / S.road;
  return 1;
}

/** A squad stands on top of a wall, tower or gate. */
export function onWall(s: BattleState, q: Squad): boolean {
  return isWallTile(tileAt(s, q.x, q.y));
}

/** A* over tiles (8 directions, no corner cutting). Returns tile indices after the start, or null. */
export function findPath(s: BattleState, side: Side, from: number, to: number): number[] | null {
  if (from === to) return [];
  if (!Number.isInteger(to) || to < 0 || to >= s.w * s.h || !passable(s, side, to)) return null;
  const n = s.w * s.h;
  const g = new Float64Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const open: number[] = [from];
  const f = new Float64Array(n).fill(Infinity);
  const tx = to % s.w;
  const ty = Math.floor(to / s.w);
  const hcost = (i: number) => Math.hypot((i % s.w) - tx, Math.floor(i / s.w) - ty) * 0.87;
  g[from] = 0;
  f[from] = hcost(from);
  const closed = new Uint8Array(n);
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
    const cur = open[bi];
    open.splice(bi, 1);
    if (cur === to) break;
    closed[cur] = 1;
    const cx = cur % s.w;
    const cy = Math.floor(cur / s.w);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
        const ni = ny * s.w + nx;
        if (closed[ni] || !passable(s, side, ni)) continue;
        if (dx && dy && (!passable(s, side, cy * s.w + nx) || !passable(s, side, ny * s.w + cx))) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1) * (costOf(s, side, ni) + costOf(s, side, cur)) * 0.5;
        if (ng < g[ni]) {
          g[ni] = ng;
          f[ni] = ng + hcost(ni);
          came[ni] = cur;
          if (!open.includes(ni)) open.push(ni);
        }
      }
  }
  if (came[to] < 0) return null;
  const out: number[] = [];
  for (let c = to; c !== from; c = came[c]) out.push(c);
  return out.reverse();
}

/** Nearest passable tile to (x, y) for this side (for move orders onto blocked tiles). */
function nearestPassable(s: BattleState, side: Side, x: number, y: number): number {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.tiles.length; i++) {
    if (!passable(s, side, i)) continue;
    const d = Math.hypot((i % s.w) + 0.5 - x, Math.floor(i / s.w) + 0.5 - y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const tileCenter = (s: BattleState, i: number) => ({ x: (i % s.w) + 0.5, y: Math.floor(i / s.w) + 0.5 });

export function alive(s: BattleState, side?: Side): Squad[] {
  return Object.values(s.squads).filter((q) => !side || q.side === side);
}

export function men(q: Squad): number {
  return Math.max(0, Math.ceil(q.hp / U[q.kind].hp - 1e-6));
}

// ---------- defence works ----------
/** Finished work on a tile. */
export function workAt(s: BattleState, tile: number): Work | undefined {
  return s.works?.find((w) => w.tile === tile && w.ready <= s.tick);
}

/** What the player can build in this battle: walls make cauldrons and repairs possible, open fields do not. */
export function workKinds(s: BattleState): WorkKind[] {
  if (!s.works) return [];
  return s.points === undefined ? ['palisade', 'pits'] : ['cauldron', 'palisade', 'pits', 'repair'];
}

/** Points (sieges) or gold (field battles) left for works. */
export function workFunds(s: BattleState): number {
  return s.points ?? s.gold ?? 0;
}

export const wallMaxHp = (t: number) => (t === Tile.Tower ? BATTLE.hp.tower : t === Tile.Gate ? BATTLE.hp.gate : BATTLE.hp.wall);

/** Whether this work can be built on this tile right now (money aside). */
export function canBuild(s: BattleState, kind: WorkKind, tile: number): boolean {
  if (!workKinds(s).includes(kind) || s.outcome || !Number.isInteger(tile) || tile < 0 || tile >= s.tiles.length) return false;
  const W = BATTLE.works;
  const t = s.tiles[tile];
  const c = tileCenter(s, tile);
  // One thing per tile, except that masons can patch the wall under a cauldron.
  if (s.works!.some((w) => w.tile === tile && (kind === 'repair' ? w.kind === 'repair' : w.kind !== 'repair'))) return false;
  if (kind === 'cauldron') {
    if (!isWallTile(t) || t === Tile.Hidden || !facesOutside(s, tile)) return false;
  } else if (kind === 'repair') {
    if (!isBreakable(t) || s.hp[tile] >= wallMaxHp(t)) return false;
  } else {
    const soft = t === Tile.Grass || t === Tile.Rough || t === Tile.Hill;
    if (!soft && !(kind === 'palisade' && (t === Tile.Road || t === Tile.Court || t === Tile.Rubble || t === Tile.BrokenGate))) return false;
    if (dist(c, s.flag) <= W.flagGap) return false;
    const gap = s.tick === 0 ? W.foeGapStart : W.foeGap;
    if (alive(s, 'atk').some((q) => dist(q, c) < gap)) return false;
  }
  return s.tick === 0 || alive(s, 'def').some((q) => !q.routed && dist(q, c) <= W.builders);
}

/** A wall piece with ground outside the walls right next to it. */
function facesOutside(s: BattleState, tile: number): boolean {
  const inside = insideMask(s);
  const x = tile % s.w;
  const y = Math.floor(tile / s.w);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
    const ni = idx(s, nx, ny);
    if (!inside[ni] && !isWallTile(s.tiles[ni]) && passable(s, 'atk', ni)) return true;
  }
  return false;
}

function build(s: BattleState, kind: WorkKind, tile: number): boolean {
  const W = BATTLE.works[kind];
  if (!canBuild(s, kind, tile) || workFunds(s) < W.cost) return false;
  if (s.points !== undefined) s.points -= W.cost;
  else s.gold = (s.gold ?? 0) - W.cost;
  s.works!.push({ kind, tile, ready: s.tick === 0 ? 0 : s.tick + W.build, left: 'uses' in W ? W.uses : W.hp, cd: 0 });
  if (s.tick === 0 && kind === 'palisade') s.mapVersion++;
  return true;
}

/** Works do their job: cauldrons pour, stakes hold men up, pits swallow them, masons finish repairs. */
function runWorks(s: BattleState): void {
  if (!s.works) return;
  const W = BATTLE.works;
  if (s.points !== undefined) s.points += W.income / (60 * TICKS_PER_SECOND);
  const gone = new Set<Work>();
  for (const w of s.works) {
    if (w.ready > s.tick) continue;
    const c = tileCenter(s, w.tile);
    if (w.kind === 'repair') {
      // A piece that fell in the meantime is past mending.
      if (isBreakable(s.tiles[w.tile])) s.hp[w.tile] = Math.min(wallMaxHp(s.tiles[w.tile]), s.hp[w.tile] + w.left);
      gone.add(w);
    } else if (w.kind === 'cauldron') {
      if (!isBreakable(s.tiles[w.tile])) { gone.add(w); continue; }
      if (w.cd > 0) { w.cd--; continue; }
      if (!alive(s, 'def').some((q) => !q.routed && dist(q, c) <= W.cauldron.crew)) continue;
      const inside = insideMask(s);
      const below = alive(s, 'atk').filter((q) => !q.routed && dist(q, c) <= W.cauldron.reach && !onWall(s, q) && !inside[tileIndexAt(s, q.x, q.y)]);
      if (!below.length) continue;
      s.fx.push({ k: 'pour', x0: c.x, y0: c.y, x1: below[0].x, y1: below[0].y, t: s.tick });
      for (const q of below) damage(s, q, q.maxHp * W.cauldron.bite, null);
      w.cd = W.cauldron.reload;
      if (--w.left <= 0) gone.add(w);
    } else if (w.kind === 'palisade') {
      if (w.ready === s.tick) s.mapVersion++;
      for (const q of alive(s, 'atk')) {
        if (tileIndexAt(s, q.x, q.y) !== w.tile) continue;
        w.left -= men(q) * W.palisade.hack;
        if (q.kind === 'knights') damage(s, q, q.maxHp * W.palisade.horse, null);
      }
      if (w.left <= 0) { gone.add(w); s.mapVersion++; }
    } else {
      for (const q of alive(s, 'atk')) {
        if (w.left <= 0 || q.routed || w.hit?.includes(q.id) || dist(q, c) > 0.6) continue;
        (w.hit ??= []).push(q.id);
        q.stuck = s.tick + W.pits.stuck;
        s.fx.push({ k: 'trap', x0: c.x, y0: c.y, x1: c.x, y1: c.y, t: s.tick });
        damage(s, q, q.maxHp * W.pits.bite, null);
        w.left--;
      }
      if (w.left <= 0) gone.add(w);
    }
  }
  if (gone.size) s.works = s.works.filter((w) => !gone.has(w));
}

// ---------- commands ----------
export function dispatchBattle(s: BattleState, cmd: BattleCommand): boolean {
  if (cmd.type === 'recruit') return recruit(s, cmd.kind);
  if (cmd.type === 'work') return build(s, cmd.kind, cmd.tile);
  if (cmd.type === 'dismiss') {
    const d = s.squads[cmd.id];
    const sc = scenarioOf(s);
    if (!sc.muster || s.tick > 0 || !d || d.side !== sc.player || !d.name.startsWith('r_') || d.carried) return false;
    delete s.squads[cmd.id];
    s.gold = (s.gold ?? 0) + U[d.kind].cost;
    return true;
  }
  const q = s.squads[cmd.id];
  if (!q || q.routed || s.outcome) return false;
  if (cmd.type === 'stance') {
    q.stance = cmd.stance;
    return true;
  }
  const o = cmd.order;
  if (o.t === 'siege' && q.kind !== 'ram' && q.kind !== 'catapult' && q.kind !== 'cannon') return false;
  if (o.t === 'siege' && (!isBreakable(s.tiles[o.tile]) || (q.kind === 'ram' && s.tiles[o.tile] !== Tile.Gate))) return false;
  if (o.t === 'ladder' && (q.kind !== 'ladders' || s.tiles[o.tile] !== Tile.Wall)) return false;
  if (o.t === 'attack' && (!s.squads[o.id] || s.squads[o.id].side === q.side)) return false;
  if (o.t === 'open' && (q.side !== 'atk' || s.tiles[o.tile] !== Tile.Gate || U[q.kind].melee <= 0 || U[q.kind].ranged > 0)) return false;
  if (o.t === 'move' && !(Number.isFinite(o.x) && Number.isFinite(o.y))) return false;
  if ((o.t === 'siege' || o.t === 'ladder' || o.t === 'open') && !(Number.isInteger(o.tile) && o.tile >= 0 && o.tile < s.tiles.length)) return false;
  q.order = o;
  q.busy = 0;
  q.pathGoal = -1;
  return true;
}

// ---------- tick ----------
export interface TickOptions {
  /** Sides run by the AI (default: the side the player does not command). */
  ai?: Side[];
}

export function tickBattle(s: BattleState, opt: TickOptions = {}): void {
  if (s.outcome) return;
  const sc = scenarioOf(s);
  const aiSides = opt.ai ?? [sc.player === 'atk' ? 'def' : 'atk'];
  s.tick++;
  if (s.tick % 10 === 1) for (const side of aiSides) runAi(s, side);
  runEvents(s, sc);
  runMuster(s, sc);
  for (const q of alive(s)) if (s.squads[q.id]) actSquad(s, q);
  runWorks(s);
  separate(s);
  s.fx = s.fx.filter((f) => s.tick - f.t < 14);
  s.fires = s.fires.filter((f) => f.until > s.tick);
  checkOutcome(s, sc);
}

/**
 * Index of the next enemy wave (a pending spawn event with squads of the side the player does not command),
 * offered only while the field is clear: no enemy squad that can still fight. Null when there is nothing to skip to.
 */
export function nextEnemyWave(s: BattleState): number | null {
  if (s.outcome) return null;
  const sc = scenarioOf(s);
  const foe: Side = sc.player === 'atk' ? 'def' : 'atk';
  const fighting = alive(s, foe).some((q) => !q.routed && (U[q.kind].melee > 0 || U[q.kind].ranged > 0));
  if (fighting) return null;
  let best: number | null = null;
  sc.events.forEach((e, i) => {
    if (e.kind !== 'spawn' || s.eventsDone.includes(i) || !e.squads.some((q) => q.side === foe)) return;
    if (best === null || e.tick < sc.events[best].tick) best = i;
  });
  return best;
}

/** Runs the battle until the next enemy wave arrives (the same ticks as normal play, just at once). Returns ticks run. */
export function skipToNextWave(s: BattleState, opt: TickOptions = {}): number {
  const wave = nextEnemyWave(s);
  if (wave === null) return 0;
  let n = 0;
  while (!s.outcome && !s.eventsDone.includes(wave) && n < 20000) { tickBattle(s, opt); n++; }
  return n;
}

function runEvents(s: BattleState, sc: BattleScenario): void {
  sc.events.forEach((e, i) => {
    if (s.eventsDone.includes(i) || s.tick < e.tick) return;
    s.eventsDone.push(i);
    s.notes.push(i);
    if (e.kind === 'spawn') for (const q of e.squads) addSquad(s, q);
    if (e.kind === 'morale')
      for (const q of alive(s, e.side)) {
        q.morale = Math.max(0, Math.min(130, q.morale + e.amount));
        if (q.morale >= BATTLE.routAt + 10) q.routed = false;
        else if (q.morale < BATTLE.routAt) q.routed = true;
      }
    if (e.kind === 'tiles') {
      for (const [x, y, ch] of e.set) s.tiles[idx(s, x, y)] = CHAR[ch];
      s.mapVersion++;
    }
    if (e.kind === 'fire') {
      for (let k = 0; k < 9; k++) s.fires.push({ x: e.x - 2 + (k % 3) * 2, y: e.y - 2 + Math.floor(k / 3) * 2, until: s.tick + 900 });
      for (const q of alive(s, 'def'))
        if (dist(q, e) <= e.radius) {
          damage(s, q, q.maxHp * e.damage, null);
          q.morale -= e.morale;
          if (q.morale < BATTLE.routAt) q.routed = true;
        }
    }
  });
}

function actSquad(s: BattleState, q: Squad): void {
  if (q.held) {
    if (s.tick < q.held) return void q.calm++;
    q.held = 0;
  }
  if (q.wave !== undefined && !s.notes.includes(q.wave)) s.notes.push(q.wave);
  q.calm++;
  if (q.cd > 0) q.cd--;
  if (q.stuck) {
    if (s.tick < q.stuck) return;
    q.stuck = 0;
  }
  if (q.calm > 30 && !q.routed) q.morale = Math.min(130, q.morale + BATTLE.moraleRegen);
  if (!q.aura && s.tick % 5 === 0 && Object.values(s.squads).some((l) => l.aura && l.side === q.side && dist(l, q) < 4)) {
    q.morale = Math.min(130, q.morale + BATTLE.auraRegen * 5);
    if (q.routed && q.morale > BATTLE.routAt + 15) q.routed = false;
  }
  if (q.routed) return flee(s, q);
  const st = U[q.kind];
  const o = q.order;

  if (q.kind === 'catapult' || q.kind === 'cannon') {
    let tile = o.t === 'siege' && isBreakable(s.tiles[o.tile]) ? o.tile : -1;
    if (tile < 0 && o.t !== 'move' && q.side === 'atk') tile = nearestWall(s, q, st.range);
    if (o.t === 'move') {
      if (moveTo(s, q, tileIndexAt(s, o.x, o.y))) return;
      q.order = { t: 'hold' };
      return;
    }
    if (tile < 0) return;
    const c = tileCenter(s, tile);
    if (dist(q, c) > st.range) return void moveTo(s, q, tile, st.range - 1);
    if (q.cd === 0) {
      q.cd = st.reload;
      s.fx.push({ k: q.kind === 'cannon' ? 'ball' : 'stone', x0: q.x, y0: q.y, x1: c.x, y1: c.y, t: s.tick });
      hitWall(s, tile, st.siege * (0.85 + nextFloat(s.rng) * 0.3) * (men(q) / st.men));
      for (const t of alive(s)) if (t.side !== q.side && dist(t, c) < 1.2) damage(s, t, t.maxHp * 0.06, q);
    }
    return;
  }

  if (q.kind === 'ram') {
    if (o.t === 'move') {
      if (moveTo(s, q, tileIndexAt(s, o.x, o.y))) return;
      q.order = { t: 'hold' };
      return;
    }
    if (o.t !== 'siege' || s.tiles[o.tile] !== Tile.Gate) return;
    const c = tileCenter(s, o.tile);
    if (dist(q, c) > 1.65) return void moveTo(s, q, o.tile, 1);
    hitWall(s, o.tile, st.siege * men(q));
    if (s.tick % 8 === 0) s.fx.push({ k: 'hit', x0: c.x, y0: c.y, x1: c.x, y1: c.y, t: s.tick });
    q.calm = 0;
    return;
  }

  if (q.kind === 'ladders' && o.t === 'ladder') {
    if (s.tiles[o.tile] !== Tile.Wall || s.ladders.includes(o.tile)) {
      if (!s.ladders.includes(o.tile)) q.order = { t: 'hold' };
      else if (dist(q, tileCenter(s, o.tile)) > 1.65) moveTo(s, q, o.tile, 1); // someone else's ladder: walk to its foot first
      else becomeInfantry(s, q, o.tile);
      return;
    }
    const c = tileCenter(s, o.tile);
    if (dist(q, c) > 1.65) return void moveTo(s, q, o.tile, 1);
    q.busy++;
    if (q.busy >= BATTLE.ladderTicks) {
      s.ladders.push(o.tile);
      s.mapVersion++;
      becomeInfantry(s, q, o.tile);
    }
    return;
  }

  // Missile troops.
  if (st.ranged > 0) {
    const range = st.range + q.rangeAdd + rangeBonus(s, q);
    let target = o.t === 'attack' ? s.squads[o.id] : undefined;
    if (o.t === 'move') {
      if (moveTo(s, q, tileIndexAt(s, o.x, o.y))) return;
      q.order = { t: 'hold' };
    }
    if (target && dist(q, target) > range) {
      // Shooters on a wall keep their post: they fire at whoever comes into range instead of climbing down.
      if (!(q.side === 'def' && onWall(s, q)) && q.stance !== 'hold' && moveTo(s, q, tileIndexAt(s, target.x, target.y), range - 0.5)) return;
      target = undefined; // cannot or should not get closer: shoot whoever is in range instead
    }
    if (!target || dist(q, target) > range) target = nearestEnemy(s, q, range);
    if (!target) return;
    const meleeT = dist(q, target) <= BATTLE.meleeRange && canMelee(s, q, target);
    if (meleeT) return void meleeHit(s, q, target);
    if (q.cd === 0) {
      q.cd = st.reload;
      const dmg = st.ranged * st.reload * men(q) * (0.8 + nextFloat(s.rng) * 0.4) * (fieldRules(s) ? (1 + BATTLE.vetBonus * vetLevel(q)) * BATTLE.fieldRanged : 1);
      damage(s, target, dmg * missileMod(s, target, 'pierce' in st), q);
      s.fx.push({ k: q.kind === 'gunners' ? 'shot' : 'arrow', x0: q.x, y0: q.y, x1: target.x, y1: target.y, t: s.tick });
    }
    return;
  }

  if (o.t === 'open') {
    if (s.tiles[o.tile] !== Tile.Gate) {
      q.order = { t: 'hold' };
      return;
    }
    const c = tileCenter(s, o.tile);
    const inside = insideMask(s);
    // Walk to the inner side of the gate, then lift the bar.
    if (dist(q, c) > 1.65 || !inside[tileIndexAt(s, q.x, q.y)]) {
      // The gate's neighbour on our side: inside the walls and reachable (two-ring castles have two inner sides).
      let spot = -1;
      let best = Infinity;
      const gx = o.tile % s.w;
      const gy = Math.floor(o.tile / s.w);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
          const ni = idx(s, nx, ny);
          if (!inside[ni] || !passable(s, 'atk', ni)) continue;
          const p = findPath(s, 'atk', tileIndexAt(s, q.x, q.y), ni);
          if (p && p.length < best) { best = p.length; spot = ni; }
        }
      if (spot < 0 || !moveTo(s, q, spot)) q.order = { t: 'hold' };
      return;
    }
    q.busy++;
    q.calm = 0;
    if (q.busy >= BATTLE.openTicks) {
      s.tiles[o.tile] = Tile.BrokenGate;
      s.hp[o.tile] = 0;
      s.mapVersion++;
      s.opened.push(o.tile);
      s.alarm = true;
      q.busy = 0;
      q.order = { t: 'hold' };
    }
    return;
  }

  // Melee troops (also attackers coming off ladders).
  if (o.t === 'move') {
    // An attacking player's men on the march defend themselves: whoever blocks the way within reach is fought first.
    // (Only in battles where the player attacks, for now: with this rule on for defenders or for the AI, three
    // defence battles tipped over. Rebalance them before making it general.)
    if (q.side === 'atk' && scenarioOf(s).player === 'atk')
      for (const t of Object.values(s.squads))
      if (t.side !== q.side && !t.routed && dist(q, t) <= BATTLE.meleeRange && canMelee(s, q, t)) return void meleeHit(s, q, t);
    if (moveTo(s, q, tileIndexAt(s, o.x, o.y))) {
      dropStones(s, q);
      return;
    }
    q.order = { t: 'hold' };
  }
  let target = o.t === 'attack' ? s.squads[o.id] : undefined;
  if (!target) {
    if (o.t === 'attack') q.order = { t: 'hold' };
    target = nearestEnemy(s, q, engageRadius(q), true);
  }
  if (!target) return void dropStones(s, q);
  if (dist(q, target) <= BATTLE.meleeRange && canMelee(s, q, target)) return void meleeHit(s, q, target);
  if (dropStones(s, q)) return;
  if (q.stance === 'hold' && o.t !== 'attack') return; // holds its ground: fights only what comes to it
  if (moveTo(s, q, tileIndexAt(s, target.x, target.y), 0.9)) return;
  // The ordered target is out of reach (behind a wall): at least fight whoever stands next to us.
  for (const t of Object.values(s.squads))
    if (t.side !== q.side && dist(q, t) <= BATTLE.meleeRange && canMelee(s, q, t)) return void meleeHit(s, q, t);
  // Nobody to hit and no way to the target: stop staring at the wall, so the player or the AI gives a new order.
  if (o.t === 'attack') q.order = { t: 'hold' };
}

function becomeInfantry(s: BattleState, q: Squad, tile: number): void {
  // Same men, now counted with infantry strength per man.
  const k = U.infantry.hp / U[q.kind].hp;
  q.hp *= k;
  q.maxHp *= k;
  q.kind = 'infantry';
  q.busy = 0;
  const c = tileCenter(s, tile);
  q.order = { t: 'move', x: c.x, y: c.y };
  q.pathGoal = -1;
}

export function rangeBonus(s: BattleState, q: Squad): number {
  const t = tileAt(s, q.x, q.y);
  return t === Tile.Tower ? BATTLE.towerRange : isWallTile(t) ? BATTLE.wallRange : t === Tile.Hill ? BATTLE.hillRange : 0;
}

function missileMod(s: BattleState, t: Squad, pierce = false): number {
  // Bolts that pierce leave only a third of the armour's protection.
  let m = pierce ? 1 - (1 - U[t.kind].missileTaken) * BATTLE.pierceKeeps : U[t.kind].missileTaken;
  const tt = tileAt(s, t.x, t.y);
  if (isWallTile(tt) && t.side === 'def') m *= BATTLE.wallCover;
  if (tt === Tile.Trees) m *= BATTLE.treeCover;
  return m;
}

/**
 * Melee needs both on the wall or both below. A ladder bridges the gap, and so do the stairs on the inner side:
 * a squad standing inside the walls can fight the men on the wall-walk above it.
 */
function canMelee(s: BattleState, a: Squad, b: Squad): boolean {
  if (onWall(s, a) === onWall(s, b)) return true;
  const ia = idx(s, Math.floor(a.x), Math.floor(a.y));
  const ib = idx(s, Math.floor(b.x), Math.floor(b.y));
  if (s.ladders.includes(ia) || s.ladders.includes(ib)) return true;
  const inside = insideMask(s);
  return !!inside[onWall(s, a) ? ib : ia];
}

/** Defenders on a wall hurt attackers at its foot. Returns true when it did. */
function dropStones(s: BattleState, q: Squad): boolean {
  if (q.side !== 'def' || !onWall(s, q) || q.cd > 0) return false;
  for (const t of alive(s, 'atk'))
    if (!t.routed && dist(q, t) <= 1.6 && !onWall(s, t) && !insideMask(s)[tileIndexAt(s, t.x, t.y)]) {
      q.cd = 10;
      damage(s, t, Math.max(U[q.kind].melee, 0.03) * 10 * men(q) * BATTLE.wallDrop * U[t.kind].missileTaken, q);
      s.fx.push({ k: 'stone', x0: q.x, y0: q.y, x1: t.x, y1: t.y, t: s.tick });
      return true;
    }
  return false;
}

function meleeHit(s: BattleState, q: Squad, t: Squad): void {
  const st = U[q.kind];
  let dmg = st.melee * men(q) * (0.8 + nextFloat(s.rng) * 0.4);
  const ground = tileAt(s, q.x, q.y);
  if (ground === Tile.Marsh || ground === Tile.Ford) dmg *= BATTLE.footing;
  // Fighting while climbing through stakes is worse still: that is what they are for.
  if (q.side === 'atk' && s.works?.length && workAt(s, tileIndexAt(s, q.x, q.y))?.kind === 'palisade') dmg *= BATTLE.works.palisade.tangled;
  const field = fieldRules(s);
  if (field) dmg *= (1 + BATTLE.vetBonus * vetLevel(q)) * flankMult(t, q);
  // A charge: horsemen that ran up hit hard once; braced spears (met from the front) turn it back on the riders.
  if (field && 'charge' in st && (q.run ?? 0) >= BATTLE.chargeRun) {
    if (t.kind === 'spearmen' && flankMult(t, q) === 1) damage(s, q, q.maxHp * BATTLE.braceHurts, t);
    else {
      // The impact itself takes a bite of the target's strength, on top of the blow.
      dmg = dmg * BATTLE.chargeMult + t.maxHp * BATTLE.chargeBite * (BATTLE.vs[q.kind]?.[t.kind] ?? 1) * U[t.kind].armor;
      t.morale -= BATTLE.chargeShock;
      s.fx.push({ k: 'hit', x0: q.x, y0: q.y, x1: t.x, y1: t.y, t: s.tick });
    }
    q.run = 0;
    if (!s.squads[q.id]) return;
  }
  q.face = Math.atan2(t.y - q.y, t.x - q.x);
  q.run = 0; // a squad that struck has stopped running
  if (onWall(s, t) && t.side === 'def' && !onWall(s, q) && !insideMask(s)[tileIndexAt(s, q.x, q.y)]) dmg *= BATTLE.wallCover;
  dmg *= (BATTLE.vs[q.kind]?.[t.kind] ?? 1) * U[t.kind].armor;
  damage(s, t, dmg, q);
}

function damage(s: BattleState, t: Squad, dmg: number, by: Squad | null): void {
  if (t.routed) dmg *= BATTLE.routedTaken;
  const before = men(t);
  t.hp -= dmg;
  t.calm = 0;
  if (by) {
    by.xp = (by.xp ?? 0) + Math.max(0, before - men(t));
  }
  if (t.held) t.held = s.tick; // a camp under fire joins the fight
  if (t.side === 'def') s.alarm = true;
  if (by) by.calm = 0;
  t.morale -= (dmg / t.maxHp) * 100 * BATTLE.moralePerPercent;
  if (t.hp <= 0.5) {
    delete s.squads[t.id];
    return;
  }
  if (t.morale < BATTLE.routAt && !t.routed) rout(s, t);
}

/** A squad breaks and runs; friends close by see it and lose heart (which can break them too). */
function rout(s: BattleState, t: Squad): void {
  t.routed = true;
  t.order = { t: 'hold' };
  t.pathGoal = -1;
  if (!fieldRules(s)) return;
  for (const f of Object.values(s.squads)) {
    if (f.side !== t.side || f.routed || f === t || f.aura || dist(f, t) > BATTLE.routShockRadius) continue;
    f.morale -= BATTLE.routShock;
    if (f.morale < BATTLE.routAt) rout(s, f);
  }
}

function hitWall(s: BattleState, tile: number, dmg: number): void {
  if (!isBreakable(s.tiles[tile])) return;
  s.hp[tile] -= dmg;
  if (s.hp[tile] > 0) return;
  s.hp[tile] = 0;
  s.tiles[tile] = s.tiles[tile] === Tile.Gate ? Tile.BrokenGate : Tile.Rubble;
  s.ladders = s.ladders.filter((l) => l !== tile);
  s.mapVersion++;
  // Anyone standing on the collapsing piece is hurt.
  for (const q of alive(s)) if (idx(s, Math.floor(q.x), Math.floor(q.y)) === tile) damage(s, q, q.maxHp * 0.3, null);
}

function nearestEnemy(s: BattleState, q: Squad, range: number, needReach = false): Squad | undefined {
  let best: Squad | undefined;
  let bd = range;
  for (const t of Object.values(s.squads)) {
    if (t.side === q.side || t.held) continue; // the camp is out of reach unless ordered at it
    const d = dist(q, t);
    if (d > bd) continue;
    if (needReach && !canMelee(s, q, t) && d <= BATTLE.meleeRange) continue;
    if (needReach && d > BATTLE.meleeRange && !reachable(s, q, t)) continue;
    bd = d;
    best = t;
  }
  return best;
}

function reachable(s: BattleState, q: Squad, t: Squad): boolean {
  const ti = tileIndexAt(s, t.x, t.y);
  const from = tileIndexAt(s, q.x, q.y);
  if (passable(s, q.side, ti)) {
    const p = findPath(s, q.side, from, ti);
    return !!p && p.length < 18;
  }
  // The target stands where we cannot go (a wall-walk): good enough if we can get next to it and fight from there.
  const tx = ti % s.w;
  const ty = Math.floor(ti / s.w);
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = tx + dx;
      const ny = ty + dy;
      if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const ni = idx(s, nx, ny);
      if (!passable(s, q.side, ni) || !insideMask(s)[ni]) continue;
      const p = findPath(s, q.side, from, ni);
      if (p && p.length < 18) return true;
    }
  return false;
}

function nearestWall(s: BattleState, q: Squad, range: number): number {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.tiles.length; i++) {
    if (!isBreakable(s.tiles[i])) continue;
    const c = tileCenter(s, i);
    const d = dist(q, c);
    if (d > range + 6) continue;
    // Prefer pieces with defenders on them, then the closest.
    const manned = alive(s, 'def').some((t) => dist(t, c) < 0.9) ? -5 : 0;
    if (d + manned < bd) { bd = d + manned; best = i; }
  }
  return best;
}

export function tileIndexAt(s: BattleState, x: number, y: number): number {
  return idx(s, Math.max(0, Math.min(s.w - 1, Math.floor(x))), Math.max(0, Math.min(s.h - 1, Math.floor(y))));
}

/**
 * Walks toward tile `goal` and stops `within` tiles of its centre (0 = on it). Returns false when already there
 * or when no path exists.
 */
function moveTo(s: BattleState, q: Squad, goal: number, within = 0): boolean {
  const gc = tileCenter(s, goal);
  if (dist(q, gc) <= Math.max(0.15, within)) return false;
  let target = goal;
  if (!passable(s, q.side, goal)) {
    if (within < 0.9) target = nearestPassable(s, q.side, gc.x, gc.y);
    else {
      // Stand next to it (rams at the gate, ladders at the wall).
      let bd = Infinity;
      const gx = goal % s.w;
      const gy = Math.floor(goal / s.w);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
          const ni = idx(s, nx, ny);
          if (!passable(s, q.side, ni)) continue;
          const p = findPath(s, q.side, tileIndexAt(s, q.x, q.y), ni);
          if (p && p.length < bd) { bd = p.length; target = ni; }
        }
      if (target === goal) return false;
    }
  }
  if (q.pathGoal !== target || q.pathVersion !== s.mapVersion) {
    const from = tileIndexAt(s, q.x, q.y);
    let end = target;
    let p = findPath(s, q.side, from, target);
    if (!p) {
      // Unreachable for now (a gate in the way): get as close as the walls allow.
      end = closestReachable(s, q.side, from, gc);
      p = end === from ? [] : findPath(s, q.side, from, end);
    }
    q.pathGoal = target;
    q.pathVersion = s.mapVersion;
    q.pathEnd = end;
    q.path = p ?? [];
    if (!p) return false;
  }
  if (!q.path.length) {
    // Last step: settle on the centre of the tile the path ended on (never cut straight to an unreachable goal).
    const c = tileCenter(s, q.pathEnd);
    if (dist(q, c) < 0.1 || tileIndexAt(s, q.x, q.y) !== q.pathEnd) return false;
    q.path = [q.pathEnd];
  }
  const next = tileCenter(s, q.path[0]);
  const here = tileIndexAt(s, q.x, q.y);
  const sp = U[q.kind].speed / costOf(s, q.side, here);
  const d = dist(q, next);
  if (d > 0.01) q.face = Math.atan2(next.y - q.y, next.x - q.x);
  // No horse gathers speed in a marsh, a ford or among stakes.
  const deep = s.tiles[here] === Tile.Marsh || s.tiles[here] === Tile.Ford || (q.side === 'atk' && workAt(s, here)?.kind === 'palisade');
  q.run = deep ? 0 : (q.run ?? 0) + Math.min(d, sp);
  if (d <= sp) {
    q.x = next.x;
    q.y = next.y;
    q.path.shift();
  } else {
    q.x += ((next.x - q.x) / d) * sp;
    q.y += ((next.y - q.y) / d) * sp;
  }
  return true;
}

/**
 * Open-field rules (flanks, charges, panic spreading, veterans) apply in field battles only: the siege battles
 * were balanced without them and tip over with any of them (measured 19. 12.).
 */
const fieldRules = (s: BattleState) => !!scenarioOf(s).muster;

/** Veteran level 0..3 from enemy men killed. */
export function vetLevel(q: Squad): number {
  const xp = q.xp ?? 0;
  return BATTLE.vetXp.filter((t) => xp >= t).length;
}

/** Where a blow lands relative to the target's heading: 1 front, flank or rear multiplier. */
export function flankMult(t: Squad, from: { x: number; y: number }): number {
  if (t.face === undefined) return 1;
  let a = Math.abs(Math.atan2(from.y - t.y, from.x - t.x) - t.face);
  if (a > Math.PI) a = 2 * Math.PI - a;
  return a < Math.PI / 3 ? 1 : a < (2 * Math.PI) / 3 ? BATTLE.flank : BATTLE.rear;
}

/** Reachable tile (flood fill over passable tiles) closest to point p. */
function closestReachable(s: BattleState, side: Side, from: number, p: { x: number; y: number }): number {
  const seen = new Uint8Array(s.w * s.h);
  const queue = [from];
  seen[from] = 1;
  let best = from;
  let bd = dist(tileCenter(s, from), p);
  while (queue.length) {
    const i = queue.shift()!;
    const d = dist(tileCenter(s, i), p);
    if (d < bd - 1e-6) { bd = d; best = i; }
    const x = i % s.w;
    const y = Math.floor(i / s.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const ni = ny * s.w + nx;
      if (seen[ni] || !passable(s, side, ni)) continue;
      seen[ni] = 1;
      queue.push(ni);
    }
  }
  return best;
}

function flee(s: BattleState, q: Squad): void {
  if (q.side === 'def') {
    moveTo(s, q, tileIndexAt(s, s.flag.x, s.flag.y), 1.5);
    return;
  }
  const home = tileIndexAt(s, q.homeX, q.homeY);
  if (!moveTo(s, q, home)) delete s.squads[q.id];
}

/** Squads of one side gently push apart so they do not stack on one spot. */
function separate(s: BattleState): void {
  const list = alive(s);
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.side !== b.side) continue;
      const d = dist(a, b);
      if (d >= 0.7 || d === 0) continue;
      const push = (0.7 - d) * 0.08;
      const nx = (a.x - b.x) / d;
      const ny = (a.y - b.y) / d;
      nudge(s, a, nx * push, ny * push);
      nudge(s, b, -nx * push, -ny * push);
    }
}

function nudge(s: BattleState, q: Squad, dx: number, dy: number): void {
  const x = q.x + dx;
  const y = q.y + dy;
  if (x < 0.1 || y < 0.1 || x > s.w - 0.1 || y > s.h - 0.1) return;
  if (tileIndexAt(s, x, y) !== tileIndexAt(s, q.x, q.y) && !passable(s, q.side, tileIndexAt(s, x, y))) return;
  q.x = x;
  q.y = y;
}

function checkOutcome(s: BattleState, sc: BattleScenario): void {
  // Only squads that can fight keep an attack alive: guns and engines left alone on the field do not.
  const atk = alive(s, 'atk').filter((q) => !q.routed && (U[q.kind].melee > 0 || U[q.kind].ranged > 0));
  const def = alive(s, 'def').filter((q) => !q.routed);
  // Reinforcements still on their way keep the battle open.
  const coming = (side: Side) =>
    sc.events.some((e, i) => e.kind === 'spawn' && !s.eventsDone.includes(i) && e.squads.some((q) => q.side === side)) ||
    (side === sc.player && !!s.training?.length);
  if (!atk.length && !coming('atk')) s.outcome = { winner: 'def', reason: 'routed' };
  else if (!def.length && !coming('def')) s.outcome = { winner: 'atk', reason: 'routed' };
  if (s.outcome) return;
  // Standing near the flag is enough (squads drift while they fight); defenders block from the same distance.
  const holding = atk.some((q) => dist(q, s.flag) <= BATTLE.holdRadius && q.kind !== 'ram');
  const blocked = def.some((q) => dist(q, s.flag) <= BATTLE.captureRadius);
  s.capture = holding && !blocked ? s.capture + 1 : Math.max(0, s.capture - 2);
  if (s.capture >= BATTLE.captureTicks) s.outcome = { winner: 'atk', reason: 'flag' };
  else if (s.tick >= sc.timeLimit) s.outcome = { winner: 'def', reason: 'time' };
}

// ---------- AI ----------
/** True when the attackers have a way in: broken gate, rubble or a raised ladder. */
export function breached(s: BattleState): boolean {
  return s.ladders.length > 0 || s.tiles.some((t) => t === Tile.Rubble || t === Tile.BrokenGate || t === Tile.Hidden);
}

let insideCache: { key: string; mask: Uint8Array } | null = null;
/**
 * Tiles inside the walls: everything the attackers cannot reach from where they started without crossing a
 * wall, tower, gate or hidden way (judged on the original map, so breaches do not change it).
 */
export function insideMask(s: BattleState): Uint8Array {
  const key = s.scenario;
  if (insideCache?.key === key) return insideCache.mask;
  const sc = scenarioOf(s);
  const orig = sc.map;
  const solid = (i: number) => '#OGLH'.includes(orig[Math.floor(i / s.w)][i % s.w]);
  const outside = new Uint8Array(s.w * s.h);
  // Seeds are the attackers present at the start only. A scenario with attackers on two sides of a wall (Alesia)
  // must start with at least one squad on each side; squads that arrive by a spawn event are not counted.
  const stack = sc.squads.filter((q) => q.side === 'atk' && !q.inside).map((q) => q.y * s.w + q.x);
  while (stack.length) {
    const i = stack.pop()!;
    if (outside[i] || solid(i)) continue;
    outside[i] = 1;
    const x = i % s.w;
    const y = Math.floor(i / s.w);
    if (x > 0) stack.push(i - 1);
    if (x < s.w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - s.w);
    if (y < s.h - 1) stack.push(i + s.w);
  }
  const mask = new Uint8Array(s.w * s.h);
  for (let i = 0; i < mask.length; i++) mask[i] = !outside[i] && !solid(i) ? 1 : 0;
  insideCache = { key, mask };
  return mask;
}

function runAi(s: BattleState, side: Side): void {
  const sc = scenarioOf(s);
  const mine = alive(s, side).filter((q) => !q.routed && !q.held);
  // Field battles: the flag holder's side guards it, the other side advances on it (whoever the player commands).
  if (sc.muster && side === 'def') fieldAi(s, side, mine);
  else if (sc.muster) fieldAttackAi(s, side, mine);
  else if (side === 'atk') attackAi(s, sc, mine);
  else defendAi(s, mine);
}

function attackAi(s: BattleState, sc: BattleScenario, mine: Squad[]): void {
  const flagTile = tileIndexAt(s, s.flag.x, s.flag.y);
  const claimed = new Set(mine.filter((q) => q.order.t === 'ladder').map((q) => (q.order as { tile: number }).tile));
  const storm = s.tick >= sc.stormAfter || breached(s);
  for (const q of mine) {
    const o = q.order;
    if (q.kind === 'ram') {
      if (o.t === 'siege' && s.tiles[o.tile] === Tile.Gate) continue;
      const gate = reachableGate(s, q);
      q.order = gate >= 0 ? { t: 'siege', tile: gate } : { t: 'hold' };
      continue;
    }
    if (q.kind === 'catapult' || q.kind === 'cannon') {
      if (o.t === 'siege' && isBreakable(s.tiles[o.tile])) continue;
      const w = nearestWall(s, q, U[q.kind].range);
      q.order = w >= 0 ? { t: 'siege', tile: w } : { t: 'hold' };
      continue;
    }
    if (q.kind === 'ladders') {
      if (o.t === 'ladder' && s.tiles[o.tile] === Tile.Wall) continue;
      const tile = ladderSpot(s, q, flagTile, claimed);
      if (tile >= 0) {
        claimed.add(tile);
        q.order = { t: 'ladder', tile };
      }
      continue;
    }
    const st = U[q.kind];
    if (st.ranged > 0) {
      // Shoot at what can be hit from outside: defenders on the walls, or anyone already within range.
      const inside = insideMask(s);
      const targets = alive(s, 'def').filter((d) => !d.routed && !d.held && (!inside[tileIndexAt(s, d.x, d.y)] || dist(q, d) <= st.range));
      const t = nearestOf(q, targets);
      if (t && (o.t !== 'attack' || !s.squads[o.id])) q.order = { t: 'attack', id: t.id };
      else if (!t && storm && findPath(s, 'atk', tileIndexAt(s, q.x, q.y), flagTile)) q.order = { t: 'move', x: s.flag.x, y: s.flag.y };
      continue;
    }
    if (q.order.t === 'open' && s.tiles[q.order.tile] === Tile.Gate) continue;
    if (insideMask(s)[tileIndexAt(s, q.x, q.y)]) {
      const gate = openableGate(s, q);
      if (gate >= 0 && !nearestEnemy(s, q, 2, true)) {
        q.order = { t: 'open', tile: gate };
        continue;
      }
    }
    if (!storm) continue;
    const near = nearestEnemy(s, q, BATTLE.engageRadius + 1, true);
    if (near) q.order = { t: 'attack', id: near.id };
    else if (o.t === 'move' && o.x === s.flag.x && o.y === s.flag.y && q.path.length) continue;
    else if (breached(s) || findPath(s, 'atk', tileIndexAt(s, q.x, q.y), flagTile)) q.order = { t: 'move', x: s.flag.x, y: s.flag.y };
    else q.order = { t: 'hold' };
  }
}

/** Nearest intact gate the squad can walk up to (any passable neighbour), or -1. */
function reachableGate(s: BattleState, q: Squad): number {
  const from = tileIndexAt(s, q.x, q.y);
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== Tile.Gate) continue;
    const gx = i % s.w;
    const gy = Math.floor(i / s.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const ni = idx(s, nx, ny);
      if (!passable(s, q.side, ni)) continue;
      const p = ni === from ? [] : findPath(s, q.side, from, ni);
      if (p && p.length < bd) { bd = p.length; best = i; }
    }
  }
  return best;
}

/** Nearest intact gate this squad can reach from the inside (a reachable inner neighbour), or -1. */
function openableGate(s: BattleState, q: Squad): number {
  const inside = insideMask(s);
  const from = tileIndexAt(s, q.x, q.y);
  let best = -1;
  let bd = 14;
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== Tile.Gate) continue;
    const gx = i % s.w;
    const gy = Math.floor(i / s.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const ni = idx(s, nx, ny);
      if (!inside[ni] || !passable(s, 'atk', ni)) continue;
      const p = findPath(s, 'atk', from, ni);
      if (p && p.length < bd) { bd = p.length; best = i; }
    }
  }
  return best;
}

function ladderSpot(s: BattleState, q: Squad, flagTile: number, claimed: Set<number>): number {
  const inside = insideMask(s);
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== Tile.Wall || claimed.has(i)) continue;
    const x = i % s.w;
    const y = Math.floor(i / s.w);
    // Needs open ground outside next to it and courtyard inside.
    let outside = false;
    let inner = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const ni = idx(s, nx, ny);
      if (inside[ni] && passable(s, 'def', ni)) inner = true;
      else if (!inside[ni] && passable(s, 'atk', ni) && !isWallTile(s.tiles[ni])) outside = true;
    }
    if (!outside || !inner) continue;
    const c = tileCenter(s, i);
    const d = dist(q, c) + dist(c, tileCenter(s, flagTile)) * 0.5;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function defendAi(s: BattleState, mine: Squad[]): void {
  const inside = insideMask(s);
  const atk = alive(s, 'atk').filter((q) => !q.routed && !q.held);
  if (!s.alarm) {
    // Night: the garrison sleeps until someone fights or an enemy comes close to a sentry.
    if (atk.some((a) => mine.some((d) => dist(a, d) < 3)) || s.opened.length) s.alarm = true;
    else return;
  }
  // Woken in the night: men grab their weapons first, only then do they move as a body.
  if (scenarioOf(s).asleep) {
    if (s.alarmTick < 0) s.alarmTick = s.tick;
    if (s.tick < s.alarmTick + BATTLE.wakeTicks) return;
  }
  const intruders = atk.filter((q) => inside[tileIndexAt(s, q.x, q.y)] || onWall(s, q));
  const posts = new Set<number>();
  for (const q of mine) {
    const st = U[q.kind];
    if (st.ranged > 0) {
      const here = tileIndexAt(s, q.x, q.y);
      if (isWallTile(s.tiles[here]) && !posts.has(here)) {
        posts.add(here);
        if (q.order.t === 'move') continue;
        const close = intruders.find((t) => dist(q, t) < 2);
        if (close) q.order = { t: 'attack', id: close.id };
        continue;
      }
      // Walk up to the nearest free wall piece facing the enemy.
      let best = -1;
      let bd = Infinity;
      for (let i = 0; i < s.tiles.length; i++) {
        if (!isWallTile(s.tiles[i]) || s.tiles[i] === Tile.Gate || posts.has(i)) continue;
        if (alive(s, 'def').some((d) => d !== q && tileIndexAt(s, d.x, d.y) === i)) continue;
        const c = tileCenter(s, i);
        const e = nearestOf(c, atk);
        const d = dist(q, c) * 0.6 + (e ? dist(c, e) : 0);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) {
        posts.add(best);
        const c = tileCenter(s, best);
        q.order = { t: 'move', x: c.x, y: c.y };
      }
      continue;
    }
    const target = nearestOf(q, intruders);
    if (target && dist(q, target) < 16) {
      q.order = { t: 'attack', id: target.id };
      continue;
    }
    // Rams at the gate: the garrison waits right behind it.
    const ramAtGate = atk.find((a) => a.kind === 'ram' && a.order.t === 'siege' && dist(a, tileCenter(s, a.order.tile)) < 1.5);
    if (ramAtGate && ramAtGate.order.t === 'siege' && q.kind !== 'militia') {
      const gate = tileCenter(s, ramAtGate.order.tile);
      const behind = nearestInside(s, gate, inside);
      if (behind >= 0) {
        const c = tileCenter(s, behind);
        if (dist(q, c) > 1) q.order = { t: 'move', x: c.x, y: c.y };
        continue;
      }
    }
    if (dist(q, { x: q.homeX, y: q.homeY }) > 1 && q.order.t !== 'move') q.order = { t: 'move', x: q.homeX, y: q.homeY };
  }
}

/**
 * Open-field AI for the side that holds the flag (stands in for a player in tests and runs a field army):
 * shooters hold a line in front of the flag, melee squads wait near it and go for the closest enemy that comes
 * within reach, preferring the kind they beat.
 */
function fieldAi(s: BattleState, side: Side, mine: Squad[]): void {
  const foes = alive(s, side === 'atk' ? 'def' : 'atk').filter((q) => !q.routed && !q.held);
  const guard = BATTLE.fieldGuard;
  const threats = foes.filter((f) => dist(f, s.flag) < guard);
  // Spend the income on the kind that beats the enemy's strongest arm (two in training at most).
  const m = scenarioOf(s).muster;
  if (m && side === scenarioOf(s).player && s.tick > 0 && (s.training?.length ?? 0) < 2 && foes.length) {
    const byKind = new Map<UnitKind, number>();
    for (const f of foes) byKind.set(f.kind, (byKind.get(f.kind) ?? 0) + men(f));
    const main = [...byKind].sort((a, b) => b[1] - a[1])[0][0];
    const pickKind = U[main].ranged > 0 ? 'knights' : m.kinds.reduce((a, k) => ((BATTLE.vs[k]?.[main] ?? 1) > (BATTLE.vs[a]?.[main] ?? 1) ? k : a), m.kinds[0]);
    if ((s.gold ?? 0) >= U[pickKind].cost) recruit(s, pickKind);
  }
  for (const q of mine) {
    const st = U[q.kind];
    if (st.ranged > 0) {
      q.stance = 'hold';
      continue; // shoots whatever comes into range from where it stands
    }
    // An enemy army's squads posted at its flag keep it: they only meet who comes right up to it.
    const keeper = side !== scenarioOf(s).player && dist({ x: q.homeX, y: q.homeY }, s.flag) <= BATTLE.captureRadius;
    const reach = keeper ? BATTLE.keeperReach : guard;
    const cur = q.order.t === 'attack' ? s.squads[q.order.id] : undefined;
    if (cur && !cur.routed && dist(cur, s.flag) < reach + 3) continue;
    // Pick the threat this squad does best against (counter bonus), then the closest one.
    let best: Squad | undefined;
    let bs = -Infinity;
    for (const f of threats) {
      if (keeper && dist(f, s.flag) > reach) continue;
      const score = (BATTLE.vs[q.kind]?.[f.kind] ?? 1) * 10 - dist(q, f) - (BATTLE.vs[f.kind]?.[q.kind] ?? 1) * 6;
      if (score > bs) { bs = score; best = f; }
    }
    if (best) q.order = { t: 'attack', id: best.id };
    else if (q.order.t !== 'move' && dist(q, { x: q.homeX, y: q.homeY }) > 1) q.order = { t: 'move', x: q.homeX, y: q.homeY };
  }
}

/**
 * Open-field attacker: the foot advance together as a line toward the flag (nobody runs ahead alone), shooters
 * follow and shoot from behind it, horsemen ride round a flank and fall on the shooters, every squad engages the
 * enemy that comes close, preferring the kind it beats.
 */
function fieldAttackAi(s: BattleState, side: Side, mine: Squad[]): void {
  const foes = alive(s, side === 'atk' ? 'def' : 'atk').filter((q) => !q.routed);
  if (!foes.length) return;
  const F = BATTLE.fieldAttack;
  const foot = mine.filter((q) => !('charge' in U[q.kind]) && U[q.kind].ranged === 0);
  // How far the line has come: the foot's average distance to the flag.
  const lineDist = foot.length ? foot.reduce((a, q) => a + dist(q, s.flag), 0) / foot.length : 0;
  const best = (q: Squad, list: Squad[]) => {
    let b: Squad | undefined;
    let bs = -Infinity;
    for (const f of list) {
      const sc = (BATTLE.vs[q.kind]?.[f.kind] ?? 1) * 10 - dist(q, f) - (BATTLE.vs[f.kind]?.[q.kind] ?? 1) * 6;
      if (sc > bs) { bs = sc; b = f; }
    }
    return b;
  };
  const toward = (q: Squad, d: number) => {
    // A point `d` tiles closer to the flag, on this squad's own lane (keeps the line's width).
    const L = Math.max(0.01, dist(q, s.flag));
    const x = Math.max(0.5, Math.min(s.w - 0.5, q.x + ((s.flag.x - q.x) / L) * d));
    const y = Math.max(0.5, Math.min(s.h - 0.5, q.y + ((s.flag.y - q.y) / L) * d * 0.4));
    return { t: 'move' as const, x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
  };
  for (const q of mine) {
    const st = U[q.kind];
    const cur = q.order.t === 'attack' ? s.squads[q.order.id] : undefined;
    if ('charge' in st) {
      // Horsemen: ride to a flank first, then fall on shooters (or whatever is nearest).
      const shooters = foes.filter((f) => U[f.kind].ranged > 0);
      if (cur && !cur.routed) continue;
      const near = foes.find((f) => dist(q, f) < 3);
      if (near) { q.order = { t: 'attack', id: (best(q, foes.filter((f) => dist(q, f) < 4)) ?? near).id }; continue; }
      const sideY = q.y < s.flag.y ? -1 : 1;
      const wing = { x: s.flag.x + F.wingX * Math.sign(q.x - s.flag.x || 1), y: Math.max(1, Math.min(s.h - 2, s.flag.y + sideY * F.wingY)) };
      if (dist(q, wing) > 2 && !(q.order.t === 'move' && dist(q.order, wing) < 1) && lineDist > F.engage) { q.order = { t: 'move', x: Math.floor(wing.x) + 0.5, y: Math.floor(wing.y) + 0.5 }; continue; }
      const prey = nearestOf(q, shooters.length ? shooters : foes);
      if (prey) q.order = { t: 'attack', id: prey.id };
      continue;
    }
    if (st.ranged > 0) {
      // Shooters stay a little behind the line and shoot the nearest enemy in range.
      if (cur && !cur.routed && dist(q, cur) <= st.range + 1) continue;
      const tgt = nearestOf(q, foes);
      if (tgt && dist(q, tgt) <= st.range + 2) q.order = { t: 'attack', id: tgt.id };
      else if (dist(q, s.flag) > lineDist + F.shooterGap) q.order = toward(q, F.step);
      else q.order = { t: 'hold' };
      continue;
    }
    // Foot: fight whoever is close, else advance with the line.
    if (cur && !cur.routed && dist(q, cur) < F.engage + 2) continue;
    const close = foes.filter((f) => dist(q, f) < F.engage);
    const tgt = best(q, close);
    if (tgt) { q.order = { t: 'attack', id: tgt.id }; continue; }
    if (s.tick < scenarioOf(s).stormAfter) continue;
    // Wait for stragglers: only those not ahead of the line step forward.
    if (dist(q, s.flag) < lineDist - F.slack) q.order = { t: 'hold' };
    else q.order = toward(q, F.step);
  }
}

function nearestInside(s: BattleState, p: { x: number; y: number }, inside: Uint8Array, side: Side = 'def'): number {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < s.tiles.length; i++) {
    if (!inside[i] || !passable(s, side, i)) continue;
    const d = dist(p, tileCenter(s, i));
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function nearestOf<T extends { x: number; y: number }>(p: { x: number; y: number }, list: T[]): T | undefined {
  let best: T | undefined;
  let bd = Infinity;
  for (const t of list) {
    const d = dist(p, t);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
