import { describe, expect, it } from 'vitest';
import { TACTICS as K } from '../../src/config/balance';
import { CAMPAIGN } from '../../src/config/battles';
import { tacticsById } from '../../src/config/tacticsMaps';
import { adviseArmy } from '../../src/sim/tactics/advice';
import { applyBoon, campaignScenario, fallen, medalOf, nextCarry, vetLevel } from '../../src/sim/tactics/campaign';
import { tileAt } from '../../src/sim/tactics/map';
import { createTactics, deployTiles, dispatchTactics, tickTactics } from '../../src/sim/tactics/sim';
import type { Carry } from '../../src/sim/tactics/types';

const C = K.campaign;
const army: Carry = { gold: 430, army: [{ kind: 'infantry', men: 9, xp: C.vetXp[1] }, { kind: 'archers', men: 12, xp: 0 }] };

describe('campaign', () => {
  it('scales only the enemy and leaves the single battle alone', () => {
    const before = JSON.stringify(tacticsById('duke'));
    const sc = campaignScenario(2);
    const count = (s: typeof sc, own: boolean) => s.squads.filter((q) => (q.side === s.player) === own).reduce((a, q) => a + (q.men ?? K.units[q.kind].men), 0);
    expect(count(sc, false) / count(tacticsById('duke')!, false)).toBeCloseTo(C.foe[2], 1);
    expect(count(sc, true)).toBe(count(tacticsById('duke')!, true));
    expect(JSON.stringify(tacticsById('duke'))).toBe(before);
  });
  it('the carried army stands in the camp with its men, stars and gold, and cannot be sold', () => {
    for (let step = 1; step < CAMPAIGN.length; step++) {
      const s = createTactics(campaignScenario(step), 1, army);
      const zone = deployTiles(s);
      const mine = s.squads.filter((q) => q.side === s.player).slice(-2);
      expect(mine.map((q) => [q.kind, s.men.filter((m) => m.q === q.id).length, q.vet])).toEqual([['infantry', 9, 2], ['archers', 12, 0]]);
      for (const q of mine) expect(zone[tileAt(s, q.x, q.y)]).toBeTruthy();
      expect(s.gold).toBe(430);
      const n = s.squads.length;
      dispatchTactics(s, { c: 'sell', id: mine[0].id });
      expect(s.squads).toHaveLength(n);
      expect(s.gold).toBe(430);
    }
  });
  it('veterans have more courage, and the same army gives the same battle', () => {
    const a = createTactics(campaignScenario(1), 3, army);
    const b = createTactics(campaignScenario(1), 3, army);
    const [vet] = a.squads.filter((q) => q.vet === 2);
    const fresh = createTactics(campaignScenario(1), 3, { gold: 0, army: [{ kind: 'infantry', men: 9, xp: 0 }] }).squads.at(-1)!;
    expect(vet.moraleMax).toBeCloseTo(fresh.moraleMax * (1 + 2 * C.vetBonus));
    for (const s of [a, b]) { dispatchTactics(s, { c: 'start' }); for (let i = 0; i < 150; i++) tickTactics(s, ['atk', 'def']); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('part of the missing men return, the fallen do not, and the win is paid', () => {
    const s = createTactics(campaignScenario(1), 1, { ...army, army: [...army.army, { kind: 'spearmen', men: 20, xp: 0 }] });
    const [sword, bow, spear] = s.squads.slice(-3);
    for (const m of s.men) if (m.q === bow.id) m.hp = 0;
    sword.kills = C.vetXp[2];
    const next = nextCarry(s);
    const got = next.army.find((q) => q.kind === 'infantry' && q.xp > C.vetXp[2])!;
    const full = K.units.infantry.men;
    expect(got.men).toBe(9 + Math.round((full - 9) * C.heal));
    expect(vetLevel(got.xp)).toBe(3);
    expect(fallen(s).map((q) => q.id)).toEqual([bow.id]);
    expect(spear).toBeTruthy();
    expect(next.gold).toBeGreaterThanOrEqual(430 + C.reward);
  });
  it('a battered army gets enough gold to fight the next battle', () => {
    const s = createTactics(campaignScenario(1), 1, { gold: 0, army: [] });
    for (const m of s.men) m.hp = 0;
    expect(nextCarry(s)).toEqual({ gold: C.least, army: [] });
  });
  it('the advised army spends the gold, stands where it may, and can be asked for again', () => {
    for (let step = 0; step < CAMPAIGN.length; step++) {
      const s = createTactics(campaignScenario(step), 1, step ? army : undefined);
      dispatchTactics(s, { c: 'buy', kind: 'militia' });
      const before = s.squads.filter((q) => q.side === s.player && !q.bought).length;
      expect(adviseArmy(s)).toBe(true);
      const kinds = () => s.squads.filter((q) => q.side === s.player).map((q) => q.kind).sort().join();
      const first = kinds();
      expect(s.gold).toBeLessThan(45);
      expect(s.squads.filter((q) => q.side === s.player && !q.bought)).toHaveLength(before);
      const zone = deployTiles(s);
      for (const q of s.squads) if (q.side === s.player && q.bought) expect(zone[tileAt(s, q.order.x, q.order.y)]).toBeTruthy();
      adviseArmy(s);
      expect(kinds()).toBe(first);
    }
    expect(adviseArmy(createTactics(tacticsById('brno')!, 1))).toBe(false);
  });
  it('the choice between battles changes the army or the next enemy', () => {
    expect(applyBoon(army, 'heal').army.map((q) => q.men)).toEqual([K.units.infantry.men, K.units.archers.men]);
    expect(applyBoon(army, 'drill').army[0].xp).toBe(C.vetXp[1] + K.boons.drill);
    expect(applyBoon(army, 'recruit').army).toHaveLength(3);
    expect(applyBoon(army, 'raid')).toEqual(army);
    const foe = (sc: ReturnType<typeof campaignScenario>) => sc.squads.filter((q) => q.side !== sc.player).reduce((a, q) => a + (q.men ?? K.units[q.kind].men), 0);
    expect(foe(campaignScenario(2, undefined, 'raid'))).toBeLessThan(foe(campaignScenario(2)));
    const spawns = (b?: 'delay') => campaignScenario(1, undefined, b).events.filter((e) => e.kind === 'spawn').map((e) => e.tick);
    expect(spawns('delay')).toEqual(spawns().map((t) => t + K.boons.delay));
  });
  it('medals follow the share of men lost', () => {
    expect([medalOf(35, 100), medalOf(60, 100), medalOf(61, 100)]).toEqual(['gold', 'silver', 'bronze']);
  });
});
