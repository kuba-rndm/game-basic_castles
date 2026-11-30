// Events with choices, as data. Texts (title, who, body, choice labels, chronicle lines) live in strings.cs.ts
// under the same ids. Seasons: 0 spring, 1 summer, 2 autumn, 3 winter.

import type { BuildingId } from './buildings';
import type { ResourceBag, ResourceId } from './resources';

export type Effect =
  /** Add (or with negative numbers pay) resources; a choice that cannot be paid is disabled. */
  | { kind: 'res'; bag: ResourceBag }
  /** Popularity bonus or malus for a number of popularity periods (10 s each). */
  | { kind: 'pop'; amount: number; periods: number }
  /** Output multiplier for buildings producing `res`, until the end of the season. */
  | { kind: 'yield'; res: ResourceId; mult: number }
  /** Winter firewood use multiplier until the end of the season. */
  | { kind: 'wood'; mult: number }
  /** Send people to work for the lord (they leave their own work for a while). Counts from BALANCE.dues. */
  | { kind: 'robota' };

export interface EventChoice {
  id: string;
  effects: Effect[];
}

export interface EventDef {
  id: string;
  /** Seasons in which it can happen; missing = any. */
  seasons?: number[];
  /** Needs at least one building of this type. */
  requires?: BuildingId;
  /** Happens at most once per game. */
  once?: boolean;
  /** Fires once every year in this season (not random), from the given year. */
  scheduled?: { season: number; fromYear: number };
  weight: number;
  choices: EventChoice[];
}

export const EVENTS: EventDef[] = [
  {
    id: 'robota',
    scheduled: { season: 0, fromYear: 2 },
    weight: 0,
    choices: [
      { id: 'send', effects: [{ kind: 'robota' }] },
      { id: 'buyout', effects: [{ kind: 'res', bag: { gold: -40 } }] },
      { id: 'refuse', effects: [{ kind: 'pop', amount: -3, periods: 8 }, { kind: 'res', bag: { gold: -10 } }] },
    ],
  },
  {
    id: 'royal_tax',
    scheduled: { season: 1, fromYear: 1 },
    weight: 0,
    choices: [
      { id: 'pay', effects: [{ kind: 'res', bag: { gold: -60 } }] },
      { id: 'grain', effects: [{ kind: 'res', bag: { wheat: -20, gold: -20 } }] },
      { id: 'delay', effects: [{ kind: 'pop', amount: -4, periods: 8 }] },
    ],
  },
  {
    id: 'goat_well',
    weight: 3,
    choices: [
      { id: 'rescue', effects: [{ kind: 'res', bag: { gold: -5 } }, { kind: 'pop', amount: 1, periods: 4 }] },
      { id: 'leave', effects: [{ kind: 'pop', amount: -2, periods: 4 }] },
    ],
  },
  {
    id: 'rainy_summer',
    seasons: [1],
    requires: 'wheat_farm',
    weight: 3,
    choices: [
      { id: 'endure', effects: [{ kind: 'yield', res: 'wheat', mult: 0.5 }] },
      { id: 'ditches', effects: [{ kind: 'res', bag: { gold: -40 } }, { kind: 'yield', res: 'wheat', mult: 0.8 }] },
    ],
  },
  {
    id: 'relic_seller',
    weight: 2,
    once: true,
    choices: [
      { id: 'buy', effects: [{ kind: 'res', bag: { gold: -30 } }, { kind: 'pop', amount: 3, periods: 3 }] },
      { id: 'chase', effects: [] },
      { id: 'pillory', effects: [{ kind: 'pop', amount: 1, periods: 3 }] },
    ],
  },
  {
    id: 'lord_carp',
    weight: 2,
    choices: [
      { id: 'pay', effects: [{ kind: 'res', bag: { gold: -30 } }] },
      { id: 'excuse', effects: [{ kind: 'pop', amount: -1, periods: 6 }] },
    ],
  },
  {
    id: 'hard_winter',
    seasons: [3],
    weight: 4,
    choices: [
      { id: 'chop', effects: [{ kind: 'wood', mult: 2 }] },
      { id: 'blankets', effects: [{ kind: 'res', bag: { gold: -25 } }, { kind: 'wood', mult: 1.3 }] },
    ],
  },
  {
    id: 'apple_glut',
    seasons: [2],
    requires: 'orchard',
    weight: 3,
    choices: [
      { id: 'store', effects: [{ kind: 'res', bag: { apple: 20 } }] },
      { id: 'share', effects: [{ kind: 'pop', amount: 3, periods: 4 }] },
    ],
  },
  {
    id: 'miller_cheats',
    requires: 'mill',
    weight: 2,
    choices: [
      { id: 'punish', effects: [{ kind: 'pop', amount: 2, periods: 5 }, { kind: 'yield', res: 'flour', mult: 0.7 }] },
      { id: 'bribe', effects: [{ kind: 'res', bag: { gold: 15 } }, { kind: 'pop', amount: -2, periods: 5 }] },
    ],
  },
  {
    id: 'baker_small',
    requires: 'bakery',
    weight: 2,
    choices: [
      { id: 'dunk', effects: [{ kind: 'pop', amount: 3, periods: 5 }, { kind: 'yield', res: 'bread', mult: 0.8 }] },
      { id: 'weigh', effects: [{ kind: 'res', bag: { gold: -15 } }, { kind: 'pop', amount: 1, periods: 5 }] },
      { id: 'ignore', effects: [{ kind: 'res', bag: { gold: 10 } }, { kind: 'pop', amount: -2, periods: 5 }] },
    ],
  },
  {
    id: 'locusts',
    seasons: [1],
    requires: 'wheat_farm',
    once: true,
    weight: 1,
    choices: [
      { id: 'drive', effects: [{ kind: 'yield', res: 'wheat', mult: 0.6 }, { kind: 'pop', amount: 2, periods: 5 }] },
      { id: 'smoke', effects: [{ kind: 'res', bag: { wood: -30 } }, { kind: 'yield', res: 'wheat', mult: 0.75 }] },
      { id: 'pray', effects: [{ kind: 'res', bag: { gold: -20 } }, { kind: 'yield', res: 'wheat', mult: 0.4 }] },
    ],
  },
  {
    id: 'wolves',
    seasons: [3],
    requires: 'woodcutter',
    weight: 3,
    choices: [
      { id: 'hunt', effects: [{ kind: 'res', bag: { meat: 6 } }, { kind: 'yield', res: 'wood', mult: 0.7 }] },
      { id: 'wait', effects: [{ kind: 'yield', res: 'wood', mult: 0.3 }] },
    ],
  },
];
