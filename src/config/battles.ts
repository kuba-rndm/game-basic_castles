// Battle scenarios as data: map (ASCII rows), squads and special events. Texts in battles.cs.ts under the same ids.
// Simulation: src/sim/battle/battle.ts. Unit stats: BATTLE in balance.ts.
//
// Map legend: . grass   , rough or ditch   T trees   = road   ~ water   # wall   O tower   G gate
//             H building   + courtyard   F flag (objective)   r rubble   L hidden way up the wall (attackers only)
//             ^ steep slope or cliff (impassable)

export type Side = 'atk' | 'def';
/** How a side's soldiers are dressed and armed (view only). */
export type Look = 'roman' | 'gaul' | 'greek' | 'trojan' | 'medieval' | 'saxon' | 'hussite' | 'pikeshot' | 'ottoman' | 'byzantine';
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
  /** Attackers who start inside the walls (they do not count when telling inside from outside). */
  inside?: boolean;
  /** Leader: friendly squads within 4 tiles keep their nerve (regain morale even in combat). */
  aura?: boolean;
}

export type BattleEvent =
  /** Fire breaks out: defenders within `radius` lose morale and strength. */
  | { kind: 'fire'; tick: number; x: number; y: number; radius: number; morale: number; damage: number }
  /** Message only (shown as a toast). */
  | { kind: 'note'; tick: number }
  /** Reinforcements arrive. */
  | { kind: 'spawn'; tick: number; squads: SquadSpec[] }
  /** Morale of a whole side jumps (news, a leader falls or returns). */
  | { kind: 'morale'; tick: number; side: Side; amount: number }
  /** Map pieces change (a beam laid over a broken bridge): [x, y, map char]. */
  | { kind: 'tiles'; tick: number; set: [number, number, string][] };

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
  /** Night attack: the defenders' AI stays idle until the alarm (a fight, an enemy close to a sentry, an opened gate). */
  asleep?: boolean;
  /** Fought in the dark (view only: night overlay fading into dawn). */
  night?: boolean;
  /** Walls are timber and earth (log forts, palisades), not stone (view only). */
  wood?: boolean;
  /** Dress of the two sides (view only; default medieval). */
  look?: { atk: Look; def: Look };
  /** Season of the map art: 0 spring, 1 summer (default), 2 autumn, 3 winter. */
  season?: number;
  /** Clock shown in the HUD: hour at tick 0 and at the time limit (purely cosmetic). */
  clock?: [number, number];
}

export const BATTLES: BattleScenario[] = [
  {
    id: 'brno',
    look: { atk: 'pikeshot', def: 'pikeshot' },
    season: 1,
    player: 'def',
    timeLimit: 3600,
    stormAfter: 300,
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
      { side: 'def', kind: 'gunners', name: 'musketeers3', x: 13, y: 8 },
      { side: 'def', kind: 'infantry', name: 'garrison', x: 17, y: 10 },
      { side: 'def', kind: 'infantry', name: 'garrison2', x: 14, y: 13 },
      { side: 'def', kind: 'militia', name: 'burghers', x: 12, y: 9 },
      { side: 'def', kind: 'militia', name: 'students', x: 22, y: 9, men: 24 },
      { side: 'def', kind: 'infantry', name: 'souches', x: 17, y: 12, men: 12, morale: 130, aura: true },
      { side: 'atk', kind: 'cannon', name: 'guns', x: 9, y: 0 },
      { side: 'atk', kind: 'cannon', name: 'guns2', x: 25, y: 0 },
      { side: 'atk', kind: 'gunners', name: 'swedeShot', x: 18, y: 2 },
      { side: 'atk', kind: 'infantry', name: 'swedeFoot', x: 13, y: 1, men: 36 },
      { side: 'atk', kind: 'ladders', name: 'swedeLadders', x: 5, y: 2 },
    ],
    // The Swedes come in three waves, so the defence is tested for the whole six minutes.
    events: [
      { kind: 'spawn', tick: 1100, squads: [
        { side: 'atk', kind: 'infantry', name: 'swedeFoot2', x: 21, y: 0, men: 36 },
        { side: 'atk', kind: 'ladders', name: 'swedeLadders2', x: 29, y: 0 },
      ] },
      { kind: 'spawn', tick: 2200, squads: [
        { side: 'atk', kind: 'knights', name: 'swedeHorse', x: 16, y: 0, men: 10 },
        { side: 'atk', kind: 'infantry', name: 'swedeFoot3', x: 12, y: 0, men: 30 },
        { side: 'atk', kind: 'ladders', name: 'swedeLadders3', x: 30, y: 0, men: 18 },
      ] },
      { kind: 'note', tick: 3000 },
    ],
  },
  {
    id: 'torquilstone',
    look: { atk: 'saxon', def: 'medieval' },
    season: 2,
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
      { side: 'def', kind: 'infantry', name: 'menAtArms', x: 18, y: 10, men: 24 },
      { side: 'def', kind: 'knights', name: 'templars', x: 18, y: 12, men: 8 },
      { side: 'def', kind: 'militia', name: 'servants', x: 13, y: 12, men: 20 },
      { side: 'def', kind: 'infantry', name: 'bracy', x: 22, y: 19, men: 24 },
    ],
    events: [{ kind: 'fire', tick: 1800, x: 18, y: 15, radius: 7, morale: 40, damage: 0.15 }],
  },
  {
    id: 'karlstejn',
    look: { atk: 'hussite', def: 'medieval' },
    season: 1,
    player: 'def',
    timeLimit: 3600,
    stormAfter: 1500,
    map: [
      '......T.............................',
      '.............................T..T...',
      '....................................',
      '.....T..,,,,,,,,,,,,,,,,,,,,.....T..',
      '........,,,,,,,,,,,,,,,,,,,,........',
      '....T...,,,O############O,,,..T.....',
      '........,,,#HHH++++HHHH+#,,,T..T..T.',
      '........,,,#HHH++++HHHH+#,,,..T.....',
      '........,,,#+++++++HHHH+#,,,...T....',
      '..T.....,,,O++++F+++++++O,,,..T.....',
      '........,,,#++++++++++++#,,,........',
      '........,,,#++++++++++++#,,,........',
      '.....T..,,,#++++++++++++#,,,........',
      '......T.,,,#++++++++++++#,,,T.......',
      '........,,,O#####G######O,,,......T.',
      '........,,,,,,,,,=,,,,,,,,,,...TT...',
      '........,,,,,,,,,=,,,,,,,,,,..TT...T',
      '..T..T.....T.....=.....T...TTT.TT...',
      '.....T...T.......=..................',
      '....................................',
      '=================...................',
      '....................................',
    ],
    squads: [
      { side: 'def', kind: 'archers', name: 'crossbows', x: 14, y: 14 },
      { side: 'def', kind: 'archers', name: 'crossbows2', x: 21, y: 14 },
      { side: 'def', kind: 'gunners', name: 'handguns', x: 24, y: 9, men: 16 },
      { side: 'def', kind: 'infantry', name: 'garrison', x: 16, y: 12 },
      { side: 'def', kind: 'infantry', name: 'garrison2', x: 20, y: 11 },
      { side: 'def', kind: 'archers', name: 'crossbows3', x: 11, y: 9, men: 16 },
      { side: 'def', kind: 'militia', name: 'servants', x: 13, y: 10, men: 24 },
      { side: 'atk', kind: 'catapult', name: 'catapults', x: 6, y: 17 },
      { side: 'atk', kind: 'catapult', name: 'catapults2', x: 29, y: 18 },
      { side: 'atk', kind: 'cannon', name: 'bombard', x: 13, y: 20 },
      { side: 'atk', kind: 'gunners', name: 'pistaly', x: 17, y: 18 },
      { side: 'atk', kind: 'infantry', name: 'flails', x: 10, y: 19, men: 32 },
      { side: 'atk', kind: 'infantry', name: 'flails2', x: 24, y: 19, men: 32 },
      { side: 'atk', kind: 'ladders', name: 'ladders', x: 3, y: 12 },
      { side: 'atk', kind: 'ladders', name: 'ladders2', x: 32, y: 11 },
      { side: 'atk', kind: 'knights', name: 'polishHorse', x: 30, y: 20, men: 8 },
    ],
    events: [{ kind: 'note', tick: 900 }],
  },
  {
    id: 'gaillard',
    look: { atk: 'medieval', def: 'medieval' },
    season: 3,
    player: 'atk',
    timeLimit: 5400,
    stormAfter: 0,
    map: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '...,..,,,,,,,,,,,,,,,,,,,,,,,,...,..',
      '......,,O##################O,,......',
      '......,,#+++++++++++HHHHH++#,,,.....',
      '......,,#+++++++F+++HHHHH++#,,......',
      '.....,,,#+++++++++++HHHHH++#,,......',
      '..,...,,#++++++++++++++++++#,,......',
      '....,.,,O###L#####G########O,,...,..',
      '......,,#++++++++++++++++++#,,......',
      '..,...,,#+HHH++++++++++++++#,,......',
      '......,,#+HHH++++++++++++++#,,......',
      '...,..,,#++++++++++++++++++#,,..,...',
      '.....,,,O########G#########O,,..,,..',
      '......,,,,,,,,,,,=,,,,,,,,,,,,,...,.',
      '........,........=...,.........,....',
      '........,........=....,.............',
      '.................=..............,...',
      '.................=.............,....',
      '.............,...=..................',
    ],
    squads: [
      { side: 'atk', kind: 'catapult', name: 'petraries', x: 11, y: 20 },
      { side: 'atk', kind: 'catapult', name: 'petraries2', x: 24, y: 20 },
      { side: 'atk', kind: 'ram', name: 'ram', x: 17, y: 19 },
      { side: 'atk', kind: 'archers', name: 'crossbows', x: 10, y: 18 },
      { side: 'atk', kind: 'archers', name: 'crossbows2', x: 25, y: 18 },
      { side: 'atk', kind: 'infantry', name: 'sergeants', x: 14, y: 18, men: 36 },
      { side: 'atk', kind: 'infantry', name: 'sergeants2', x: 21, y: 18, men: 36 },
      { side: 'atk', kind: 'ladders', name: 'ladders', x: 4, y: 16 },
      { side: 'atk', kind: 'infantry', name: 'climbers', x: 3, y: 18, men: 12 },
      { side: 'def', kind: 'archers', name: 'defCrossbows', x: 13, y: 15, men: 16 },
      { side: 'def', kind: 'archers', name: 'defCrossbows2', x: 22, y: 15, men: 16 },
      { side: 'def', kind: 'infantry', name: 'outerGuard', x: 17, y: 13, men: 30 },
      { side: 'def', kind: 'archers', name: 'innerCrossbows', x: 22, y: 10, men: 16 },
      { side: 'def', kind: 'knights', name: 'lacy', x: 16, y: 8, men: 10 },
      { side: 'def', kind: 'infantry', name: 'innerGuard', x: 13, y: 8, men: 30 },
    ],
    events: [],
  },
  {
    id: 'troja',
    look: { atk: 'greek', def: 'trojan' },
    season: 1,
    player: 'atk',
    timeLimit: 3600,
    stormAfter: 0,
    asleep: true,
    clock: [1, 5],
    map: [
      '....................................',
      '....................................',
      '.....O########################O.....',
      '.....#........................#.....',
      '.....#.HHHH.HHHHHHHHH....HHHH.#..T..',
      '.T...#.HHHH.HHHHHHHHH....HHHH.#...T.',
      '.....#.HHHH.....HHHHH....HHHH.#.....',
      '.....#.........+++++++........#.....',
      '.....#......HHH+++F+++HH......#.....',
      '.....#.HHHH.HHH+++++++HH.HHHH.#.....',
      '.....#.HHHH.HHH...=..HHH.HHHH.#.....',
      '.....#.HHHH.HHH...=..HHH.HHHH.#.....',
      '.....#========================#.....',
      '.....O############G###########O.....',
      '..................=.................',
      '..TT..............=..............T..',
      '..................=.............T...',
      '..................=.................',
      ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    squads: [
      { side: 'atk', kind: 'infantry', name: 'odysseus', x: 8, y: 12, men: 18, morale: 130, inside: true },
      { side: 'atk', kind: 'infantry', name: 'achaeans', x: 12, y: 17, men: 36 },
      { side: 'atk', kind: 'infantry', name: 'achaeans2', x: 24, y: 17, men: 36 },
      { side: 'atk', kind: 'archers', name: 'archers', x: 18, y: 16 },
      { side: 'atk', kind: 'ladders', name: 'ladders', x: 3, y: 16 },
      { side: 'def', kind: 'archers', name: 'sentries', x: 30, y: 9, men: 12 },
      { side: 'def', kind: 'archers', name: 'wallArchers', x: 10, y: 2, men: 20 },
      { side: 'def', kind: 'infantry', name: 'trojans', x: 11, y: 7, men: 30 },
      { side: 'def', kind: 'infantry', name: 'trojans2', x: 26, y: 7, men: 30 },
      { side: 'def', kind: 'knights', name: 'palaceGuard', x: 18, y: 7, men: 10 },
      { side: 'def', kind: 'militia', name: 'citizens', x: 24, y: 10, men: 24 },
    ],
    events: [
      { kind: 'note', tick: 1 },
      { kind: 'spawn', tick: 420, squads: [
        { side: 'def', kind: 'infantry', name: 'aeneas', x: 17, y: 3, men: 24, morale: 120 },
        { side: 'def', kind: 'militia', name: 'citizens2', x: 20, y: 3, men: 20 },
      ] },
    ],
  },
  {
    id: 'orleans',
    look: { atk: 'medieval', def: 'medieval' },
    season: 0,
    player: 'atk',
    timeLimit: 4200,
    stormAfter: 0,
    map: [
      '~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~O####G####O~~~~~~~~~~~~',
      ',,,,,,,,,,,,,#+HH++++++#,,,,,,,,,,,,',
      '..T..........#++++F++++#........T...',
      '...T.........#+++++++++#.......T....',
      '.............O####G####O............',
      '............#+++++++++++#...........',
      '............#+++++++++++#...........',
      '............#+++++++++++#...........',
      '............O#####G#####O...........',
      '..........,,......=......,..........',
      '....HHHH..........=.......,.HHHH....',
      '....HHHH......,...=.........HHHH....',
      '....HHHH..........=..,..............',
      '.........T........=.................',
      '.T................=.......T.......T.',
      '..................=.................',
    ],
    squads: [
      { side: 'atk', kind: 'knights', name: 'joan', x: 18, y: 19, men: 8, morale: 130, aura: true },
      { side: 'atk', kind: 'infantry', name: 'lahire', x: 14, y: 18, men: 40 },
      { side: 'atk', kind: 'infantry', name: 'dunois', x: 22, y: 18, men: 40 },
      { side: 'atk', kind: 'archers', name: 'crossbows', x: 10, y: 17 },
      { side: 'atk', kind: 'ladders', name: 'ladders', x: 9, y: 15 },
      { side: 'atk', kind: 'ladders', name: 'ladders2', x: 27, y: 15 },
      { side: 'atk', kind: 'cannon', name: 'cannon', x: 18, y: 21 },
      { side: 'def', kind: 'archers', name: 'longbows', x: 15, y: 14, range: 1, men: 18 },
      { side: 'def', kind: 'archers', name: 'longbows2', x: 21, y: 14, range: 1, men: 18 },
      { side: 'def', kind: 'infantry', name: 'glasdale', x: 18, y: 12, men: 24 },
      { side: 'def', kind: 'gunners', name: 'gunners', x: 13, y: 10, men: 16 },
      { side: 'def', kind: 'infantry', name: 'garrison', x: 20, y: 8, men: 18 },
      { side: 'def', kind: 'archers', name: 'longbows3', x: 16, y: 6, men: 16, range: 1 },
    ],
    events: [
      { kind: 'morale', tick: 900, side: 'atk', amount: -20 },
      { kind: 'morale', tick: 1300, side: 'atk', amount: 45 },
      { kind: 'tiles', tick: 1500, set: [[17, 2, '='], [18, 2, '='], [19, 2, '=']] },
      { kind: 'spawn', tick: 1500, squads: [
        { side: 'atk', kind: 'militia', name: 'citizens', x: 18, y: 0, men: 30, inside: true },
        { side: 'atk', kind: 'ladders', name: 'cityKnights', x: 17, y: 1, men: 20, inside: true },
      ] },
      { kind: 'fire', tick: 2200, x: 18, y: 7, radius: 3, morale: 30, damage: 0.2 },
    ],
  },
  {
    id: 'alesia',
    look: { atk: 'gaul', def: 'roman' },
    season: 2,
    player: 'def',
    wood: true,
    timeLimit: 3600,
    stormAfter: 200,
    map: [
      '..T............TT.=T..T..........T..',
      '.....T............=...T....T...T....',
      '........T.........=TT...............',
      '..................=.................',
      ',,,,,,,,,,,,,,,,,,=,,,,,,,,,,,,,,,,,',
      'O#####O#####O#####G####O#####O#####O',
      '....................................',
      '...HH....HH....+++++++....HH...HH...',
      '...HH....HH....+++F+++....HH...HH...',
      '...............+++++++..............',
      '....................................',
      'O######O######O###G###O#####O######O',
      ',,,,,,,,,,,,,,,,,,=,,,,,,,,,,,,,,,,,',
      ',.,...............=.................',
      '................,.=.................',
      '................,.=....,..,....,....',
      '..,......,........=..........,......',
      '..................=.................',
      '........,,,,,,,,,,=,,,,,,,,,........',
      '........,,HHHH,HHH,HHHH,HHH,........',
      '........,,HHHH,HHH,HHHH,HHH,........',
      '........,,,,,,,HHH,,,,,,HHH,........',
    ],
    squads: [
      { side: 'def', kind: 'infantry', name: 'legion1', x: 8, y: 5 },
      { side: 'def', kind: 'infantry', name: 'legion2', x: 26, y: 5 },
      { side: 'def', kind: 'infantry', name: 'legion3', x: 10, y: 11 },
      { side: 'def', kind: 'infantry', name: 'legion4', x: 26, y: 11 },
      { side: 'def', kind: 'archers', name: 'slingers', x: 12, y: 5 },
      { side: 'def', kind: 'archers', name: 'slingers2', x: 22, y: 11 },
      { side: 'def', kind: 'infantry', name: 'reserve', x: 14, y: 8, men: 24 },
      { side: 'def', kind: 'knights', name: 'germans', x: 22, y: 8, men: 10 },
      { side: 'def', kind: 'knights', name: 'caesar', x: 18, y: 9, men: 6, morale: 130, aura: true },
      { side: 'atk', kind: 'infantry', name: 'relief', x: 10, y: 1, men: 36 },
      { side: 'atk', kind: 'infantry', name: 'relief2', x: 26, y: 1, men: 36 },
      { side: 'atk', kind: 'ladders', name: 'reliefHurdles', x: 4, y: 2 },
      { side: 'atk', kind: 'archers', name: 'reliefArchers', x: 17, y: 2 },
      { side: 'atk', kind: 'knights', name: 'vercingetorix', x: 18, y: 19, men: 8, morale: 130, aura: true },
      { side: 'atk', kind: 'infantry', name: 'sally', x: 12, y: 15, men: 36 },
      { side: 'atk', kind: 'ladders', name: 'sallyHurdles', x: 24, y: 15 },
    ],
    events: [
      { kind: 'spawn', tick: 1100, squads: [
        { side: 'atk', kind: 'infantry', name: 'relief3', x: 6, y: 0, men: 36 },
        { side: 'atk', kind: 'ladders', name: 'reliefHurdles2', x: 30, y: 0 },
        { side: 'atk', kind: 'knights', name: 'gallicHorse', x: 22, y: 0, men: 10 },
      ] },
      { kind: 'spawn', tick: 2100, squads: [
        { side: 'atk', kind: 'infantry', name: 'chosen', x: 2, y: 0, men: 36, morale: 120 },
        { side: 'def', kind: 'infantry', name: 'labienus', x: 17, y: 7, men: 30, morale: 120 },
        { side: 'atk', kind: 'ladders', name: 'chosenHurdles', x: 5, y: 0 },
        { side: 'atk', kind: 'infantry', name: 'sally2', x: 8, y: 16, men: 30 },
        { side: 'atk', kind: 'ladders', name: 'sallyHurdles2', x: 28, y: 16 },
      ] },
    ],
  },
  {
    id: 'konstantinopol',
    look: { atk: 'ottoman', def: 'byzantine' },
    season: 0,
    player: 'def',
    timeLimit: 2800,
    stormAfter: 200,
    night: true,
    clock: [1, 7],
    map: [
      '............,.....=......,..,......,',
      '..................=.................',
      '..................=.................',
      '..................=.................',
      '~~~~~,,~~~~~~~~~~,,,~~~~~~~~~,,~~~~~',
      '....................................',
      '##O######O#####O##G##O#####O#####O##',
      '++++++++++++++++++++++++++++++++++++',
      '++++++++++++++++++++++++++++++++++++',
      'O####O#G###O####O#G#O####O####O####O',
      '====================================',
      '..................=.................',
      '.HHHHH.HHHHH.HHHH.=..HHHH.HHHHH.HHH.',
      '.HHHHH.HHHHH.HHHH.=..HHHH.HHHHH.HHH.',
      '.HHHHH.......HHHH.=..HHHH.......HHH.',
      '..................=.................',
      '......HHHHH..+++++++++++..HHHH......',
      '.HHHH.HHHHH..+++++++HHH+..HHHH.HHHH.',
      '.HHHH.HHHHH..+++F+++HHH+..HHHH.HHHH.',
      '.HHHH.HHHHH..+++++++HHH+..HHHH.HHHH.',
      '.............+++++++++++............',
      '..................=.................',
    ],
    squads: [
      { side: 'def', kind: 'infantry', name: 'giustiniani', x: 18, y: 7, men: 24, morale: 130, aura: true },
      { side: 'def', kind: 'infantry', name: 'genoese', x: 13, y: 7 },
      { side: 'def', kind: 'infantry', name: 'greeks', x: 24, y: 7 },
      { side: 'def', kind: 'archers', name: 'wallArchers', x: 9, y: 6 },
      { side: 'def', kind: 'archers', name: 'wallArchers2', x: 27, y: 6 },
      { side: 'def', kind: 'gunners', name: 'handguns', x: 21, y: 6, men: 16 },
      { side: 'def', kind: 'infantry', name: 'venetians', x: 30, y: 8, men: 24 },
      { side: 'def', kind: 'militia', name: 'monks', x: 5, y: 8, men: 20 },
      { side: 'def', kind: 'knights', name: 'emperor', x: 18, y: 11, men: 8, morale: 120 },
      { side: 'atk', kind: 'cannon', name: 'urban', x: 17, y: 0 },
      { side: 'atk', kind: 'cannon', name: 'guns', x: 7, y: 0 },
      { side: 'atk', kind: 'cannon', name: 'guns2', x: 29, y: 0 },
      { side: 'atk', kind: 'militia', name: 'bashi', x: 12, y: 2, men: 36 },
      { side: 'atk', kind: 'militia', name: 'bashi2', x: 24, y: 2, men: 36 },
      { side: 'atk', kind: 'ladders', name: 'bashiLadders', x: 5, y: 2 },
      { side: 'atk', kind: 'archers', name: 'azaps', x: 19, y: 2 },
    ],
    events: [
      { kind: 'spawn', tick: 1100, squads: [
        { side: 'atk', kind: 'infantry', name: 'anatolians', x: 10, y: 0, men: 36 },
        { side: 'atk', kind: 'infantry', name: 'anatolians2', x: 26, y: 0, men: 36 },
        { side: 'atk', kind: 'ladders', name: 'anatolianLadders', x: 31, y: 0 },
      ] },
      { kind: 'spawn', tick: 1900, squads: [
        { side: 'atk', kind: 'infantry', name: 'janissaries', x: 15, y: 0, men: 36, morale: 130 },
        { side: 'atk', kind: 'infantry', name: 'janissaries2', x: 21, y: 0, men: 36, morale: 130 },
        { side: 'atk', kind: 'ladders', name: 'janissaryLadders', x: 12, y: 0, morale: 120 },
      ] },
      { kind: 'tiles', tick: 2300, set: [[7, 9, 'r']] },
    ],
  },
  {
    id: 'vitkov',
    look: { atk: 'medieval', def: 'hussite' },
    season: 1,
    player: 'def',
    wood: true,
    timeLimit: 2400,
    stormAfter: 0,
    map: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '..^^.......^.......^^^......^^.^...^',
      '........O#####O.....................',
      '........#+++++#.....................',
      '........#++F++#=====================',
      '........#+++++#.....................',
      '........O##G##O.....................',
      '...........=........................',
      ',,,,,,,,,,,=,,,,,,,,,,,,,,,,.,,,.,..',
      '.,,T,.,..,,=,,.,,,,,.,..,,,,,,,T,,.,',
      ',,,,,,,,,,,=..,.,,.,.,,,,.,T,,,,,,,,',
      ',,,,,,.,,,,=.,.,,,,,T,,,,,,,,,,,.,,.',
      ',,.,,,,,,,T=,,,T.,,,,,,.,,,,,,,,,,,,',
      ',,,,.,,,,,,=.,,,,,,,,,,,,,,,,,T,,,,,',
      '...........=........................',
      '...........=........................',
    ],
    squads: [
      { side: 'def', kind: 'infantry', name: 'bulwark', x: 14, y: 10, men: 26, morale: 130 },
      { side: 'def', kind: 'militia', name: 'women', x: 14, y: 9, men: 3, morale: 130 },
      { side: 'def', kind: 'infantry', name: 'zizka', x: 12, y: 10, men: 14, morale: 130, aura: true },
      { side: 'atk', kind: 'knights', name: 'meissen', x: 30, y: 10, men: 7 },
      { side: 'atk', kind: 'ladders', name: 'dismounted', x: 27, y: 9, men: 14 },
    ],
    events: [
      { kind: 'spawn', tick: 600, squads: [
        { side: 'atk', kind: 'ladders', name: 'dismounted2', x: 34, y: 9, men: 14 },
        { side: 'atk', kind: 'knights', name: 'austrians', x: 35, y: 9, men: 7 },
        { side: 'atk', kind: 'knights', name: 'meissen2', x: 35, y: 11, men: 7 },
      ] },
      { kind: 'spawn', tick: 1100, squads: [
        { side: 'def', kind: 'militia', name: 'priest', x: 11, y: 21, men: 8, morale: 130, aura: true },
        { side: 'def', kind: 'archers', name: 'shooters', x: 13, y: 21, men: 30 },
        { side: 'def', kind: 'infantry', name: 'flails', x: 9, y: 21, men: 36, morale: 120 },
      ] },
      { kind: 'spawn', tick: 1500, squads: [
        { side: 'atk', kind: 'knights', name: 'isenburg', x: 35, y: 10, men: 10, morale: 120 },
        { side: 'atk', kind: 'ladders', name: 'dismounted3', x: 34, y: 12, men: 14 },
      ] },
    ],
  },
];

export function battleById(id: string): BattleScenario | undefined {
  return BATTLES.find((b) => b.id === id);
}
