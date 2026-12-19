// Crisis mode: a city ruled only through decrees. One turn = one week. Pure functions over plain JSON state,
// seeded randomness, no Phaser. Data in config/crisis.ts, constants in CRISIS (balance.ts).

import { CRISIS } from '../../config/balance';
import { crisisById, type CrisisScenario, type Decree, type Effects, type PetitionChoice } from '../../config/crisis';
import { createRng, nextFloat, type RngState } from '../rng';

/** What moved the town's order this turn (points). `cold` doubles as "houses lost" in a fire and "walls in ruins" in a siege. */
export interface OrderWhy {
  decrees: number;
  deaths: number;
  hunger: number;
  cold: number;
  unpaid: number;
  /** Drift back toward everyday calm (and relief after a repelled assault). */
  calm: number;
}

export interface WeekLog {
  week: number;
  pop: number;
  sick: number;
  died: number;
  starved: number;
  froze: number;
  fled: number;
  food: number;
  fuel: number;
  gold: number;
  order: number;
  /** Grain or fuel ran out this week (share of need missing, 0..1). */
  hunger: number;
  cold: number;
  /** Mills could grind only this share of the need (frost). */
  milled: number;
  temp?: number;
  unpaid: boolean;
  /** Grain reaped this week (famine). */
  harvested: number;
  /** Fire: houses alight and houses lost so far, new fires and houses put out this hour. */
  burning?: number;
  burned?: number;
  lit?: number;
  doused?: number;
  /** Siege: wall strength and enemy soldiers after this week; assault fought this week (attack/defence ratio, under 1 = repelled). */
  walls?: number;
  enemy?: number;
  assault?: number;
  enemyLost?: number;
  why?: OrderWhy;
  /** Order moved by petitions answered before this turn. */
  petition?: number;
  /** Chronicle: decrees in force during this turn and the petition answered before it ([petition, choice]). */
  on?: string[];
  answer?: [string, string];
}

export type CrisisOutcome = null | { kind: 'won'; stars: number } | { kind: 'revolt' } | { kind: 'empty' } | { kind: 'fallen' };

export interface CrisisState {
  version: 1;
  scenario: string;
  seed: number;
  rng: RngState;
  /** Weeks already played. */
  week: number;
  pop: number;
  sick: number;
  dead: number;
  fled: number;
  food: number;
  fuel: number;
  gold: number;
  order: number;
  /** Seed grain kept for sowing (famine). */
  seedGrain: number;
  /** Fire: houses alight now and houses lost (burned out or pulled down). */
  burning: number;
  burned: number;
  /** Siege: wall strength 0..100 and enemy soldiers left. */
  walls: number;
  enemy: number;
  /** Siege: reinforcements that joined the garrison (stars count losses against start + joined). */
  joined: number;
  decrees: string[];
  /** Temporary effects from petitions. */
  mods: { effects: Effects; weeks: number }[];
  /** Petition waiting for a decision this week. */
  pending: string | null;
  /** Petition id -> choice id. */
  answers: Record<string, string>;
  /** Order gained or lost through petitions since the last turn (shown in the next turn's breakdown). */
  petitionOrder: number;
  /** Petition answered this turn (goes into the chronicle with the turn). */
  lastAnswer?: [string, string] | null;
  history: WeekLog[];
  outcome: CrisisOutcome;
}

export type CrisisCommand =
  | { type: 'enact'; id: string }
  | { type: 'repeal'; id: string }
  | { type: 'answer'; choice: string }
  | { type: 'endWeek' };

export type CrisisResult = { ok: true } | { ok: false; reason: 'slots' | 'gold' | 'excluded' | 'unknown' | 'pending' | 'over' | 'needs' };

export function scenarioOf(s: CrisisState): CrisisScenario {
  const sc = crisisById(s.scenario);
  if (!sc) throw new Error(`unknown crisis ${s.scenario}`);
  return sc;
}

export function createCrisis(id: string, seed = 1): CrisisState {
  const sc = crisisById(id);
  if (!sc) throw new Error(`unknown crisis ${id}`);
  const s: CrisisState = {
    version: 1,
    scenario: id,
    seed,
    rng: createRng(seed),
    week: 0,
    ...sc.start,
    seedGrain: sc.start.seedGrain ?? 0,
    burning: sc.fire?.burning ?? 0,
    burned: 0,
    walls: sc.siege?.walls ?? 0,
    enemy: sc.siege?.enemy ?? 0,
    joined: 0,
    dead: 0,
    fled: 0,
    decrees: [],
    mods: [],
    pending: null,
    answers: {},
    petitionOrder: 0,
    history: [],
    outcome: null,
  };
  openPetition(s);
  return s;
}

function decreeOf(sc: CrisisScenario, id: string): Decree | undefined {
  return sc.decrees.find((d) => d.id === id);
}

export function canEnact(s: CrisisState, id: string): CrisisResult {
  const sc = scenarioOf(s);
  const d = decreeOf(sc, id);
  if (!d) return { ok: false, reason: 'unknown' };
  if (s.outcome) return { ok: false, reason: 'over' };
  if (s.decrees.includes(id)) return { ok: true };
  if (d.excludes?.some((x) => s.decrees.includes(x))) return { ok: false, reason: 'excluded' };
  if (s.gold < d.cost) return { ok: false, reason: 'gold' };
  return { ok: true };
}

export function choiceAllowed(s: CrisisState, c: PetitionChoice): boolean {
  if (c.needs && !s.decrees.includes(c.needs)) return false;
  // Whatever the choice takes must be there: gold in the treasury, seed grain in the store.
  if (s.gold + (c.gold ?? 0) < 0) return false;
  if (s.seedGrain + (c.seedGrain ?? 0) < 0) return false;
  return true;
}

export function dispatchCrisis(s: CrisisState, cmd: CrisisCommand): CrisisResult {
  if (s.outcome) return { ok: false, reason: 'over' };
  const sc = scenarioOf(s);
  switch (cmd.type) {
    case 'enact': {
      const r = canEnact(s, cmd.id);
      if (!r.ok || s.decrees.includes(cmd.id)) return r;
      s.gold -= decreeOf(sc, cmd.id)!.cost;
      s.decrees.push(cmd.id);
      return { ok: true };
    }
    case 'repeal':
      if (!s.decrees.includes(cmd.id)) return { ok: false, reason: 'unknown' };
      s.decrees = s.decrees.filter((d) => d !== cmd.id);
      return { ok: true };
    case 'answer': {
      const p = sc.petitions.find((x) => x.id === s.pending);
      const c = p?.choices.find((x) => x.id === cmd.choice);
      if (!p || !c) return { ok: false, reason: 'unknown' };
      if (!choiceAllowed(s, c)) return { ok: false, reason: 'needs' };
      applyChoice(s, c);
      s.answers[p.id] = c.id;
      s.lastAnswer = [p.id, c.id];
      s.pending = null;
      return { ok: true };
    }
    case 'endWeek':
      if (s.pending) return { ok: false, reason: 'pending' };
      {
        const on = [...s.decrees];
        const answer = s.lastAnswer;
        stepWeek(s);
        const h = s.history[s.history.length - 1];
        if (h) {
          h.on = on;
          if (answer) h.answer = answer;
        }
        s.lastAnswer = null;
      }
      return { ok: true };
  }
}

function applyChoice(s: CrisisState, c: PetitionChoice): void {
  s.gold = Math.max(0, s.gold + (c.gold ?? 0));
  s.petitionOrder += c.order ?? 0;
  s.order = clamp(s.order + (c.order ?? 0), 0, 100);
  s.food = Math.max(0, s.food + (c.food ?? 0));
  s.fuel = Math.max(0, s.fuel + (c.fuel ?? 0));
  if (c.seedGrain) s.seedGrain = Math.max(0, s.seedGrain + c.seedGrain);
  if (c.walls) s.walls = clamp(s.walls + c.walls, 0, 100);
  if (c.enemy) s.enemy = Math.max(0, s.enemy + c.enemy);
  if (c.men) {
    if (c.men < 0) s.dead += Math.min(s.pop, -c.men);
    else s.joined += c.men;
    s.pop = Math.max(0, s.pop + c.men);
  }
  if (c.sick) s.sick += c.sick;
  if (c.leave) {
    const n = Math.round(s.pop * c.leave);
    s.pop -= n;
    s.fled += n;
  }
  if (c.mod) s.mods.push({ effects: { ...c.mod.effects }, weeks: c.mod.weeks });
}

const MULT_KEYS = ['spread', 'lethality', 'outside', 'income', 'eat', 'fuelUse', 'cold', 'flee', 'trade', 'harvest', 'douse', 'defense', 'bombard'] as const;
const FLAT_KEYS = ['order', 'foodIn', 'fuelIn', 'mills', 'seedEat', 'demolish', 'repair', 'sortie'] as const;
export type Combined = Record<(typeof MULT_KEYS)[number] | (typeof FLAT_KEYS)[number], number>;

/** All effects in force (decrees and petition mods) combined. */
export function combinedEffects(s: CrisisState): Combined {
  const sc = scenarioOf(s);
  const out = {} as Combined;
  for (const k of MULT_KEYS) out[k] = 1;
  for (const k of FLAT_KEYS) out[k] = 0;
  const all: Effects[] = [...s.decrees.map((id) => decreeOf(sc, id)!.effects), ...s.mods.map((m) => m.effects)];
  for (const e of all) {
    for (const k of MULT_KEYS) if (e[k] !== undefined) out[k] *= Math.max(0, 1 + e[k]!);
    for (const k of FLAT_KEYS) if (e[k] !== undefined) out[k] += e[k]!;
  }
  out.mills = Math.min(1, out.mills);
  return out;
}

/** Order lost per turn because the council has too many decrees to enforce. */
export function fatigueOf(s: CrisisState): number {
  return at(CRISIS.fatigue, s.decrees.length);
}

export function upkeepOf(s: CrisisState): number {
  const sc = scenarioOf(s);
  return s.decrees.reduce((sum, id) => sum + decreeOf(sc, id)!.upkeep, 0);
}

const at = (list: readonly number[], i: number) => list[Math.min(i, list.length - 1)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Resolves one week. Exported for tests; the game goes through dispatchCrisis({type:'endWeek'}). */
export function stepWeek(s: CrisisState): void {
  const sc = scenarioOf(s);
  if (sc.fire) return stepFireHour(s, sc);
  if (sc.siege) return stepSiegeWeek(s, sc);
  const e = combinedEffects(s);
  const k = s.pop / 1000;
  const noise = () => 0.9 + nextFloat(s.rng) * 0.2;
  const popStart = s.pop;

  // Money: income, then upkeep. Unpaid upkeep angers the town (guards and gravediggers want their wages).
  s.gold += k * CRISIS.incomePer1000 * e.income;
  const upkeep = upkeepOf(s);
  let unpaid = false;
  if (s.gold >= upkeep) s.gold -= upkeep;
  else {
    s.gold = 0;
    unpaid = true;
  }

  // Trade and supplies.
  s.food += sc.trade.food * e.trade + e.foodIn;
  s.fuel += sc.trade.fuel * e.trade + e.fuelIn;
  // Famine: eating the seed grain now, or reaping what was sown.
  let harvested = 0;
  if (e.seedEat > 0 && s.seedGrain > 0) {
    const moved = Math.min(s.seedGrain, e.seedEat);
    s.seedGrain -= moved;
    s.food += moved;
  }
  if (sc.harvest && s.week === sc.harvest.week) {
    harvested = s.seedGrain * sc.harvest.yieldPerSeed * e.harvest * (0.9 + nextFloat(s.rng) * 0.2);
    s.food += harvested;
    s.seedGrain = 0;
  }

  // Frost: temperature, fuel, frozen mills.
  let cold = 0;
  let froze = 0;
  let milled = 1;
  const temp = sc.frost ? at(sc.frost.temp, s.week) : undefined;
  if (sc.frost && temp !== undefined) {
    const need = k * Math.max(0, 5 - temp) * CRISIS.frost.fuelPerDegree * e.fuelUse;
    if (s.fuel >= need) s.fuel -= need;
    else {
      cold = need > 0 ? 1 - s.fuel / need : 0;
      s.fuel = 0;
    }
    froze = Math.round(s.pop * cold * CRISIS.frost.coldDeathRate * e.cold * Math.max(1, -temp / 10) * noise());
    if (temp <= CRISIS.frost.freezeBelow) {
      const cap = sc.frost.millCap * Math.min(1, CRISIS.frost.frozenMillShare + e.mills);
      const want = k * CRISIS.eatPer1000 * e.eat;
      milled = want > 0 ? Math.min(1, cap / want) : 1;
    }
  }

  // Food: only milled grain can be eaten.
  const need = k * CRISIS.eatPer1000 * e.eat;
  const usable = Math.min(s.food, need * milled);
  const hunger = need > 0 ? 1 - usable / need : 0;
  s.food -= usable;
  const starved = Math.round(s.pop * hunger * CRISIS.starveDeathRate * noise());

  // Plague: infections from inside and outside, then deaths and recoveries.
  let plagueDied = 0;
  if (sc.plague) {
    const P = CRISIS.plague;
    const susceptible = Math.max(0, s.pop - s.sick) / Math.max(1, s.pop);
    const inside = s.sick * P.beta * e.spread * susceptible * noise();
    const outside = at(sc.plague.outside, s.week) * e.outside;
    const newSick = Math.min(s.pop - s.sick, inside + outside);
    plagueDied = Math.round(s.sick * P.death * e.lethality * noise());
    const recovered = s.sick * P.recover;
    s.sick = Math.max(0, s.sick + newSick - plagueDied - recovered);
  }

  // Flight: the rich leave when the sickness spreads or the town freezes.
  let fled = 0;
  const fear = sc.plague ? s.sick / Math.max(1, s.pop) : cold * 0.05;
  if (fear > CRISIS.plague.fleeAtSickShare) fled = Math.round(s.pop * CRISIS.plague.fleeRate * e.flee * Math.min(3, fear / CRISIS.plague.fleeAtSickShare) * 0.5);

  const died = plagueDied + starved + froze;
  s.pop = Math.max(0, s.pop - died - fled);
  s.sick = Math.min(s.sick, s.pop);
  s.dead += died;
  s.fled += fled;

  // Order: decrees, fear of death, hunger, cold, unpaid wages, slow drift back toward calm.
  const why: OrderWhy = {
    decrees: e.order - fatigueOf(s),
    deaths: -(died / Math.max(1, popStart)) * 100 * CRISIS.fearPerPercentDead,
    hunger: -hunger * CRISIS.starveOrder,
    cold: -cold * CRISIS.frost.coldSickOrder,
    unpaid: unpaid ? -CRISIS.unpaidOrder : 0,
    calm: 0,
  };
  // Empty fields at harvest time: people see there will be nothing to eat next winter either.
  if (sc.harvest && s.week === sc.harvest.week && harvested < need * CRISIS.thinHarvestWeeks) why.hunger -= CRISIS.thinHarvestOrder * (1 - harvested / (need * CRISIS.thinHarvestWeeks));
  let order = s.order + why.decrees + why.deaths + why.hunger + why.cold + why.unpaid;
  why.calm = (CRISIS.orderRest - order) * CRISIS.orderDrift;
  order += why.calm;
  s.order = clamp(order, 0, 100);

  s.mods = s.mods.map((m) => ({ ...m, weeks: m.weeks - 1 })).filter((m) => m.weeks > 0);
  const petition = s.petitionOrder;
  s.petitionOrder = 0;
  s.history.push({
    petition,
    week: s.week, pop: s.pop, sick: Math.round(s.sick), died, starved, froze, fled,
    food: s.food, fuel: s.fuel, gold: s.gold, order: s.order, hunger, cold, milled, temp, unpaid, harvested, why,
  });
  s.week++;

  const share = s.pop / sc.start.pop;
  const stars = sc.stars ?? CRISIS.stars;
  if (s.order <= 0) s.outcome = { kind: 'revolt' };
  else if (share < stars[2] * 0.6) s.outcome = { kind: 'empty' };
  else if (s.week >= sc.weeks) s.outcome = { kind: 'won', stars: stars.filter((t) => share >= t).length };
  else openPetition(s);
}

/** Siege seen from inside: guns wear the walls down, the garrison repairs, sallies and starves; some weeks the enemy storms. */
function stepSiegeWeek(s: CrisisState, sc: CrisisScenario): void {
  const G = CRISIS.siege;
  const siege = sc.siege!;
  const e = combinedEffects(s);
  const noise = () => 0.9 + nextFloat(s.rng) * 0.2;
  const popStart = s.pop;
  const upkeep = upkeepOf(s);
  let unpaid = false;
  s.gold += (s.pop / 1000) * CRISIS.incomePer1000 * e.income;
  if (s.gold >= upkeep) s.gold -= upkeep;
  else {
    s.gold = 0;
    unpaid = true;
  }
  // Food for the whole town, powder for the guns.
  s.food += e.foodIn;
  const need = siege.mouths * e.eat;
  const eaten = Math.min(s.food, need);
  const hunger = need > 0 ? 1 - eaten / need : 0;
  s.food -= eaten;
  s.fuel += e.fuelIn;
  const assaultNow = siege.assaults.includes(s.week);
  const powderNeed = (G.powderPerWeek + (assaultNow ? G.powderPerAssault : 0)) * e.fuelUse;
  const powder = powderNeed > 0 ? Math.min(1, s.fuel / powderNeed) : 1;
  s.fuel = Math.max(0, s.fuel - powderNeed);
  // Guns and mines against the walls, masons against the guns.
  const strength = s.enemy / siege.enemy;
  // Without powder the town's guns are silent and the besiegers work undisturbed.
  const shot = siege.bombard * strength * e.bombard * noise() * (1 + 0.35 * (1 - powder));
  s.walls = clamp(s.walls - shot + e.repair * (unpaid ? 0.5 : 1), 0, 100);
  let died = Math.round(shot * G.lossPerWallPoint * noise());
  // Sorties hurt the besiegers and cost blood; camp fever and desertion do the rest.
  let enemyLost = e.sortie * noise() + at(siege.attrition, s.week) * noise();
  died += Math.round((e.sortie / 100) * G.sortieCost * noise());
  let assault: number | undefined;
  if (assaultNow) {
    const attack = s.enemy * G.assaultPerEnemy * noise();
    const defence = s.pop * (0.35 + 0.65 * (s.walls / 100)) * (0.55 + 0.45 * powder) * (0.6 + 0.4 * (s.order / 100)) * (1 - hunger * G.hungerDefense) * e.defense;
    assault = attack / Math.max(1, defence);
    died += Math.round(s.pop * G.assaultLoss * Math.min(2, assault));
    enemyLost += s.enemy * G.enemyAssaultLoss / Math.max(0.5, assault);
  }
  died = Math.min(s.pop, died);
  s.pop -= died;
  s.dead += died;
  s.enemy = Math.max(0, s.enemy - enemyLost);
  const why: OrderWhy = {
    decrees: e.order - fatigueOf(s),
    deaths: -(died / Math.max(1, popStart)) * 100 * 0.9,
    hunger: -hunger * CRISIS.starveOrder,
    cold: s.walls < 30 ? -3 : 0, // walls in ruins
    unpaid: unpaid ? -CRISIS.unpaidOrder : 0,
    calm: assault !== undefined && assault <= 1 ? 6 : 0, // a repelled assault lifts the town
  };
  let order = s.order + why.decrees + why.deaths + why.hunger + why.cold + why.unpaid + why.calm;
  const drift = (CRISIS.orderRest - order) * CRISIS.orderDrift;
  why.calm += drift;
  order += drift;
  s.order = clamp(order, 0, 100);
  s.mods = s.mods.map((m) => ({ ...m, weeks: m.weeks - 1 })).filter((m) => m.weeks > 0);
  const petition = s.petitionOrder;
  s.petitionOrder = 0;
  s.history.push({
    petition,
    week: s.week, pop: s.pop, sick: 0, died, starved: 0, froze: 0, fled: 0, food: s.food, fuel: s.fuel, gold: s.gold, order: s.order,
    hunger, cold: powder < 1 ? 1 - powder : 0, milled: 1, unpaid, harvested: 0, walls: s.walls, enemy: s.enemy, assault, enemyLost, why,
  });
  s.week++;
  const stars = sc.stars ?? CRISIS.stars;
  const share = garrisonShare(s);
  if (assault !== undefined && assault > 1) s.outcome = { kind: 'fallen' };
  else if (s.order <= 0) s.outcome = { kind: 'revolt' };
  else if (s.week >= sc.weeks) s.outcome = { kind: 'won', stars: stars.filter((t) => share >= t).length };
  else openPetition(s);
}

/** Siege: share of the garrison still standing, counted against everyone who ever served (start + reinforcements). */
export function garrisonShare(s: CrisisState): number {
  return s.pop / Math.max(1, scenarioOf(s).start.pop + s.joined);
}

/** Share of the houses still standing (fire scenarios). */
export function housesSaved(s: CrisisState): number {
  const sc = scenarioOf(s);
  return sc.fire ? Math.max(0, 1 - (s.burned + s.burning) / sc.fire.houses) : 1;
}

/** Fire: one hour. Flames jump with the wind, people put some out, the rest burns down. */
function stepFireHour(s: CrisisState, sc: CrisisScenario): void {
  const F = CRISIS.fire;
  const fire = sc.fire!;
  const e = combinedEffects(s);
  const noise = () => 0.9 + nextFloat(s.rng) * 0.2;
  const upkeep = upkeepOf(s);
  let unpaid = false;
  if (s.gold >= upkeep) s.gold -= upkeep;
  else {
    s.gold = 0;
    unpaid = true;
  }
  const wind = fire.wind[Math.min(s.week, fire.wind.length - 1)];
  const standing = Math.max(0, fire.houses - s.burned - s.burning);
  // Firebreak: houses pulled down ahead of the flames are lost, but they do not burn.
  const pulled = Math.min(standing, e.demolish);
  // A town that trusts its council passes buckets; an angry one saves its own goods (order 60 = full effort).
  const will = Math.min(1.15, 0.55 + 0.75 * (s.order / 100));
  const doused = Math.min(s.burning, s.burning * Math.min(0.9, F.douse * e.douse * will) * (unpaid ? 0.6 : 1));
  // Only what keeps burning throws sparks onto the neighbours.
  const lit = Math.min(standing - pulled, (s.burning - doused) * F.spread * wind * e.spread * noise() * (standing / fire.houses + 0.25));
  const burnedOut = (s.burning - doused) * F.burnout;
  s.burning = Math.max(0, s.burning - doused - burnedOut + lit);
  if (s.burning < 2) s.burning = 0; // the last embers are stamped out
  s.burned += burnedOut + pulled;
  const died = Math.min(s.pop, Math.round(lit * F.deathsPerHouse * e.lethality * noise()));
  s.pop -= died;
  s.dead += died;
  const why: OrderWhy = {
    decrees: e.order - fatigueOf(s),
    deaths: -died * F.orderPerDeath,
    hunger: 0,
    cold: -((burnedOut + pulled) / fire.houses) * 100 * F.orderPerPercent, // houses lost
    unpaid: unpaid ? -CRISIS.unpaidOrder : 0,
    calm: 0,
  };
  const order = s.order + why.decrees + why.deaths + why.cold + why.unpaid;
  // A fire does not end in a revolt: however angry the town is, the night is judged by what still stands.
  s.order = clamp(order, 1, 100);
  s.mods = s.mods.map((m) => ({ ...m, weeks: m.weeks - 1 })).filter((m) => m.weeks > 0);
  const petition = s.petitionOrder;
  s.petitionOrder = 0;
  s.history.push({
    petition,
    week: s.week, pop: s.pop, sick: 0, died, starved: 0, froze: 0, fled: 0, food: 0, fuel: 0, gold: s.gold, order: s.order,
    hunger: 0, cold: 0, milled: 1, unpaid, harvested: 0, burning: s.burning, burned: s.burned, lit, doused, why,
  });
  s.week++;
  const stars = sc.stars ?? CRISIS.stars;
  if (s.week >= sc.weeks || s.burning === 0) {
    s.burned += s.burning; // what still burns at dawn is lost
    s.burning = 0;
    const saved = housesSaved(s);
    s.outcome = { kind: 'won', stars: stars.filter((t) => saved >= t).length };
  } else openPetition(s);
}

function openPetition(s: CrisisState): void {
  const p = scenarioOf(s).petitions.find((x) => x.week === s.week);
  s.pending = p ? p.id : null;
}

/** Survivor share of the starting population. */
export function survivorShare(s: CrisisState): number {
  return s.pop / scenarioOf(s).start.pop;
}
