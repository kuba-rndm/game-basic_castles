// ALL balancing numbers live here. Time is in sim ticks (10 ticks = 1 second).

import type { BuildingId } from './buildings';
import type { ResourceBag } from './resources';

export const TICKS_PER_SECOND = 10;

export const BALANCE = {
  map: {
    size: 64,
    /** Wood logs per forest tile; tile turns to grass when empty. */
    logsPerTree: 3,
    /** Radius around the keep kept free of water/forest at start. */
    startClearRadius: 7,
  },

  start: {
    peasants: 8,
    gold: 500,
    stockpile: { wood: 100, stone: 40 } as ResourceBag,
    granary: { apple: 40 } as ResourceBag,
    popularity: 60,
  },

  peasant: {
    /** Tiles per tick. 0.12 = 1.2 tiles per second. */
    speed: 0.12,
    /** Ticks between attempts when a worker is blocked (no input, no route). */
    retryTicks: 20,
  },

  /** Building costs. */
  cost: {
    keep: {},
    campfire: {},
    stockpile: { wood: 10 },
    granary: { wood: 15 },
    woodcutter: { wood: 3 },
    quarry: { wood: 20 },
    hunter_lodge: { wood: 5 },
    orchard: { wood: 5 },
    wheat_farm: { wood: 15 },
    mill: { wood: 20, gold: 20 },
    bakery: { wood: 10, stone: 5, gold: 10 },
    hovel: { wood: 8 },
    barracks: { wood: 30, stone: 20 },
    well: { wood: 5, stone: 10 },
    bathhouse: { wood: 20, stone: 20, gold: 20 },
  } satisfies Record<BuildingId, ResourceBag> as Record<BuildingId, ResourceBag>,

  /** Fraction of the cost returned on demolition. */
  demolishRefund: 0.5,

  storage: {
    stockpileCapacity: 500,
    granaryCapacity: 250,
  },

  housing: {
    keep: 8,
    hovel: 6,
  },

  jobs: {
    woodcutter: { radius: 9, chopTicks: 40, processTicks: 30, output: 4 },
    quarry: { workTicks: 120, output: 3 },
    /** Hunting does not use up the forest; game is dressed at the lodge. */
    hunter_lodge: { radius: 10, chopTicks: 70, processTicks: 40, output: 3 },
    orchard: { workTicks: 220, output: 4 },
    wheat_farm: { workTicks: 300, output: 6 },
    mill: { workTicks: 60, input: 3, output: 3 },
    bakery: { workTicks: 80, input: 2, output: 5 },
  },

  /** Consumer input buffer holds this many batches before deliveries skip it. */
  inputBufferBatches: 3,
  /** How many batches a worker fetches from storage at once. */
  fetchBatches: 2,

  food: {
    /** Food is eaten every this many ticks. */
    periodTicks: 300,
    /** Units per person per period at the given ration level. */
    perPerson: [0, 0.125, 0.25, 0.5],
    /** Popularity per ration level: none, half, normal, double. */
    rationEffect: [-8, -4, 0, 4],
    /** Extra popularity when people could not be fed what was set. */
    shortageEffect: -4,
    /** Popularity for each food type eaten beyond the first. */
    varietyPerExtraType: 1,
  },

  tax: {
    min: -3,
    max: 5,
    /** Gold per person per popularity period, index = level - min. Negative = bribe paid. */
    goldPerPerson: [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1.0],
    /** Popularity effect, index = level - min. */
    effect: [5, 3, 1, 0, -2, -4, -6, -8, -11],
  },

  military: {
    /** Gold to turn one free peasant into a soldier. */
    recruitCost: { gold: 20 } as ResourceBag,
    soldiersPerBarracks: 4,
    /** Gold per soldier per popularity period; unpaid soldiers leave the service one per period. */
    upkeep: 0.5,
    /** +1 popularity ("safety") per this many soldiers, up to safetyMax. */
    soldiersPerSafety: 3,
    safetyMax: 3,
    /** Patrol: walk to a random tile this far from the keep, then stand for standTicks. */
    patrolRadius: 7,
    standTicks: 40,
  },

  seasons: {
    /** One season lasts this many ticks (3 minutes); a year has 4 seasons: spring, summer, autumn, winter. */
    lengthTicks: 1800,
    /** Output multiplier per building and season [spring, summer, autumn, winter]; missing = 1. 0 = no work. */
    output: {
      wheat_farm: [0.6, 1, 1.4, 0],
      orchard: [0.3, 1, 1.5, 0],
      hunter_lodge: [1, 1, 1, 0.6],
    } as Partial<Record<BuildingId, number[]>>,
    /** Winter heating: wood per house (keep and each hovel) every food period. */
    woodPerHouse: 1,
    /** Popularity while people freeze (no wood in winter). */
    coldEffect: -4,
  },

  fields: {
    /** Fertility lost per harvested batch, gained per food period while fallow; floor and start value. */
    lossPerBatch: 0.06,
    regainPerPeriod: 0.04,
    min: 0.3,
    start: 1,
  },

  dues: {
    /** Share of food and grain in storage the church takes at the end of each autumn. */
    titheShare: 0.1,
    /** Popularity for a year after paying or refusing the tithe. */
    tithePaid: 2,
    titheRefused: -3,
    /** Robota: how many people go to work for the lord and for how long. */
    robotaPeople: 3,
    robotaTicks: 900,
  },

  health: {
    /** A house has good water with a well within this many tiles. */
    wellRadius: 10,
    /** Chance per popularity period that sickness breaks out: base + bad-water share * badWater + per overcrowded person. */
    base: 0.015,
    badWater: 0.09,
    overcrowding: 0.01,
    /** Each bathhouse lowers that chance by this share (at most 70 %). */
    bathhouseCut: 0.35,
    /** People who fall ill at once, and for how long (halved with a bathhouse). */
    sickAtOnce: [1, 3],
    sickTicks: 1500,
    /** Popularity: -1 per this many sick; +1 when at least 80 % of houses have good water. */
    sickPerPoint: 2,
    sickMax: -5,
  },

  fire: {
    /** Chance per popularity period that a wooden building catches fire (bakery x3, summer x2, winter x0.5). */
    chance: 0.0012,
    /** Heat grows by this every 10 ticks; at 100 the building burns down. */
    heatPerStep: 2,
    /** Each firefighter at the door lowers the heat by this every 10 ticks, if a well is near. */
    douse: 3,
    wellRadius: 12,
    firefighters: 4,
    /** Each soldier on watch (the night watchman's job) lowers the ignition chance by this share, at most watchMax. */
    watchPerSoldier: 0.1,
    watchMax: 0.5,
    /** Above this heat, every 10 ticks the fire may jump to a wooden building within spreadTiles. */
    spreadHeat: 50,
    spreadChance: 0.02,
    spreadTiles: 2,
  },

  bandits: {
    /** Carriers farther than this from the keep, with no soldier within guardTiles, may be robbed. */
    safeTiles: 14,
    guardTiles: 9,
    /** Chance per popularity period for each such carrier. */
    chance: 0.05,
    /** Popularity after a robbery, for a few periods. */
    effect: -1,
    periods: 3,
  },

  events: {
    /** First event no earlier than this tick, then a roll every checkTicks. */
    firstAfterTicks: 900,
    checkTicks: 600,
    /** Chance per roll that an event fires (when none is open). */
    chance: 0.45,
    /** The same random event does not come back sooner than this (one year). */
    cooldownTicks: 7200,
  },

  popularity: {
    /** Popularity, taxes and migration are evaluated every this many ticks. */
    periodTicks: 100,
    /** value += trend * step each period. */
    step: 0.25,
    /** Above this people arrive, below they leave. */
    threshold: 50,
    /** -1 popularity per this many people above housing capacity. */
    overcrowdingPerPerson: 0.5,
  },
} as const;

/** Crisis scenarios (decrees only, one turn = one week). Scenario-specific numbers live in config/crisis.ts. */
export const CRISIS = {
  /**
   * Decrees are switches (every one can be on). Council fatigue brakes "all on": order lost per week (per hour in a fire)
   * by the number of decrees in force (index = count; last value repeats).
   */
  fatigue: [0, 0, 0, 0, 2.5, 7],
  /** Weekly tax and trade income per 1000 inhabitants (gold). */
  incomePer1000: 4.5,
  /** Grain carts eaten per 1000 inhabitants per week at full rations. */
  eatPer1000: 1,
  /** Share of the shortfall that dies of hunger in a week with no food at all. */
  starveDeathRate: 0.03,
  /** Order lost in a week with no food at all (scaled by the shortfall). */
  starveOrder: 14,
  /** Order lost per 1 % of the population that died this week (fear). */
  fearPerPercentDead: 3.5,
  /** Famine: a harvest below this many weeks of food costs up to this much order at once (empty fields). */
  thinHarvestWeeks: 8,
  thinHarvestOrder: 30,
  /** Order lost per week when the treasury cannot pay the decrees' upkeep. */
  unpaidOrder: 6,
  /** Order drifts toward this value by `orderDrift` of the gap each week. */
  orderRest: 50,
  orderDrift: 0.08,
  /** Plague: weekly infections per sick person in a fully susceptible town, then deaths and recoveries per sick. */
  plague: { beta: 1.2, death: 0.3, recover: 0.22, fleeAtSickShare: 0.01, fleeRate: 0.012 },
  /** Frost: fuel (cords) per 1000 people per week per degree below +5 °C; cold deaths when short. */
  frost: { fuelPerDegree: 0.09, coldDeathRate: 0.006, coldSickOrder: 4, freezeBelow: -8, frozenMillShare: 0.55 },
  /** Fire (one turn = one hour): new fires per burning house, share doused unaided, share of burning houses that burn out, deaths per newly lit house, order lost per 1 % of the town burned in an hour. */
  fire: { spread: 0.8, douse: 0.13, burnout: 0.45, deathsPerHouse: 0.3, orderPerPercent: 0.55, orderPerDeath: 0.06 },
  /** Siege: powder barrels burned per week, defenders lost per wall point shot away, defenders lost per 100 enemies hit in a sortie, assault strength per enemy soldier, share of defenders lost in an assault fought on even terms, share of the enemy lost in a failed assault. */
  siege: { powderPerWeek: 2.6, powderPerAssault: 6, lossPerWallPoint: 0.9, sortieCost: 1.5, assaultPerEnemy: 0.034, assaultLoss: 0.06, enemyAssaultLoss: 0.1, hungerDefense: 0.4 },
  /** Survivor share (of the starting population) for 3, 2 and 1 star. */
  stars: [0.9, 0.8, 0.65],
} as const;

/** Battle mode (squads, 10 Hz). Per-kind stats; damage is per man per tick. */
export const BATTLE = {
  /**
   * Continuous attack mode: enemy reinforcements wait in a camp on the map from the start and leave in small
   * groups. A wave due at tick T starts leaving at T * compress, one squad every `stagger` ticks.
   */
  continuous: { compress: 0.8, stagger: 60 },
  /** Ticks per turn in turn-based mode (4 s). */
  turnTicks: 40,
  /** Seconds of uncontested presence near the flag needed to take it (in ticks). */
  captureTicks: 300,
  /** An attacker within this distance of the flag (tiles) is taking it. */
  holdRadius: 2,
  /** A defender closer than this to the flag (tiles) blocks the capture. */
  captureRadius: 3,
  /** Melee reach between squad centres (tiles). */
  meleeRange: 1.4,
  /** Idle melee squads charge enemies this close (tiles). */
  engageRadius: 3,
  /** Idle squads with the charge stance go after enemies this close (tiles). */
  chargeRadius: 8,
  /** A group moved together keeps its arrangement, squeezed to at most this many tiles from its middle. */
  formationSpan: 3,
  /** Field battles: the flag holder's AI meets enemies that come this close to the flag (tiles). */
  fieldGuard: 12,
  /** Field battles: AI squads posted at their own flag only go for enemies this close to it (they keep the flag). */
  keeperReach: 5,
  /** Field attacker AI: line step (tiles per decision), how far ahead of the line a squad may be, engage radius, shooters' distance behind the line, horsemen's flank point offset from the flag. */
  fieldAttack: { step: 3, slack: 1.5, engage: 6, shooterGap: 2, wingX: 7, wingY: 9 },
  /** Range bonus on walls and towers (tiles). */
  wallRange: 0,
  towerRange: 1,
  pierceKeeps: 0.3,
  /** Melee blows into the side and the back of a squad (relative to where it faces). */
  flank: 1.35,
  rear: 1.7,
  /** Horsemen that ran this many tiles hit the first blow this much harder and shake the target; braced spears (hit from the front) instead cost the riders this share of their strength. */
  chargeRun: 3,
  chargeMult: 2.2,
  chargeBite: 0.15,
  chargeShock: 12,
  braceHurts: 0.12,
  /** A squad that breaks costs friends within this radius this much morale. */
  routShockRadius: 4,
  routShock: 7,
  /** Veterans: enemy men killed for levels 1, 2, 3; damage bonus per level. */
  vetXp: [10, 30, 60],
  vetBonus: 0.1,
  /** Field campaign: gold added to what was left after a won battle; share of each squad's lost men back by the next battle. */
  campaignReward: 500,
  campaignHeal: 0.5,
  /** Missiles in field battles: volleys into men in the open, no walls to hide behind. */
  fieldRanged: 2,
  /** Melee damage multipliers, attacker kind -> target kind (the counters). Anything not listed is 1. */
  vs: {
    knights: { archers: 1.5, gunners: 1.5, catapult: 1.5, cannon: 1.5, crossbows: 1.5, swords: 1.7, militia: 1.6 },
    spearmen: { knights: 2.5 },
    swords: { infantry: 1.3, militia: 1.4, spearmen: 1.5 },
    infantry: { spearmen: 1.3 },
  } as Record<string, Record<string, number>>,
  /** Range bonus for shooters standing on a hill (tiles). */
  hillRange: 1,
  /** Damage taken by a squad on a wall or tower from missiles and from below. */
  wallCover: 0.55,
  /** Damage taken by a squad in trees from missiles. */
  treeCover: 0.7,
  /** Defenders on a wall hit squads at its foot (stones, boiling water) with this share of their melee. */
  wallDrop: 0.6,
  /** Morale lost per 1 % of the squad's max strength lost; regained per tick out of combat. */
  moralePerPercent: 0.8,
  moraleRegen: 0.04,
  /** Extra morale per tick near a leader (aura), even in combat; enough to rally a fleeing squad. */
  auraRegen: 0.12,
  /** Morale at which a squad breaks and runs. */
  routAt: 22,
  /** Routed squads take this much more damage. */
  routedTaken: 1.6,
  /** Placing a ladder takes this many ticks. */
  ladderTicks: 30,
  /** After a night alarm the garrison's AI needs this long before it reacts (ticks). */
  wakeTicks: 150,
  /** Unbarring a gate from inside takes this many ticks. */
  openTicks: 40,
  /** Melee damage dealt by men standing in a marsh or a ford (bad footing). */
  footing: 0.8,
  /**
   * Defence works, built by a defending player. Sieges pay with points (start + income per minute), field battles
   * with the army's gold. build = ticks during the battle (before it starts everything is ready at once).
   */
  works: {
    start: 100,
    income: 20,
    /** Own men must be this close to build during the battle; no enemy closer than foeGap (before the start: foeGapStart). */
    builders: 7,
    foeGap: 2.5,
    foeGapStart: 4,
    /** Nothing may be built this close to the flag (tiles). */
    flagGap: 2,
    /** Hot water or pitch from the wall: hits everyone below for a share of full strength; needs men within `crew` tiles. */
    cauldron: { cost: 40, build: 100, uses: 4, reload: 150, reach: 1.7, crew: 4, bite: 0.16 },
    /** Stakes: attackers crawl through (and hack them down, damage per man per tick), horses get hurt every tick. */
    palisade: { cost: 15, build: 60, hp: 260, hack: 0.05, speed: 0.15, horse: 0.002, tangled: 0.6 },
    /** Covered pits: the first squads to step in lose men and stop for a while. */
    pits: { cost: 20, build: 80, uses: 2, bite: 0.14, stuck: 30 },
    /** Masons patch a damaged (still standing) wall, tower or gate. */
    repair: { cost: 20, build: 80, hp: 300 },
  },
  /** Movement cost multipliers. */
  speed: { marsh: 0.4, ford: 0.55, rough: 0.6, road: 1.15, ladder: 0.35, rubble: 0.6, trees: 0.6, hill: 0.75 },
  /** Hit points of wall pieces. */
  hp: { wall: 600, tower: 900, gate: 600 },
  /**
   * Unit kinds. men, hp per man, melee and ranged damage per man per hit, range (tiles), speed (tiles per tick),
   * siege damage, reload (ticks), missileTaken and armor (share of missile and melee damage that gets through),
   * pierce (bolts leave only `pierceKeeps` of the target's missile armour), cost (gold) and train (seconds) for recruiting.
   */
  units: {
    infantry: { men: 30, hp: 10, melee: 0.05, ranged: 0, range: 0, speed: 0.085, siege: 0, reload: 1, missileTaken: 1, armor: 1, cost: 40, train: 8 },
    militia: { men: 30, hp: 7, melee: 0.032, ranged: 0, range: 0, speed: 0.08, siege: 0, reload: 1, missileTaken: 1, armor: 1, cost: 25, train: 4 },
    knights: { men: 12, hp: 24, melee: 0.11, ranged: 0, range: 0, speed: 0.13, siege: 0, reload: 1, missileTaken: 0.6, armor: 1, cost: 90, train: 15, charge: true },
    archers: { men: 24, hp: 7, melee: 0.02, ranged: 0.016, range: 7, speed: 0.09, siege: 0, reload: 1, missileTaken: 1, armor: 1, cost: 45, train: 10 },
    gunners: { men: 24, hp: 8, melee: 0.025, ranged: 0.03, range: 6, speed: 0.08, siege: 0, reload: 4, missileTaken: 1, armor: 1, cost: 60, train: 12 },
    ladders: { men: 24, hp: 9, melee: 0.045, ranged: 0, range: 0, speed: 0.075, siege: 0, reload: 1, missileTaken: 1, armor: 1, cost: 25, train: 6 },
    ram: { men: 12, hp: 20, melee: 0, ranged: 0, range: 0, speed: 0.045, siege: 0.22, reload: 1, missileTaken: 0.15, armor: 1, cost: 60, train: 20 },
    catapult: { men: 8, hp: 16, melee: 0, ranged: 0, range: 14, speed: 0.03, siege: 70, reload: 90, missileTaken: 0.6, armor: 1, cost: 120, train: 30 },
    cannon: { men: 8, hp: 16, melee: 0, ranged: 0, range: 16, speed: 0.03, siege: 90, reload: 130, missileTaken: 0.6, armor: 1, cost: 150, train: 35 },
    /** Long spears: cheap, slow, the answer to horsemen. */
    spearmen: { men: 30, hp: 10, melee: 0.034, ranged: 0, range: 0, speed: 0.078, siege: 0, reload: 1, missileTaken: 1, armor: 1, cost: 40, train: 7 },
    /** Armoured swordsmen: few, expensive, hard to kill with arrows or in the press. */
    swords: { men: 20, hp: 14, melee: 0.07, ranged: 0, range: 0, speed: 0.072, siege: 0, reload: 1, missileTaken: 0.55, armor: 0.7, cost: 75, train: 12 },
    /** Crossbows: shorter range and slow to span, but the bolt goes through armour. */
    crossbows: { men: 20, hp: 8, melee: 0.022, ranged: 0.032, range: 6, speed: 0.08, siege: 0, reload: 3, missileTaken: 1, armor: 1, cost: 55, train: 10, pierce: true },
  },
} as const;

/**
 * Tactics mode (src/sim/tactics): every soldier is simulated. Distances in map pixels (a tile is `tile` px),
 * times in ticks (10 per second), damage and hit points per man.
 */
type TacKindName = 'militia' | 'infantry' | 'spearmen' | 'swords' | 'knights' | 'archers' | 'crossbows';

export const TACTICS = {
  tile: 24,
  /** Distance between men in a formation. */
  gap: 8,
  /** Men closer than this push each other away. */
  body: 7,
  /** Ticks the attackers need alone at the flag to take it (castle, open field), radius in tiles, and how many times they must outnumber the defenders there. */
  capture: { castle: 200, field: 350, radius: 2.6, odds: 2, least: 4 },
  /** A side with fewer men able to fight than this share of all it had gives up. */
  giveUp: 0.08,
  /** Ticks the beaten side runs before the battle ends, and how long before reinforcements the player hears about them. */
  lastRun: 45,
  notice: 180,
  /** Share of a blow from the front that gets through standing spears. */
  brace: 0.5,
  /** Hit points of map pieces. A gate falls to the ram, axes and shots, a wall to catapults and cannons. */
  hp: { wall: 500, tower: 1300, gate: 760, woodWall: 420, woodTower: 700, stakes: 90 },
  /** Speed multipliers of the ground. */
  ground: { rough: 0.7, trees: 0.6, hill: 0.85, marsh: 0.4, ford: 0.5, rubble: 0.55, road: 1.15 } as Record<string, number>,
  /** Share of missiles stopped by what the target hides behind. */
  cover: { wall: 0.6, trees: 0.45, shield: 0.35, roof: 0.88 },
  /** Extra range for shooters on a wall, a tower or a hill, and extra damage of blows struck downhill. */
  height: { range: 30, blow: 1.25 },
  /** Blow into the back or the side. */
  back: 1.6,
  /** Horsemen that ran at least `run` ticks hit this much harder; standing spears turn it against them. */
  charge: { run: 12, mult: 2.7, push: 7, spears: 15 },
  /** Men look for enemies this far from their place: on the march, holding, attacking. */
  engage: { march: 22, hold: 62, attack: 110, wall: 42 },
  /** After a fresh order men ignore enemies for a moment, so a squad can be pulled out of a fight. */
  pullOut: 18,
  morale: { perLoss: 128, rearLoss: 1.5, breakAt: 20, rally: 50, rallyAfter: 50, regen: 0.35, aura: 0.6, auraRadius: 96, shock: 7, shockRadius: 96, kill: 0.5 },
  /** Ladders: ticks to raise, to climb, gap between climbers, hit points against the men who push it away, how many a squad carries. */
  ladder: { raise: 25, climb: 20, every: 7, hp: 90, carry: 3, fall: 5 },
  stairs: { climb: 7, every: 2 },
  siegeTower: { climb: 9, every: 3 },
  /** Men break a gate by hand this much per blow, stakes this much. */
  hack: { gate: 1.1, stakes: 3 },
  /** Undisturbed attackers inside throw a gate open after this many ticks. */
  openGate: 30,
  works: { stakes: { cost: 15 }, pits: { cost: 25, bites: 14 } },
  /**
   * Rules of the campaign versions (src/sim/tactics/twist.ts). ink: tiles in the pot, ticks to one more, how long a stroke
   * lasts, hit points of a thicket tile. light: radius in tiles, px per tick, own courage and enemy fear per tick, harder
   * blows. feast: ticks between bites, how far a squad reaches (tiles), bites for one man back.
   */
  twist: {
    ink: { foe: [0.85, 1.1, 1.15], pot: 20, refill: 22, lasts: 320, hp: 70 },
    light: { foe: [0.85, 1.1, 1.2], radius: 4.2, speed: 5, cheer: 0.25, fear: 0.16, blow: 1.3 },
    feast: { foe: [0.95, 1.2, 1.35], every: 7, reach: 2.6, portion: 3 },
  },
  /**
   * Campaign: gold for a won battle (more if the army and the gold together are worth less than `least`, so a hard-won
   * battle does not decide the next one), share of the missing men back by the next one, kills for each veteran star,
   * what one star adds to blows, shots and courage, and the strength of the enemy in the three battles
   * (1 = as in the single battle).
   */
  campaign: { reward: 400, least: 1000, heal: 0.5, vetXp: [15, 40, 80], vetBonus: 0.08, foe: [0.85, 1.1, 1.2] },
  /**
   * Between two campaign battles the player picks one of these: `drill` = kills added to every squad, `raid` = share of
   * the enemy that is left, `delay` = ticks by which the next reinforcements are late, `recruit` = the squad that joins
   * and its experience. `offer` = what is on offer after the first and after the second battle.
   */
  boons: { drill: 25, raid: 0.88, delay: 900, recruit: { kind: 'swords', xp: 15 }, offer: [['heal', 'recruit', 'delay'], ['drill', 'recruit', 'raid']] },
  /** Extra gold for another try after a lost campaign battle, per loss, and how many losses count. */
  help: { gold: 120, most: 3 },
  /** Share of own men lost that still earns a gold and a silver win. */
  medal: { gold: 0.35, silver: 0.6 },
  /** The army from `adviseArmy`: what to hire first, then with what is left, and where its front stands (tiles). */
  advice: {
    army: ['spearmen', 'archers', 'spearmen', 'swords', 'archers', 'spearmen', 'swords', 'archers', 'swords', 'knights', 'crossbows', 'knights', 'infantry'],
    rest: ['archers', 'infantry', 'spearmen', 'militia'],
    most: 20,
    front: { field: 11.3, mill: 20.5, duke: 14 },
  } as { army: TacKindName[]; rest: TacKindName[]; most: number; front: Record<string, number> },
  engines: {
    ram: { hp: 420, reload: 24, gate: 46, wall: 14 },
    catapult: { hp: 160, reload: 95, range: 336, min: 90, wall: 85, splash: 15, men: 14, scatter: 11, flight: 24 },
    cannon: { hp: 180, reload: 125, range: 360, min: 40, wall: 120, splash: 11, men: 18, scatter: 8, flight: 7 },
    tower: { hp: 520 },
    ballista: { hp: 110, reload: 54, range: 250, men: 14, engine: 34 },
    cauldron: { hp: 60, reload: 210, radius: 30, men: 9, uses: 6, atLeast: 4 },
  },
  /**
   * men, hp, dmg per blow, cd ticks between blows, reach, speed px per tick, taken = share of damage that gets through armour,
   * shot: range, dmg, reload, scatter px per 100 px, pierce = ignores armour and shields.
   */
  units: {
    militia: { men: 28, hp: 8, dmg: 2.2, cd: 11, reach: 11, speed: 1.95, taken: 1, morale: 70, cost: 25 },
    infantry: { men: 28, hp: 12, dmg: 3.2, cd: 10, reach: 11, speed: 1.9, taken: 0.85, morale: 95, cost: 45, shield: true },
    spearmen: { men: 28, hp: 11, dmg: 2.8, cd: 11, reach: 17, speed: 1.75, taken: 0.95, morale: 90, cost: 40 },
    swords: { men: 18, hp: 19, dmg: 5.4, cd: 11, reach: 12, speed: 1.65, taken: 0.62, morale: 115, cost: 80 },
    knights: { men: 12, hp: 28, dmg: 6, cd: 11, reach: 15, speed: 3.7, taken: 0.68, morale: 115, cost: 95 },
    archers: { men: 22, hp: 8, dmg: 1.7, cd: 12, reach: 10, speed: 2, taken: 1, morale: 75, cost: 50, shot: { range: 170, dmg: 2.5, reload: 42, scatter: 15 } },
    crossbows: { men: 18, hp: 9, dmg: 1.9, cd: 12, reach: 10, speed: 1.8, taken: 0.9, morale: 80, cost: 60, shot: { range: 145, dmg: 4.9, reload: 85, scatter: 10, pierce: true } },
    gunners: { men: 18, hp: 9, dmg: 2, cd: 12, reach: 10, speed: 1.75, taken: 0.95, morale: 80, cost: 65, shot: { range: 135, dmg: 6.8, reload: 100, scatter: 12, pierce: true, flat: true } },
    ladders: { men: 26, hp: 11, dmg: 2.9, cd: 10, reach: 11, speed: 1.75, taken: 0.9, morale: 95, cost: 40 },
    ram: { men: 12, hp: 10, dmg: 2, cd: 12, reach: 10, speed: 1.1, taken: 1, morale: 100, cost: 60 },
    catapult: { men: 6, hp: 9, dmg: 1.8, cd: 12, reach: 10, speed: 0.9, taken: 1, morale: 90, cost: 90 },
    cannon: { men: 6, hp: 9, dmg: 1.8, cd: 12, reach: 10, speed: 0.8, taken: 1, morale: 90, cost: 110 },
    tower: { men: 24, hp: 13, dmg: 3.5, cd: 10, reach: 11, speed: 0.75, taken: 0.8, morale: 110, cost: 100 },
    ballista: { men: 4, hp: 9, dmg: 1.8, cd: 12, reach: 10, speed: 0.9, taken: 1, morale: 90, cost: 60 },
    cauldron: { men: 4, hp: 9, dmg: 1.8, cd: 12, reach: 10, speed: 1, taken: 1, morale: 90, cost: 45 },
  } as Record<string, {
    men: number; hp: number; dmg: number; cd: number; reach: number; speed: number; taken: number; morale: number; cost: number; shield?: boolean;
    shot?: { range: number; dmg: number; reload: number; scatter: number; pierce?: boolean; flat?: boolean };
  }>,
  /** Damage multipliers, attacker kind -> target kind. */
  vs: {
    spearmen: { knights: 2.6 },
    knights: { archers: 1.5, crossbows: 1.5, gunners: 1.5, militia: 1.4 },
    swords: { spearmen: 1.4 },
    infantry: { spearmen: 1.2 },
  } as Record<string, Record<string, number>>,
} as const;
