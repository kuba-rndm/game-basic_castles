// Mission progress: checked a few times per second, rewards paid into storage on completion.

import { BUILDINGS } from '../../config/buildings';
import { MISSIONS, type MissionDef, type Objective } from '../../config/missions';
import { FOOD_IDS } from '../../config/resources';
import { refund, totals } from '../logistics';
import type { Simulation } from '../sim';
import { eventById, eventEligible } from './events';
import { calendar } from './seasons';
import { ignite } from './hazards';
import { buildingCenter } from '../grid';
import type { Building } from '../state';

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
    case 'firesOut':
      return { have: Math.max(0, (s.stats.firesOut ?? 0) - (s.missions.counters?.firesOut ?? 0)), need: o.count };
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
  if (s.missions.startTick === undefined) {
    s.missions.startTick = s.tick;
    s.missions.counters = { firesOut: s.stats.firesOut ?? 0, thefts: s.stats.thefts ?? 0 };
    s.missions.fireForced = false;
  }
  // A fire drill: once, a while after the mission starts, a wooden building catches fire.
  const start = s.missions.startTick ?? s.tick;
  if (m.forceFire && !s.missions.fireForced && s.tick - start > 300) {
    // The drill picks the wooden building closest to a well, so a prepared player can actually put it out.
    const wells = Object.values(s.buildings).filter((b) => b.type === 'well').map(buildingCenter);
    const near = (b: Building) => Math.min(Infinity, ...wells.map((w) => Math.hypot(buildingCenter(b).x - w.x, buildingCenter(b).y - w.y)));
    const target = Object.values(s.buildings)
      .filter((b) => BUILDINGS[b.type].wooden && b.fire === undefined)
      .sort((a, b) => near(a) - near(b) || a.id - b.id)[0];
    if (target) {
      ignite(sim, target);
      s.missions.fireForced = true;
    }
  }
  // A mission may bring its event about (e.g. the rainy summer) once the season allows it.
  if (m.forceEvent && !s.events.active) {
    const since = start;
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
  s.missions.startTick = undefined; // the next mission initialises its start, counters and drills
}
