// Mission progress: checked a few times per second, rewards paid into storage on completion.

import { BUILDINGS } from '../../config/buildings';
import { MISSIONS, type MissionDef, type Objective } from '../../config/missions';
import { FOOD_IDS } from '../../config/resources';
import { refund, totals } from '../logistics';
import type { Simulation } from '../sim';
import { eventById, eventEligible } from './events';
import { calendar } from './seasons';

export const MISSION_CHECK_TICKS = 5;

export function currentMission(sim: Simulation): MissionDef | null {
  return MISSIONS[sim.state.missions.index] ?? null;
}

export function objectiveProgress(sim: Simulation, o: Objective): { have: number; need: number } {
  const s = sim.state;
  switch (o.kind) {
    case 'build':
      return { have: Object.values(s.buildings).filter((b) => b.type === o.building).length, need: o.count };
    case 'produce':
      return { have: Math.max(0, (s.stats.produced[o.res] ?? 0) - (s.missions.baseline[o.res] ?? 0)), need: o.qty };
    case 'population':
      return { have: sim.population(), need: o.count };
    case 'popularity':
      return { have: Math.floor(s.popularity.value), need: o.value };
    case 'gold':
      return { have: Math.floor(s.gold), need: o.qty };
    case 'soldiers':
      return { have: sim.soldiers().length, need: o.count };
    case 'stock':
      return { have: totals(s)[o.res] ?? 0, need: o.qty };
    case 'foodStock': {
      const t = totals(s);
      return { have: FOOD_IDS.reduce((n, r) => n + (t[r] ?? 0), 0), need: o.qty };
    }
    case 'reachSeason': {
      const c = calendar(s.tick);
      const now = (c.year - 1) * 4 + c.season;
      const goal = (o.year - 1) * 4 + o.season;
      return { have: Math.min(now, goal), need: goal };
    }
    case 'fallowFields':
      return { have: Object.values(s.buildings).filter((b) => b.type === 'wheat_farm' && b.fallow).length, need: o.count };
    case 'tithePaid':
      return { have: (s.dues.lastTitheTick ?? -1) >= (s.missions.startTick ?? 0) ? 1 : 0, need: 1 };
    case 'eventDone': {
      const since = s.missions.startTick ?? 0;
      return { have: s.events.history.some((h) => h.id === o.id && h.tick >= since) ? 1 : 0, need: 1 };
    }
    case 'foodTypes': {
      const granaries = Object.values(s.buildings).filter((b) => BUILDINGS[b.type].storage === 'granary');
      const kinds = FOOD_IDS.filter((r) => granaries.some((g) => (g.store[r] ?? 0) > 0)).length;
      return { have: kinds, need: o.count };
    }
  }
}

export function updateMissions(sim: Simulation): void {
  const s = sim.state;
  // Rewards that did not fit in storage are paid as soon as there is room.
  if (s.missions.pending && Object.keys(s.missions.pending).length > 0) s.missions.pending = refund(s, s.missions.pending);
  const m = currentMission(sim);
  if (!m) return;
  s.missions.startTick ??= s.tick;
  // A mission may bring its event about (e.g. the rainy summer) once the season allows it.
  if (m.forceEvent && !s.events.active) {
    const since = s.missions.startTick;
    const happened = s.events.history.some((h) => h.id === m.forceEvent && h.tick >= since);
    const e = eventById(m.forceEvent);
    if (!happened && e && eventEligible(sim, e, true)) s.events.active = e.id;
  }
  const done = m.objectives.every((o) => {
    const p = objectiveProgress(sim, o);
    return p.have >= p.need;
  });
  if (!done) return;
  const lost = refund(s, m.reward);
  for (const [r, v] of Object.entries(lost)) s.missions.pending[r as keyof typeof lost] = (s.missions.pending[r as keyof typeof lost] ?? 0) + (v ?? 0);
  s.missions.completed.push(m.id);
  s.missions.index++;
  s.missions.baseline = { ...s.stats.produced };
  s.missions.startTick = s.tick;
}
