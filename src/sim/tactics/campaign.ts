// The campaign in the tactics mode: three field battles in a row. What is left of the army, its experience and
// the gold go from one battle to the next. Pure functions, the screens are in src/view/tactics/campaign.ts.
import { TACTICS as K } from '../../config/balance';
import { CAMPAIGN } from '../../config/battles';
import { tacticsById } from '../../config/tacticsMaps';
import type { Carry, TacScenario, TacState, TwistName } from './types';

export const vetLevel = (xp: number): number => K.campaign.vetXp.filter((t) => xp >= t).length;

/** The battle of this step; its enemy is as strong as the campaign needs, not as in the single battle. */
export function campaignScenario(step: number, twist?: TwistName): TacScenario {
  const sc = tacticsById(CAMPAIGN[step])!;
  const k = (twist ? K.twist[twist] : K.campaign).foe[step];
  const fix = <Q extends TacScenario['squads'][number]>(q: Q): Q => (q.side === sc.player ? q : { ...q, men: Math.max(3, Math.round((q.men ?? K.units[q.kind].men) * k)) });
  return { ...sc, twist, squads: sc.squads.map(fix), events: sc.events.map((e) => (e.kind === 'spawn' ? { ...e, squads: e.squads.map(fix) } : e)) };
}

/** Squads that do not go on: everybody fell or ran away. */
export const fallen = (s: TacState) => s.squads.filter((q) => q.side === s.player && !s.men.some((m) => m.q === q.id && m.hp > 0));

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
