import { describe, expect, it } from 'vitest';
import { BT } from '../../src/config/battles.cs';
import { TT } from '../../src/config/tactics.cs';
import { TACTICS_MAPS, tacticsById } from '../../src/config/tacticsMaps';
import { gateGone, isGate, isUp, tileAt } from '../../src/sim/tactics/map';
import { atFlag, createTactics, deployTiles, dispatchTactics, tickTactics } from '../../src/sim/tactics/sim';
import type { TacState } from '../../src/sim/tactics/types';

const run = (s: TacState, ticks: number, bots?: ('atk' | 'def')[]) => { for (let i = 0; i < ticks && s.phase === 'play'; i++) tickTactics(s, bots); };
const start = (id: string, seed = 1) => { const s = createTactics(tacticsById(id)!, seed); return s; };
const inside = (s: TacState) => s.men.filter((m) => s.squads.find((q) => q.id === m.q)!.side === 'atk' && (m.l === 1 || s.depth[tileAt(s, m.x, m.y)] > 0));

describe('tactics maps', () => {
  it('has all twelve original maps with texts', () => {
    expect(TACTICS_MAPS).toHaveLength(12);
    for (const m of TACTICS_MAPS) {
      expect(BT.battles[m.id].name).toBeTruthy();
      for (const k of [...m.supply.kinds, ...m.squads.map((q) => q.kind)]) expect(TT.kind[k].name).toBeTruthy();
      for (const e of m.events) if ('text' in e && e.text) expect(BT.battles[m.id].events).toBeTruthy();
    }
  });
  it.each(TACTICS_MAPS.map((m) => m.id))('%s: own squads start where they may be deployed and nobody stands in a wall', (id) => {
    const s = start(id);
    const zone = deployTiles(s);
    expect(zone.filter(Boolean).length).toBeGreaterThan(20);
    for (const q of s.squads) expect(isUp(s, tileAt(s, q.x, q.y))).toBe(q.l === 1);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('tactics rules', () => {
  it('the same seed gives the same battle', () => {
    const a = start('vitkov', 7);
    const b = start('vitkov', 7);
    for (const s of [a, b]) { dispatchTactics(s, { c: 'start' }); run(s, 300, ['atk', 'def']); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('walls keep foot out until something opens a way', () => {
    const s = start('torquilstone');
    s.squads.filter((q) => q.side === 'def').forEach((q) => { q.range = 0; });
    const foot = s.squads.find((q) => q.side === 'atk' && q.kind === 'infantry')!;
    dispatchTactics(s, { c: 'start' });
    const fx = (s.flag % s.w) * 24 + 12;
    const fy = Math.floor(s.flag / s.w) * 24 + 12;
    expect(dispatchTactics(s, { c: 'order', ids: [foot.id], x: fx, y: fy, l: 0 })).toBe('wait');
    run(s, 200, []);
    expect(inside(s)).toHaveLength(0);
    // The gate falls: the waiting squad sets out by itself.
    const gate = s.tiles.findIndex((_, t) => isGate(s, t));
    s.hp[gate] = 1;
    const ram = s.squads.find((q) => q.kind === 'ram')!;
    dispatchTactics(s, { c: 'order', ids: [ram.id], x: (gate % s.w) * 24 + 12, y: Math.floor(gate / s.w) * 24 + 12, l: 0 });
    run(s, 700, []);
    expect(gateGone(s, gate)).toBe(true);
    expect(foot.waits).toBe(false);
  });
  it('a siege tower puts its men on the wall', () => {
    const s = start('torquilstone');
    s.squads = s.squads.filter((q) => q.side === 'atk' || q.kind !== 'crossbows');
    s.men = s.men.filter((m) => s.squads.some((q) => q.id === m.q));
    expect(dispatchTactics(s, { c: 'buy', kind: 'tower' })).toBe('ok');
    const tower = s.squads[s.squads.length - 1];
    dispatchTactics(s, { c: 'start' });
    dispatchTactics(s, { c: 'order', ids: [tower.id], x: 26.5 * 24, y: 11.5 * 24, l: 1 });
    run(s, 1500, []);
    expect(s.links.some((k) => k.kind === 'tower')).toBe(true);
    expect(s.men.filter((m) => m.q === tower.id && m.l === 1).length).toBeGreaterThan(5);
    // And from there down the stairs into the yard.
    dispatchTactics(s, { c: 'order', ids: [tower.id], x: 23.5 * 24, y: 12.5 * 24, l: 0 });
    expect(tower.waits).toBe(false);
  });
  it('guns stay behind when the whole army is sent to the flag', () => {
    const s = start('orleans');
    const gun = s.squads.find((q) => q.side === 'atk' && (q.kind === 'cannon' || q.kind === 'catapult'))!;
    dispatchTactics(s, { c: 'order', ids: s.squads.filter((q) => q.side === 'atk').map((q) => q.id), x: (s.flag % s.w) * 24 + 12, y: Math.floor(s.flag / s.w) * 24 + 12, l: 0 });
    expect(gun.queue).toHaveLength(0);
  });
  it('who does nothing loses the hill, and giving up ends the battle', () => {
    const s = start('vitkov');
    dispatchTactics(s, { c: 'start' });
    run(s, 3000);
    expect(s.outcome).toMatchObject({ win: false });
    expect(atFlag(s).atk).toBeGreaterThan(0);
    const t = start('duke');
    dispatchTactics(t, { c: 'buy', kind: 'spearmen' });
    dispatchTactics(t, { c: 'start' });
    dispatchTactics(t, { c: 'yield' });
    expect(t.outcome).toEqual({ win: false, why: 'yield' });
  });
});
