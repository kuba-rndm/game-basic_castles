// Eating: every food period people eat from granaries according to the ration level.

import { BALANCE } from '../../config/balance';
import { BUILDINGS } from '../../config/buildings';
import { FOOD_IDS, type ResourceId } from '../../config/resources';
import type { Simulation } from '../sim';

export function updateFood(sim: Simulation): void {
  const s = sim.state;
  const pop = sim.population();
  const granaries = Object.values(s.buildings).filter((b) => BUILDINGS[b.type].storage === 'granary');
  const stockOf = (r: ResourceId) => granaries.reduce((n, g) => n + (g.store[r] ?? 0), 0);

  const want = pop * BALANCE.food.perPerson[s.rations];
  s.food.debt += want;
  const units = Math.floor(s.food.debt + 1e-9);
  const available = FOOD_IDS.filter((r) => stockOf(r) > 0);

  // Round-robin over food types, starting at a rotating offset so every type gets eaten over time.
  let eaten = 0;
  let k = Math.floor(s.tick / BALANCE.food.periodTicks);
  const types = new Set<ResourceId>();
  while (eaten < units) {
    const left = available.filter((r) => stockOf(r) > 0);
    if (left.length === 0) break;
    const r = left[k++ % left.length];
    const g = granaries.find((gr) => (gr.store[r] ?? 0) > 0)!;
    g.store[r] = (g.store[r] ?? 0) - 1;
    types.add(r);
    eaten++;
  }

  s.food.debt -= eaten;
  const shortage = eaten < units;
  if (shortage) s.food.debt = 0;
  s.food.shortage = shortage && s.rations > 0;
  // Variety counts every food type on the table this period (in stock before eating).
  s.food.eatenTypes = s.rations > 0 ? [...new Set([...available, ...types])] : [];

  if (!s.food.shortage) {
    s.food.effectiveRations = s.rations;
  } else {
    // Highest ration level the eaten amount would have covered.
    const perHead = pop > 0 ? eaten / pop : 0;
    let lvl = 0;
    for (let i = 1; i <= 3; i++) if (BALANCE.food.perPerson[i] <= perHead + 1e-9) lvl = i;
    s.food.effectiveRations = Math.min(lvl, s.rations);
  }
}
