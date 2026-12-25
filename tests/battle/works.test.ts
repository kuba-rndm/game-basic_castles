import { describe, expect, it } from 'vitest';
import { BATTLE } from '../../src/config/balance';
import { BATTLES } from '../../src/config/battles';
import { canBuild, createBattle, dispatchBattle, spawnSquad, tickBattle, Tile, workAt, workFunds, workKinds, type BattleState, type WorkKind } from '../../src/sim/battle/battle';

const W = BATTLE.works;
const at = (s: BattleState, x: number, y: number) => y * s.w + x;
const run = (s: BattleState, n: number) => { for (let i = 0; i < n && !s.outcome; i++) tickBattle(s, { ai: [] }); };
const clear = (s: BattleState) => { for (const id of Object.keys(s.squads)) delete s.squads[Number(id)]; };
const work = (s: BattleState, kind: WorkKind, tile: number) => dispatchBattle(s, { type: 'work', kind, tile });

/** Brno with one garrison squad by the gate (17, 8) and nobody else. */
const brno = () => {
  const s = createBattle('brno', 1);
  clear(s);
  spawnSquad(s, { side: 'def', kind: 'infantry', name: 'garrison', x: 17, y: 10 });
  return s;
};

describe('defence works: who, where, for how much', () => {
  it('only a defending player builds; sieges pay with points, field battles with gold', () => {
    for (const b of BATTLES) {
      const s = createBattle(b.id);
      expect(workKinds(s), b.id).toEqual(b.player === 'atk' ? [] : b.muster ? ['palisade', 'pits'] : ['cauldron', 'palisade', 'pits', 'repair']);
      expect(s.points, b.id).toBe(b.player === 'def' && !b.muster ? W.start : undefined);
    }
    const f = createBattle('field');
    const gold = f.gold!;
    expect(work(f, 'palisade', at(f, 24, 14))).toBe(true);
    expect(f.gold).toBe(gold - W.palisade.cost);
  });
  it('every siege has somewhere to put a cauldron', () => {
    for (const b of BATTLES.filter((x) => x.player === 'def' && !x.muster)) {
      const s = createBattle(b.id);
      expect(s.tiles.some((_, i) => canBuild(s, 'cauldron', i)), b.id).toBe(true);
    }
  });
  it('refuses wrong tiles, a second work on the same tile and an empty purse', () => {
    const s = brno();
    const gate = at(s, 17, 8);
    expect(work(s, 'cauldron', at(s, 17, 12))).toBe(false); // a street
    expect(work(s, 'palisade', gate)).toBe(false); // a standing gate
    expect(work(s, 'repair', gate)).toBe(false); // nothing to repair
    expect(work(s, 'pits', at(s, 17, 4))).toBe(false); // nobody digs up a road
    expect(work(s, 'palisade', at(s, 15, 16))).toBe(false); // the flag stays free
    expect(work(s, 'palisade', NaN)).toBe(false);
    expect(work(s, 'cauldron', gate)).toBe(true);
    expect(work(s, 'cauldron', gate)).toBe(false);
    s.points = 5;
    expect(work(s, 'palisade', at(s, 17, 5))).toBe(false);
    expect(workFunds(s)).toBe(5);
  });
  it('before the battle works are ready at once; during it they take time and own men close by', () => {
    const s = brno();
    spawnSquad(s, { side: 'atk', kind: 'infantry', name: 'x', x: 30, y: 0 });
    expect(work(s, 'palisade', at(s, 17, 6))).toBe(true);
    expect(workAt(s, at(s, 17, 6))).toBeDefined();
    run(s, 1);
    expect(work(s, 'palisade', at(s, 3, 6))).toBe(false); // too far from the garrison
    expect(work(s, 'palisade', at(s, 16, 6))).toBe(true);
    expect(workAt(s, at(s, 16, 6))).toBeUndefined();
    run(s, W.palisade.build);
    expect(workAt(s, at(s, 16, 6))).toBeDefined();
  });
});

describe('defence works: what they do', () => {
  it('a cauldron scalds attackers at the foot of the wall, but only while manned, and runs dry', () => {
    const scald = (manned: boolean) => {
      const s = brno();
      if (!manned) Object.values(s.squads)[0].y = 20.5;
      const id = spawnSquad(s, { side: 'atk', kind: 'ram', name: 'r', x: 17, y: 7 });
      expect(work(s, 'cauldron', at(s, 17, 8))).toBe(true);
      const hp = s.squads[id].hp;
      run(s, 2);
      return { s, lost: 1 - s.squads[id].hp / hp };
    };
    expect(scald(true).lost).toBeCloseTo(W.cauldron.bite);
    expect(scald(false).lost).toBe(0);
    const { s } = scald(true);
    for (let i = 0; i < W.cauldron.uses * (W.cauldron.reload + 2) && s.works!.length; i++) {
      for (const q of Object.values(s.squads)) { q.hp = q.maxHp; q.morale = 100; }
      tickBattle(s, { ai: [] });
    }
    expect(s.works).toHaveLength(0);
  });
  it('stakes slow attackers down, let defenders through, and get hacked to pieces', () => {
    const cross = (side: 'atk' | 'def', stakes: boolean) => {
      const s = createBattle('field', 1);
      clear(s);
      const id = spawnSquad(s, { side, kind: 'infantry', name: 'm', x: 20, y: 14 });
      spawnSquad(s, { side: side === 'atk' ? 'def' : 'atk', kind: 'archers', name: 'far', x: 46, y: 2 });
      // A belt across the road, so walking round it is no shortcut.
      if (stakes) for (let y = 9; y <= 19; y++) { s.gold = 999; work(s, 'palisade', at(s, 25, y)); }
      dispatchBattle(s, { type: 'order', id, order: { t: 'move', x: 28.5, y: 14.5 } });
      let n = 0;
      while (s.squads[id].x < 28 && n++ < 2000) tickBattle(s, { ai: [] });
      return { n, s };
    };
    const free = cross('atk', false).n;
    const held = cross('atk', true);
    expect(held.n).toBeGreaterThan(free * 1.5);
    expect(Math.min(...held.s.works!.map((w) => w.left))).toBeLessThan(W.palisade.hp);
    expect(cross('def', true).n).toBe(cross('def', false).n);
  });
  it('pits catch the first squads to step in, once each, and then are used up', () => {
    const s = createBattle('field', 1);
    clear(s);
    const tile = at(s, 24, 12);
    spawnSquad(s, { side: 'def', kind: 'infantry', name: 'd', x: 3, y: 2 });
    expect(work(s, 'pits', tile)).toBe(true);
    const id = spawnSquad(s, { side: 'atk', kind: 'infantry', name: 'a', x: 24, y: 12 });
    run(s, 5);
    expect(s.squads[id].hp / s.squads[id].maxHp).toBeCloseTo(1 - W.pits.bite);
    dispatchBattle(s, { type: 'order', id, order: { t: 'move', x: 28.5, y: 12.5 } });
    run(s, 5);
    expect(s.squads[id].x).toBeCloseTo(24.5); // stuck
    run(s, W.pits.stuck);
    expect(s.squads[id].x).toBeGreaterThan(24.6);
    spawnSquad(s, { side: 'atk', kind: 'infantry', name: 'b', x: 24, y: 12 });
    run(s, 2);
    expect(s.works).toHaveLength(0);
  });
  it('masons mend a cracked wall, never above full strength, and cannot raise a fallen one', () => {
    const s = brno();
    const wall = at(s, 16, 8);
    s.hp[wall] = 400;
    expect(work(s, 'repair', wall)).toBe(true);
    run(s, 1);
    expect(s.hp[wall]).toBe(BATTLE.hp.wall);
    s.tiles[wall] = Tile.Rubble;
    s.hp[wall] = 0;
    expect(canBuild(s, 'repair', wall)).toBe(false);
  });
  it('is deterministic and survives a JSON round trip with works on the map', () => {
    const a = createBattle('brno', 5);
    expect(work(a, 'cauldron', at(a, 17, 8))).toBe(true);
    expect(work(a, 'palisade', at(a, 17, 6))).toBe(true);
    const step = (s: BattleState, n: number) => { for (let i = 0; i < n; i++) tickBattle(s, { ai: ['atk', 'def'] }); };
    step(a, 400);
    const b = JSON.parse(JSON.stringify(a)) as BattleState;
    step(a, 300);
    step(b, 300);
    expect(b).toEqual(a);
  });
});

describe('marsh and ford', () => {
  const march = (id: string, x: number, y: number, dy: number) => {
    const s = createBattle(id, 1);
    clear(s);
    const q = spawnSquad(s, { side: 'atk', kind: 'knights', name: 'k', x, y });
    spawnSquad(s, { side: 'def', kind: 'archers', name: 'd', x: 1, y: 1 });
    dispatchBattle(s, { type: 'order', id: q, order: { t: 'move', x: x + 0.5, y: y + dy + 0.5 } });
    run(s, 8);
    return { s, q: s.squads[q], moved: Math.abs(s.squads[q].y - y - 0.5) };
  };
  it('both slow men down and stop a horse from gathering speed', () => {
    const grass = march('field', 24, 9, 2);
    const marsh = march('field', 28, 9, 2);
    const ford = march('field', 30, 13, 2);
    expect(marsh.s.tiles[at(marsh.s, 28, 9)]).toBe(Tile.Marsh);
    expect(ford.s.tiles[at(ford.s, 30, 13)]).toBe(Tile.Ford);
    expect(ford.moved).toBeLessThan(grass.moved * 0.7);
    expect(marsh.moved).toBeLessThan(ford.moved);
    expect(grass.q.run).toBeGreaterThan(0);
    expect(marsh.q.run).toBe(0);
    expect(ford.q.run).toBe(0);
  });
});
