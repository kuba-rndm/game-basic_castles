// Crisis scenarios as data: start state, decrees and petitions. Texts live in scenarios.cs.ts under the same ids.
// Simulation: src/sim/crisis/crisis.ts. Global crisis constants: CRISIS in balance.ts.

/**
 * Weekly effects. Multipliers (`spread`, `lethality`, `outside`, `income`, `eat`, `fuelUse`, `cold`, `flee`, `trade`)
 * are deltas combined multiplicatively: -0.3 means x0.7. Flat values (`order`, `foodIn`, `fuelIn`, `mills`) add up.
 */
export interface Effects {
  /** Infections inside the town. */
  spread?: number;
  /** Deaths among the sick. */
  lethality?: number;
  /** Infections brought in from outside. */
  outside?: number;
  /** Tax and trade income. */
  income?: number;
  /** Grain eaten per head. */
  eat?: number;
  /** Fuel burned per head. */
  fuelUse?: number;
  /** Deaths from cold when fuel runs short. */
  cold?: number;
  /** People fleeing the town. */
  flee?: number;
  /** Grain and fuel arriving by trade. */
  trade?: number;
  /** Order (calm in the town) per week. */
  order?: number;
  /** Extra grain carts per week. */
  foodIn?: number;
  /** Extra fuel cords per week. */
  fuelIn?: number;
  /** Share of frozen mill capacity restored (0..1). */
  mills?: number;
  /** Carts of seed grain eaten per week (famine). */
  seedEat?: number;
  /** Size of the coming harvest. */
  harvest?: number;
  /** Fire: share of burning houses put out per hour. */
  douse?: number;
  /** Fire: houses pulled down per hour to make a firebreak (they count as lost). */
  demolish?: number;
  /** Siege: wall strength repaired per week (points of 100). */
  repair?: number;
  /** Siege: enemy soldiers put out of action per week by sorties (each sortie also costs defenders). */
  sortie?: number;
  /** Siege: strength of the defence in an assault. */
  defense?: number;
  /** Siege: damage the enemy guns and mines do to the walls. */
  bombard?: number;
}

export interface Decree {
  id: string;
  /** One-off gold to proclaim it. */
  cost: number;
  /** Gold per week while in force. */
  upkeep: number;
  effects: Effects;
  /** Cannot be in force together with these. */
  excludes?: string[];
}

export interface PetitionChoice {
  id: string;
  /** Only offered while this decree is in force. */
  needs?: string;
  gold?: number;
  order?: number;
  food?: number;
  fuel?: number;
  /** Sick people arriving (plague) right away. */
  sick?: number;
  /** People leaving the town right away (share of population). */
  leave?: number;
  /** Seed grain (carts) right away. */
  seedGrain?: number;
  /** Siege: wall points and enemy soldiers right away (negative = fewer). */
  walls?: number;
  enemy?: number;
  /** Siege: defenders joining (or lost) right away. */
  men?: number;
  /** Temporary effects for `weeks`. */
  mod?: { effects: Effects; weeks: number };
}

export interface Petition {
  id: string;
  /** Week (0-based) in which it arrives, before the player's decisions. */
  week: number;
  choices: PetitionChoice[];
}

export interface CrisisScenario {
  id: string;
  /** Turns (weeks) to survive. */
  weeks: number;
  start: { pop: number; sick: number; food: number; fuel: number; gold: number; order: number; seedGrain?: number };
  /** Base weekly trade arrivals (grain carts, fuel cords) before decrees. */
  trade: { food: number; fuel: number };
  decrees: Decree[];
  petitions: Petition[];
  /** Plague: sick people arriving from outside per week (index = week; last value repeats). */
  plague?: { outside: number[] };
  /** Survivor share for 3, 2 and 1 star (default CRISIS.stars). */
  stars?: number[];
  /** Frost: temperature in °C per week (last value repeats); mills freeze below CRISIS.frost.freezeBelow. */
  frost?: { temp: number[]; millCap: number };
  /** Famine: the seed grain kept in store is sown and comes back as harvest in this week (carts per cart of seed). */
  harvest?: { week: number; yieldPerSeed: number };
  /** Fire: one turn is an hour. Houses standing, houses alight at the start, wind strength per hour. */
  fire?: { houses: number; burning: number; wind: number[] };
  /**
   * Siege seen from inside: `pop` is the number of defenders and `fuel` is gunpowder (barrels). Wall strength 0..100,
   * enemy soldiers, weeks with a general assault, wall damage per week at full enemy strength, enemy losses per week
   * to disease and desertion (index = week; last value repeats), grain carts the town eats per week.
   */
  siege?: { walls: number; enemy: number; assaults: number[]; bombard: number; attrition: number[]; mouths: number };
}

const guards: Decree = { id: 'guards', cost: 0, upkeep: 18, effects: { order: 4, flee: -0.5 } };

export const CRISES: CrisisScenario[] = [
  {
    id: 'plague',
    weeks: 16,
    start: { pop: 12000, sick: 0, food: 70, fuel: 40, gold: 300, order: 60 },
    trade: { food: 8, fuel: 0 },
    plague: { outside: [0, 6, 8, 10, 10, 8, 6, 5, 4, 3, 2, 2, 1, 1, 0] },
    decrees: [
      { id: 'gates', cost: 0, upkeep: 0, effects: { outside: -0.9, income: -0.55, trade: -1, flee: -0.8, order: -3 }, excludes: ['quarantine'] },
      { id: 'quarantine', cost: 120, upkeep: 22, effects: { outside: -0.75, spread: -0.25, income: -0.1, order: -1 }, excludes: ['gates'] },
      { id: 'burials', cost: 20, upkeep: 10, effects: { spread: -0.2, order: 1 } },
      { id: 'physicians', cost: 80, upkeep: 25, effects: { lethality: -0.18, spread: -0.15, order: 2 } },
      { id: 'taverns', cost: 0, upkeep: 0, effects: { spread: -0.3, income: -0.3, order: -2 } },
      { id: 'procession', cost: 30, upkeep: 0, effects: { spread: 0.5, order: 7 } },
      { id: 'bread', cost: 0, upkeep: 6, effects: { eat: 0.15, order: 4 } },
      { id: 'burnhouses', cost: 0, upkeep: 0, effects: { spread: -0.35, order: -9 } },
      guards,
    ],
    petitions: [
      { id: 'merchants', week: 2, choices: [
        { id: 'admit', gold: 160, sick: 14 },
        { id: 'isolate', needs: 'quarantine', gold: 90, sick: 2 },
        { id: 'refuse', order: -6, gold: -40 },
      ] },
      { id: 'preacher', week: 4, choices: [
        { id: 'allow', order: 9, mod: { effects: { spread: 0.6 }, weeks: 2 } },
        { id: 'forbid', order: -11 },
      ] },
      { id: 'councillors', week: 6, choices: [
        { id: 'letgo', leave: 0.04, order: -4, mod: { effects: { income: -0.25 }, weeks: 99 } },
        { id: 'forbid', order: -2, mod: { effects: { spread: 0.1 }, weeks: 3 } },
      ] },
      { id: 'flagellants', week: 8, choices: [
        { id: 'admit', order: 6, sick: 12, mod: { effects: { spread: 0.2 }, weeks: 2 } },
        { id: 'refuse', order: -9 },
      ] },
      { id: 'gravediggers', week: 10, choices: [
        { id: 'pay', gold: -120 },
        { id: 'force', order: -6, mod: { effects: { spread: 0.25 }, weeks: 3 } },
      ] },
      { id: 'quack', week: 12, choices: [
        { id: 'permit', gold: 40, order: 4, mod: { effects: { lethality: 0.12 }, weeks: 3 } },
        { id: 'banish', order: -6 },
      ] },
    ],
  },
  {
    id: 'frost',
    weeks: 12,
    stars: [0.95, 0.88, 0.75],
    start: { pop: 15000, sick: 0, food: 90, fuel: 70, gold: 320, order: 60 },
    trade: { food: 5, fuel: 7 },
    frost: { temp: [-12, -18, -22, -20, -16, -10, -14, -9, -5, -2, 1, 4], millCap: 16 },
    decrees: [
      { id: 'woodcut', cost: 0, upkeep: 0, effects: { fuelIn: 7, order: -2 } },
      { id: 'warmrooms', cost: 50, upkeep: 14, effects: { cold: -0.5, fuelUse: -0.15, order: 2 } },
      { id: 'pricecap', cost: 0, upkeep: 0, effects: { order: 6, trade: -0.5 } },
      { id: 'register', cost: 40, upkeep: 4, effects: { foodIn: 3, order: -2 } },
      { id: 'ice', cost: 0, upkeep: 16, effects: { mills: 0.45 } },
      { id: 'handmills', cost: 90, upkeep: 0, effects: { mills: 0.3 } },
      { id: 'sleds', cost: 0, upkeep: 38, effects: { foodIn: 4, fuelIn: 4 } },
      { id: 'fuelpoor', cost: 0, upkeep: 5, effects: { fuelUse: 0.15, cold: -0.35, order: 3 } },
      { id: 'nobrandy', cost: 0, upkeep: 0, effects: { eat: -0.12, order: -3 } },
      guards,
    ],
    petitions: [
      { id: 'bakers', week: 1, choices: [
        { id: 'raise', order: -10, food: 4 },
        { id: 'refuse', order: 2, mod: { effects: { trade: -0.3 }, weeks: 3 } },
      ] },
      { id: 'orchards', week: 3, choices: [
        { id: 'allow', fuel: 14, order: -4, mod: { effects: { income: -0.2 }, weeks: 99 } },
        { id: 'punish', order: -5 },
      ] },
      { id: 'peat', week: 5, choices: [
        { id: 'buy', gold: -230, fuel: 30 },
        { id: 'haggle', gold: -90, fuel: 13 },
        { id: 'refuse' },
      ] },
      { id: 'wolves', week: 7, choices: [
        { id: 'hunt', gold: -90, order: 3 },
        { id: 'ignore', order: -4, food: -2 },
      ] },
      { id: 'thaw', week: 10, choices: [
        { id: 'dykes', gold: -170 },
        { id: 'pray', order: 2, food: -10, mod: { effects: { income: -0.3 }, weeks: 2 } },
      ] },
    ],
  },
  {
    id: 'famine',
    weeks: 20,
    start: { pop: 12000, sick: 0, food: 40, fuel: 30, gold: 260, order: 55, seedGrain: 30 },
    trade: { food: 3, fuel: 0 },
    harvest: { week: 15, yieldPerSeed: 5 },
    decrees: [
      { id: 'nobeer', cost: 0, upkeep: 0, effects: { eat: -0.12, order: -3, income: -0.1 } },
      { id: 'export', cost: 0, upkeep: 0, effects: { trade: 0.5, income: -0.15, order: 1 } },
      { id: 'buygrain', cost: 0, upkeep: 40, effects: { foodIn: 2 } },
      { id: 'pricecap', cost: 0, upkeep: 0, effects: { order: 6, trade: -0.6 } },
      { id: 'soup', cost: 0, upkeep: 8, effects: { eat: 0.08, order: 5 } },
      { id: 'ponds', cost: 60, upkeep: 6, effects: { foodIn: 1.5 } },
      { id: 'eatseed', cost: 0, upkeep: 0, effects: { seedEat: 6, order: 2 } },
      { id: 'pease', cost: 90, upkeep: 0, effects: { harvest: 0.3 } },
      guards,
    ],
    petitions: [
      { id: 'speculator', week: 2, choices: [
        { id: 'buy', gold: -200, food: 14 },
        { id: 'jail', order: 5, food: 8, mod: { effects: { trade: -0.4 }, weeks: 4 } },
        { id: 'refuse' },
      ] },
      { id: 'monastery', week: 5, choices: [
        { id: 'confiscate', food: 12, order: -8 },
        { id: 'ask', food: 6, order: 3 },
      ] },
      { id: 'rain', week: 8, choices: [
        { id: 'drain', gold: -100, mod: { effects: { harvest: 0.15 }, weeks: 99 } },
        { id: 'procession', order: 5, mod: { effects: { harvest: -0.15 }, weeks: 99 } },
      ] },
      { id: 'raiders', week: 11, choices: [
        { id: 'hang', order: -8 },
        { id: 'feed', food: -6, order: 4 },
      ] },
      { id: 'seedbeg', week: 13, choices: [
        { id: 'give', seedGrain: -12, order: 6 },
        { id: 'refuse', order: -8 },
      ] },
    ],
  },
  {
    id: 'fire',
    weeks: 12,
    stars: [0.65, 0.5, 0.35],
    start: { pop: 6000, sick: 0, food: 0, fuel: 0, gold: 300, order: 60 },
    trade: { food: 0, fuel: 0 },
    fire: { houses: 240, burning: 16, wind: [1, 1.25, 1.5, 1.6, 1.4, 1.2, 1.3, 1, 0.9, 0.8, 0.7, 0.6] },
    decrees: [
      { id: 'buckets', cost: 0, upkeep: 0, effects: { douse: 0.7 } },
      { id: 'bells', cost: 0, upkeep: 0, effects: { douse: 0.35, lethality: -0.3, order: -1 } },
      { id: 'firebreak', cost: 0, upkeep: 0, effects: { spread: -0.4, demolish: 5, order: -3 } },
      { id: 'shingles', cost: 0, upkeep: 10, effects: { spread: -0.25 } },
      { id: 'barrels', cost: 60, upkeep: 20, effects: { douse: 0.5 } },
      { id: 'evacuate', cost: 0, upkeep: 0, effects: { lethality: -0.6, douse: -0.25, order: 3 } },
      { id: 'watch', cost: 0, upkeep: 15, effects: { order: 5 } },
    ],
    petitions: [
      { id: 'tables', week: 1, choices: [
        { id: 'save', gold: -40, mod: { effects: { douse: -0.35 }, weeks: 2 } },
        { id: 'leave', order: -10 },
      ] },
      { id: 'palaces', week: 3, choices: [
        { id: 'nobles', gold: 200, order: -8, mod: { effects: { douse: -0.25 }, weeks: 3 } },
        { id: 'streets', order: 4 },
      ] },
      { id: 'looters', week: 6, choices: [
        { id: 'hang', order: 4, mod: { effects: { douse: -0.1 }, weeks: 1 } },
        { id: 'ignore', order: -7 },
      ] },
    ],
  },
  {
    id: 'siege',
    weeks: 16,
    stars: [0.85, 0.76, 0.62],
    // pop = defenders under arms, fuel = gunpowder barrels.
    start: { pop: 1500, sick: 0, food: 80, fuel: 36, gold: 280, order: 62 },
    trade: { food: 0, fuel: 0 },
    siege: { walls: 88, enemy: 28000, assaults: [10, 15], bombard: 7, attrition: [150, 150, 200, 250, 300, 350, 400, 450, 500], mouths: 5 },
    decrees: [
      { id: 'repairs', cost: 0, upkeep: 10, effects: { repair: 5, order: -1 } },
      { id: 'sorties', cost: 0, upkeep: 0, effects: { sortie: 260, order: 1 } },
      { id: 'students', cost: 40, upkeep: 0, effects: { defense: 0.2 } },
      { id: 'oxmill', cost: 30, upkeep: 4, effects: { foodIn: 1.2 } },
      { id: 'ration', cost: 0, upkeep: 0, effects: { eat: -0.3, order: -4 } },
      { id: 'powder', cost: 0, upkeep: 0, effects: { fuelUse: -0.5, defense: -0.15 } },
      { id: 'sermons', cost: 0, upkeep: 0, effects: { order: 5 } },
      { id: 'roofs', cost: 30, upkeep: 0, effects: { bombard: -0.2 } },
      { id: 'covered', cost: 0, upkeep: 8, effects: { defense: 0.12 } },
    ],
    petitions: [
      { id: 'surrender', week: 0, choices: [
        { id: 'stall', order: -9, mod: { effects: { bombard: -0.6 }, weeks: 1 } },
        { id: 'refuse', order: 3 },
      ] },
      { id: 'deserter', week: 2, choices: [
        { id: 'pay', gold: -50, mod: { effects: { bombard: -0.3 }, weeks: 3 } },
        { id: 'spy', order: 3 },
      ] },
      { id: 'hoard', week: 4, choices: [
        { id: 'seize', food: 6, order: -5 },
        { id: 'buy', gold: -70, food: 6 },
        { id: 'leave' },
      ] },
      { id: 'mines', week: 6, choices: [
        { id: 'barrier', gold: -40, men: -15, walls: 6 },
        { id: 'hold', walls: -10 },
      ] },
      { id: 'relief', week: 8, choices: [
        { id: 'meet', men: 190, fuel: 22, mod: { effects: { order: 3 }, weeks: 2 } },
        { id: 'wait', men: 150, fuel: 12 },
      ] },
      { id: 'rakoczi', week: 11, choices: [
        { id: 'horses', enemy: 4000, food: 7, order: -3, mod: { effects: { defense: -0.1 }, weeks: 99 } },
        { id: 'tighten', enemy: 4000, order: -6, mod: { effects: { eat: -0.2 }, weeks: 4 } },
      ] },
      { id: 'bigsortie', week: 12, choices: [
        { id: 'lead', men: -45, enemy: -1500, mod: { effects: { bombard: -0.4 }, weeks: 3 } },
        { id: 'stay' },
      ] },
      { id: 'sulphur', week: 14, choices: [
        { id: 'pay', gold: -120, fuel: 10 },
        { id: 'refuse' },
      ] },
    ],
  },
];

export function crisisById(id: string): CrisisScenario | undefined {
  return CRISES.find((c) => c.id === id);
}
