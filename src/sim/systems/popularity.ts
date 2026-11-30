// Popularity breakdown, taxes and migration, evaluated every popularity period.

import { BALANCE } from '../../config/balance';
import { BUILDINGS } from '../../config/buildings';
import { nextInt } from '../rng';
import type { Simulation } from '../sim';
import type { FactorId, Peasant } from '../state';
import { healthFactor } from './hazards';
import { dismissSoldier, dropCarry, walkTo, sendToCampfire } from './workers';

export function computeFactors(sim: Simulation, taxLevel = effectiveTax(sim)): Record<FactorId, number> {
  const s = sim.state;
  const pop = sim.population();
  const f = BALANCE.food;
  const fedTypes = s.food.eatenTypes.length;
  const taxIdx = taxLevel - BALANCE.tax.min;
  return {
    food: s.food.shortage ? f.shortageEffect : 0,
    rations: f.rationEffect[s.food.effectiveRations],
    variety: s.rations > 0 && !s.food.shortage ? Math.max(0, fedTypes - 1) * f.varietyPerExtraType : 0,
    tax: BALANCE.tax.effect[taxIdx],
    overcrowding: -Math.floor(Math.max(0, pop - sim.housing()) * BALANCE.popularity.overcrowdingPerPerson),
    cold: s.cold ? BALANCE.seasons.coldEffect : 0,
    church: s.dues.church,
    health: healthFactor(sim),
    events: s.events.mods.reduce((n, m) => n + (m.kind === 'pop' && m.until > s.tick ? m.amount : 0), 0),
    safety: Math.min(BALANCE.military.safetyMax, Math.floor(sim.soldiers().length / BALANCE.military.soldiersPerSafety)),
  };
}

/** Bribes the treasury cannot pay count as neutral taxes. */
export function effectiveTax(sim: Simulation): number {
  const s = sim.state;
  if (s.tax >= 0) return s.tax;
  const cost = -BALANCE.tax.goldPerPerson[s.tax - BALANCE.tax.min] * sim.population();
  return s.gold >= cost ? s.tax : 0;
}

export function updatePopularity(sim: Simulation): void {
  const s = sim.state;
  const pop = sim.population();
  const P = BALANCE.popularity;

  // Decide the tax level once, before paying, so the last affordable bribe still counts.
  const tax = effectiveTax(sim);
  s.gold = Math.max(0, s.gold + pop * BALANCE.tax.goldPerPerson[tax - BALANCE.tax.min]);

  // Soldiers' pay; if the treasury cannot pay, one soldier leaves the service.
  const soldiers = sim.soldiers();
  const upkeep = soldiers.length * BALANCE.military.upkeep;
  if (s.gold >= upkeep) s.gold -= upkeep;
  else if (soldiers.length > 0) dismissSoldier(sim, soldiers[soldiers.length - 1]);

  const factors = computeFactors(sim, tax);
  s.popularity.factors = factors;
  s.popularity.trend = Object.values(factors).reduce((a, b) => a + b, 0);
  s.popularity.value = Math.max(0, Math.min(100, s.popularity.value + s.popularity.trend * P.step));

  if (s.popularity.value > P.threshold && pop < sim.housing()) immigrate(sim);
  else if (s.popularity.value < P.threshold && pop > 0) emigrate(sim);
}

export function edgeTile(sim: Simulation): number {
  const { w, h } = sim.state.map;
  for (let attempt = 0; attempt < 40; attempt++) {
    const side = nextInt(sim.state.rng, 0, 3);
    const t = nextInt(sim.state.rng, 0, (side < 2 ? w : h) - 1);
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? 0 : w - 1;
    const y = side === 0 ? 0 : side === 1 ? h - 1 : t;
    const i = y * w + x;
    if (!sim.grid.blocked[i] && sim.campfire() && sim.pf.find(i, sim.state.map.w * (sim.campfire()!.y + 1) + sim.campfire()!.x)) return i;
  }
  return -1;
}

function immigrate(sim: Simulation): void {
  const i = edgeTile(sim);
  if (i < 0) return;
  const w = sim.state.map.w;
  const p = sim.addPeasant(i % w, Math.floor(i / w));
  sendToCampfire(sim, p);
  sim.state.stats.arrived++;
}

function emigrate(sim: Simulation): void {
  const all = Object.values(sim.state.peasants).filter((p) => p.task !== 'leaving');
  const idle = all.filter((p) => p.jobId === null);
  const civil = all.filter((p) => !p.soldier);
  // Idle people leave first, then workers, soldiers last.
  const p: Peasant | undefined = idle.at(-1) ?? civil.at(-1) ?? all.at(-1);
  if (!p) return;
  if (p.jobId !== null) {
    const b = sim.state.buildings[p.jobId];
    if (b && BUILDINGS[b.type].job) {
      b.workerId = null;
      b.progress = 0;
    }
    p.jobId = null;
  }
  dropCarry(sim, p);
  p.soldier = false;
  const exit = edgeTile(sim);
  if (exit < 0 || !walkTo(sim, p, exit, 'leaving', null)) {
    delete sim.state.peasants[p.id];
    sim.state.stats.left++;
  }
}

