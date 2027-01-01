import { describe, expect, it } from 'vitest';
import { TACTICS as K } from '../../src/config/balance';
import { STORIES, STORY } from '../../src/config/tazeni.cs';
import { campaignScenario } from '../../src/sim/tactics/campaign';
import { createTactics, dispatchTactics, tickTactics } from '../../src/sim/tactics/sim';
import { canStand } from '../../src/sim/tactics/map';
import type { TwistName } from '../../src/sim/tactics/types';

const T = K.tile;
/** A battle under way with a few of our squads; the enemy stands still unless a test moves it. */
function start(twist: TwistName, step = 0) {
  const s = createTactics(campaignScenario(step, twist), 3);
  for (const kind of ['infantry', 'infantry', 'archers'] as const) dispatchTactics(s, { c: 'buy', kind });
  dispatchTactics(s, { c: 'start' });
  return s;
}
const mid = (s: { w: number }, t: number) => ({ x: ((t % s.w) + 0.5) * T, y: (Math.floor(t / s.w) + 0.5) * T });
const run = (s: ReturnType<typeof start>, n: number) => { for (let i = 0; i < n && s.phase === 'play'; i++) tickTactics(s, []); };

describe('ink', () => {
  it('grows a thicket only the enemy is held by, and it dries up', () => {
    const s = start('ink');
    const t = s.tiles.findIndex((c, i) => c === '.' && !s.men.some((m) => Math.hypot(m.x - mid(s, i).x, m.y - mid(s, i).y) < 2 * T));
    expect(dispatchTactics(s, { c: 'ink', ...mid(s, t) })).toBe('ok');
    expect(s.works.filter((w) => w.tile === t && w.side === 'def')).toHaveLength(1);
    expect(dispatchTactics(s, { c: 'ink', ...mid(s, t) })).toBe('no');
    run(s, K.twist.ink.lasts + 2);
    expect(s.works.some((w) => w.tile === t)).toBe(false);
  });
  it('makes a bridge that waits for the last man', () => {
    const s = start('ink');
    const t = s.tiles.indexOf('~');
    expect(canStand(s, t, 'def')).toBe(false);
    dispatchTactics(s, { c: 'ink', ...mid(s, t) });
    expect(canStand(s, t, 'def')).toBe(true);
    const m = s.men.find((v) => s.squads.find((q) => q.id === v.q)!.side === 'def')!;
    for (let i = 0; i < K.twist.ink.lasts + 5; i++) { Object.assign(m, mid(s, t)); tickTactics(s, []); }
    expect(s.tiles[t]).toBe('=');
    s.men = s.men.filter((v) => v !== m);
    run(s, 2);
    expect(s.tiles[t]).toBe('~');
  });
  it('runs out and fills again', () => {
    const s = start('ink');
    let n = 0;
    for (let t = 0; t < s.tiles.length; t++) if (dispatchTactics(s, { c: 'ink', ...mid(s, t) }) === 'ok') n++;
    expect(n).toBe(K.twist.ink.pot);
    run(s, K.twist.ink.refill * 2);
    expect(s.tw!.k === 'ink' && s.tw!.left).toBe(2);
  });
});

describe('light', () => {
  it('moves step by step, cheers own men and frightens the enemy', () => {
    const s = start('light');
    const foe = s.squads.find((q) => q.side === 'atk')!;
    dispatchTactics(s, { c: 'light', x: foe.x, y: foe.y });
    const from = s.tw!.k === 'light' ? s.tw!.x : 0;
    run(s, 1);
    expect(s.tw!.k === 'light' && Math.abs(s.tw!.x - from)).toBeLessThanOrEqual(K.twist.light.speed);
    if (s.tw!.k === 'light') { s.tw!.x = foe.x; s.tw!.y = foe.y; }
    const before = foe.morale;
    run(s, 40);
    expect(foe.morale).toBeLessThan(before);
  });
});

describe('feast', () => {
  it('fills a resting squad from the fallen enemies, never from its own and never over its full strength', () => {
    const s = start('feast');
    const q = s.squads.find((v) => v.side === 'def' && v.kind === 'infantry')!;
    s.men = s.men.filter((m) => m.q !== q.id || s.men.filter((v) => v.q === q.id).indexOf(m) < q.men0 - 3);
    const count = () => s.men.filter((m) => m.q === q.id).length;
    run(s, 2);
    const less = count();
    if (s.tw!.k !== 'feast') throw new Error('no feast');
    const meal = (side: 'atk' | 'def') => Array.from({ length: 40 }, () => ({ x: q.x, y: q.y, side, kind: 'infantry' as const }));
    s.tw!.food = meal('def');
    run(s, 60);
    expect(count()).toBe(less);
    s.tw!.food = meal('atk');
    run(s, 400);
    expect(count()).toBe(q.men0);
    expect(s.tw!.food.length).toBeGreaterThan(0);
  });
});

describe('stories', () => {
  it('have a text for every wave and every kind of squad', () => {
    for (const id of STORIES) for (const [step, b] of (['field', 'mill', 'duke'] as const).entries()) {
      const sc = campaignScenario(step, STORY[id].twist);
      const waves = sc.events.map((e) => ('n' in e ? e.n : 0)).length;
      expect(STORY[id].battles[b].events.length, `${id} ${b}`).toBe(waves);
      const all = [...sc.squads, ...sc.events.flatMap((e) => (e.kind === 'spawn' ? e.squads : []))];
      for (const q of all) expect((q.side === sc.player ? STORY[id].own : STORY[id].foe)[q.kind as 'infantry'], `${id} ${q.kind}`).toBeTruthy();
      for (const k of sc.supply.kinds) expect(STORY[id].own[k as 'infantry']).toBeTruthy();
    }
  });
});
