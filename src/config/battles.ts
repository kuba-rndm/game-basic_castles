// Battle scenarios as data: map (ASCII rows), squads and special events. Texts in battles.cs.ts under the same ids.
// Simulation: src/sim/battle/battle.ts. Unit stats: BATTLE in balance.ts.
//
// Map legend: . grass   , rough or ditch   T trees   = road   ~ water   # wall   O tower   G gate
//             H building   + courtyard   F flag (objective)   r rubble   L hidden way up the wall (attackers only)

export type Side = 'atk' | 'def';
export type UnitKind = 'infantry' | 'militia' | 'knights' | 'archers' | 'gunners' | 'ladders' | 'ram' | 'catapult' | 'cannon';

export interface SquadSpec {
  side: Side;
  kind: UnitKind;
  /** Key into the scenario's unit names in battles.cs.ts. */
  name: string;
  x: number;
  y: number;
  men?: number;
  morale?: number;
  /** Extra range in tiles (longbows). */
  range?: number;
}

export type BattleEvent =
  /** Fire breaks out: defenders within `radius` lose morale and strength. */
  | { kind: 'fire'; tick: number; x: number; y: number; radius: number; morale: number; damage: number }
  /** Message only (shown as a toast). */
  | { kind: 'note'; tick: number };

export interface BattleScenario {
  id: string;
  /** Side the player commands; the other side is run by the AI. */
  player: Side;
  map: string[];
  squads: SquadSpec[];
  /** Ticks; when it runs out the defender wins. */
  timeLimit: number;
  /** Attacker AI waits this long before the infantry storms (ticks). */
  stormAfter: number;
  events: BattleEvent[];
  /** Clock shown in the HUD: hour at tick 0 and at the time limit (purely cosmetic). */
  clock?: [number, number];
}

export const BATTLES: BattleScenario[] = [
  {
    id: 'brno',
    player: 'def',
    timeLimit: 3600,
    stormAfter: 1200,
    clock: [6, 12],
    map: [
      '..TT......,,.....=....,,.......TT...',
      '.TTT.......,.....=........,....TTT..',
      '..T..............=...............T..',
      '..............,..=..................',
      '.....TT,.........=......,...........',
      '.................=..........,.......',
      '.................=..................',
      ',,,,,,,,,,,,,,,,,=,,,,,,,,,,,,,,,,,,',
      'O######O#####O###G####O#####O######O',
      '====================================',
      '.HHHHH.HHHHH.....=..HHHHH.HHHHH.HHH.',
      '.HHHHH.HHHHH.....=..HHHHH.HHHHH.HHH.',
      '.HHHHH.HHHHH.....=..HHHHH.HHHHH.HHH.',
      '====================================',
      '.HHHHH......++++++++++++..HHHHH.HHH.',
      '.HHHHH......++++++++HHH+..HHHHH.HHH.',
      '.HHHHH......+++F++++HHH+..HHHHH.HHH.',
      '............++++++++HHH+............',
      '.HHHHH.HHHHH++++++++++++..HHHHH.HHH.',
      '.HHHHH.HHHHH++++++++++++..HHHHH.HHH.',
      '.HHHHH.HHHHH.....=........HHHHH.HHH.',
      '.................=..................',
    ],
    squads: [
      { side: 'def', kind: 'gunners', name: 'musketeers', x: 10, y: 8 },
      { side: 'def', kind: 'gunners', name: 'musketeers2', x: 25, y: 8 },
      { side: 'def', kind: 'gunners', name: 'musketeers3', x: 13, y: 8, men: 20 },
      { side: 'def', kind: 'infantry', name: 'garrison', x: 17, y: 10 },
      { side: 'def', kind: 'infantry', name: 'garrison2', x: 14, y: 13, men: 24 },
      { side: 'def', kind: 'militia', name: 'burghers', x: 12, y: 9 },
      { side: 'def', kind: 'militia', name: 'students', x: 22, y: 9, men: 24 },
      { side: 'atk', kind: 'cannon', name: 'guns', x: 9, y: 0 },
      { side: 'atk', kind: 'cannon', name: 'guns2', x: 25, y: 0 },
      { side: 'atk', kind: 'gunners', name: 'swedeShot', x: 18, y: 2 },
      { side: 'atk', kind: 'infantry', name: 'swedeFoot', x: 13, y: 1, men: 40 },
      { side: 'atk', kind: 'infantry', name: 'swedeFoot3', x: 8, y: 3, men: 36 },
      { side: 'atk', kind: 'infantry', name: 'swedeFoot2', x: 21, y: 1, men: 40 },
      { side: 'atk', kind: 'ladders', name: 'swedeLadders', x: 5, y: 2 },
      { side: 'atk', kind: 'ladders', name: 'swedeLadders2', x: 29, y: 2 },
      { side: 'atk', kind: 'knights', name: 'swedeHorse', x: 16, y: 0, men: 10 },
    ],
    events: [{ kind: 'note', tick: 3000 }],
  },
  {
    id: 'torquilstone',
    player: 'atk',
    timeLimit: 4800,
    stormAfter: 0,
    map: [
      '..................=...........TT....',
      '.TT.........,.....=.............TT..',
      '.T................=......,,.....T...',
      '......,,..........=.................',
      '..................=.................',
      '..................=.................',
      '........~~~~~~~~~~=~~~~~~~~,,.,.....',
      '........~~~~~~~~~~=~~~~~~~~,,.......',
      '........~~O#######G#######O,,.......',
      '........~~#HHH+++++++++HHH#,,.......',
      '...,....~~#HHH+++++++++HHH#,,.......',
      '..,.....~~#+++++++F+++++++#,,.......',
      '........~~#+++++++++++++++#,,.......',
      '........~~#++++HHHHHHH++++#,,.......',
      '........~~O++++HHHHHHH++++O,,.......',
      '........~~#++++HHHHHHH++++#,,.......',
      '........~~#++++HHHHHHH++++#,,.......',
      '........~~#++++HHHHHHH++++#,,...T...',
      '....TT..~~#++++HHHHHHH++++#,,....T..',
      '....T...~~#+++++++++++++++#,,....T..',
      '...T....~~#+++++++++++++++#,,.......',
      '........~~O###############O,,.......',
    ],
    squads: [
      { side: 'atk', kind: 'archers', name: 'yeomen', x: 14, y: 3, range: 2 },
      { side: 'atk', kind: 'archers', name: 'yeomen2', x: 23, y: 3, range: 2 },
      { side: 'atk', kind: 'knights', name: 'blackKnight', x: 18, y: 1, men: 9, morale: 130 },
      { side: 'atk', kind: 'ram', name: 'ram', x: 18, y: 4 },
      { side: 'atk', kind: 'infantry', name: 'saxons', x: 11, y: 4 },
      { side: 'atk', kind: 'ladders', name: 'outlaws', x: 31, y: 4 },
      { side: 'def', kind: 'archers', name: 'crossbows', x: 14, y: 8 },
      { side: 'def', kind: 'archers', name: 'crossbows2', x: 22, y: 8 },
      { side: 'def', kind: 'archers', name: 'crossbows3', x: 26, y: 12, men: 16 },
      { side: 'def', kind: 'infantry', name: 'menAtArms', x: 18, y: 10 },
      { side: 'def', kind: 'knights', name: 'templars', x: 18, y: 12, men: 8 },
      { side: 'def', kind: 'militia', name: 'servants', x: 13, y: 12 },
      { side: 'def', kind: 'infantry', name: 'bracy', x: 22, y: 19, men: 24 },
    ],
    events: [{ kind: 'fire', tick: 1800, x: 18, y: 15, radius: 7, morale: 40, damage: 0.15 }],
  },
];

export function battleById(id: string): BattleScenario | undefined {
  return BATTLES.find((b) => b.id === id);
}
