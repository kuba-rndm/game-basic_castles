// The campaign in the tactics mode: three field battles in a row. What is left of the army, its experience and
// the gold go from one battle to the next. Pure functions, the screens are in src/view/tactics/campaign.ts.
import { TACTICS as K } from '../../config/balance';
import { CAMPAIGN } from '../../config/battles';
import { tacticsById } from '../../config/tacticsMaps';
import type { Boon, Carry, TacKind, TacScenario, TacState, TwistName } from './types';

export const vetLevel = (xp: number): number => K.campaign.vetXp.filter((t) => xp >= t).length;

/** The battle of this step; its enemy is as strong as the campaign needs, not as in the single battle. */
export function campaignScenario(step: number, twist?: TwistName, boon?: Boon): TacScenario {
  const sc = tacticsById(CAMPAIGN[step])!;
  const k = (twist ? K.twist[twist] : K.campaign).foe[step] * (boon === 'raid' ? K.boons.raid : 1);
  const late = boon === 'delay' ? K.boons.delay : 0;
  const fix = <Q extends TacScenario['squads'][number]>(q: Q): Q => (q.side === sc.player ? q : { ...q, men: Math.max(3, Math.round((q.men ?? K.units[q.kind].men) * k)) });
  return { ...sc, twist, squads: sc.squads.map(fix), events: sc.events.map((e) => (e.kind === 'spawn' ? { ...e, tick: e.tick + late, squads: e.squads.map(fix) } : e)) };
}

/** Squads that do not go on: everybody fell or ran away. */
export const fallen = (s: TacState) => s.squads.filter((q) => q.side === s.player && !s.men.some((m) => m.q === q.id && m.hp > 0));

/** The choice between two battles. `delay` and `raid` change the next battle instead of the army. */
export function applyBoon(c: Carry, boon: Boon): Carry {
  const army = c.army.map((q) => ({ ...q, men: boon === 'heal' ? K.units[q.kind].men : q.men, xp: q.xp + (boon === 'drill' ? K.boons.drill : 0) }));
  const r = K.boons.recruit;
  if (boon === 'recruit') army.push({ kind: r.kind as TacKind, men: K.units[r.kind].men, xp: r.xp });
  return { gold: c.gold, army };
}

export type Medal = 'gold' | 'silver' | 'bronze';
/** How good a win was, from the share of own men lost. */
export const medalOf = (lost: number, all: number): Medal => (lost <= all * K.medal.gold ? 'gold' : lost <= all * K.medal.silver ? 'silver' : 'bronze');

/** What a won battle brings into the next one: part of the missing men comes back, and the win is paid. */
export function nextCarry(s: TacState): Carry {
  const army = s.squads.filter((q) => q.side === s.player).map((q) => {
    const left = s.men.filter((m) => m.q === q.id && m.hp > 0).length;
    const full = K.units[q.kind].men;
    return { kind: q.kind, left, men: Math.min(full, left + Math.round((full - left) * K.campaign.heal)), xp: q.xp + q.kills };
  }).filter((c) => c.left > 0).map(({ kind, men, xp }) => ({ kind, men, xp }));
  const worth = army.reduce((a, c) => a + (K.units[c.kind].cost * c.men) / K.units[c.kind].men, 0);
  const pay = Math.max(K.campaign.reward, Math.ceil((K.campaign.least - worth - s.gold) / 10) * 10);
  return { gold: s.gold + pay, army };
}
