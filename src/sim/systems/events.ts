// Events with choices: a seeded roll picks an eligible event, the game waits for the player's choice,
// effects apply as resources and temporary modifiers.

import { BALANCE } from '../../config/balance';
import { EVENTS, type EventChoice, type EventDef } from '../../config/events';
import type { ResourceBag } from '../../config/resources';
import { canAfford, pay, refund } from '../logistics';
import { nextFloat } from '../rng';
import type { Simulation } from '../sim';
import { calendar, pruneModifiers, seasonEnd } from './seasons';
import { sendToRobota } from './workers';

export function eventById(id: string): EventDef | undefined {
  return EVENTS.find((e) => e.id === id);
}

/** Can this event happen now? `forced` skips the no-repeat and once rules (a mission asked for it). */
export function eventEligible(sim: Simulation, e: EventDef, forced = false): boolean {
  const s = sim.state;
  if (e.seasons && !e.seasons.includes(calendar(s.tick).season)) return false;
  if (e.requires && !Object.values(s.buildings).some((b) => b.type === e.requires)) return false;
  if (forced) return true;
  if (e.once && s.events.history.some((h) => h.id === e.id)) return false;
  // No repeat of the last event and a cooldown per event, so the chronicle does not stutter.
  if (s.events.history.at(-1)?.id === e.id) return false;
  const last = s.events.history.findLast((h) => h.id === e.id);
  if (last && s.tick - last.tick < BALANCE.events.cooldownTicks) return false;
  return true;
}

/** Costs of a choice (negative resource effects) as a positive bag. */
export function choiceCost(c: EventChoice): ResourceBag {
  const cost: ResourceBag = {};
  for (const ef of c.effects) {
    if (ef.kind !== 'res') continue;
    for (const [r, v] of Object.entries(ef.bag)) if ((v ?? 0) < 0) cost[r as keyof ResourceBag] = -(v ?? 0);
  }
  return cost;
}

export function canChoose(sim: Simulation, c: EventChoice): boolean {
  return canAfford(sim.state, choiceCost(c));
}

export function updateEvents(sim: Simulation): void {
  const s = sim.state;
  pruneModifiers(sim);
  if (s.events.active) return;
  // Scheduled dues (robota, royal tax) come once a year, a little after their season starts.
  const cal = calendar(s.tick);
  const len = BALANCE.seasons.lengthTicks;
  for (const e of EVENTS) {
    if (!e.scheduled || e.scheduled.season !== cal.season || cal.year < e.scheduled.fromYear) continue;
    if (s.tick % len < len * 0.15) continue;
    if (s.events.history.some((h) => h.id === e.id && calendar(h.tick).year === cal.year)) continue;
    s.events.active = e.id;
    return;
  }
  if (s.tick < s.events.next) return;
  s.events.next = s.tick + BALANCE.events.checkTicks;
  if (nextFloat(s.rng) > BALANCE.events.chance) return;
  const pool = EVENTS.filter((e) => !e.scheduled && eventEligible(sim, e));
  const total = pool.reduce((n, e) => n + e.weight, 0);
  if (total <= 0) return;
  let r = nextFloat(s.rng) * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) {
      s.events.active = e.id;
      return;
    }
  }
}

/** Applies the chosen option of the open event. Returns false if there is none or it cannot be paid. */
export function chooseEvent(sim: Simulation, choiceId: string): boolean {
  const s = sim.state;
  const e = s.events.active ? eventById(s.events.active) : undefined;
  const c = e?.choices.find((x) => x.id === choiceId);
  if (!e || !c || !canChoose(sim, c)) return false;
  pay(s, choiceCost(c));
  const end = seasonEnd(s.tick);
  for (const ef of c.effects) {
    if (ef.kind === 'res') {
      const gain: ResourceBag = {};
      for (const [r, v] of Object.entries(ef.bag)) if ((v ?? 0) > 0) gain[r as keyof ResourceBag] = v;
      refund(s, gain);
    } else if (ef.kind === 'pop') {
      s.events.mods.push({ kind: 'pop', amount: ef.amount, until: s.tick + ef.periods * BALANCE.popularity.periodTicks });
    } else if (ef.kind === 'yield') {
      s.events.mods.push({ kind: 'yield', res: ef.res, mult: ef.mult, until: end });
    } else if (ef.kind === 'wood') {
      s.events.mods.push({ kind: 'wood', mult: ef.mult, until: end });
    } else {
      sendToRobota(sim);
    }
  }
  s.events.history.push({ id: e.id, choice: c.id, tick: s.tick });
  s.events.active = null;
  return true;
}
