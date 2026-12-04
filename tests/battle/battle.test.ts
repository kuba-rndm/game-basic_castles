import { describe, expect, it } from 'vitest';
import { BATTLES } from '../../src/config/battles';
import { BT } from '../../src/config/battles.cs';
import { CRISES } from '../../src/config/crisis';
import { SC } from '../../src/config/scenarios.cs';
import { BATTLE } from '../../src/config/balance';
import { breached, createBattle, dispatchBattle, insideMask, tickBattle, Tile, type BattleState } from '../../src/sim/battle/battle';

const run = (s: BattleState, ticks: number, ai: ('atk' | 'def')[] = []) => {
  for (let i = 0; i < ticks && !s.outcome; i++) tickBattle(s, { ai });
};
const only = (s: BattleState, keep: (name: string) => boolean) => {
  for (const q of Object.values(s.squads)) if (!keep(q.name)) delete s.squads[q.id];
};
const byName = (s: BattleState, name: string) => Object.values(s.squads).find((q) => q.name === name)!;
const idxOf = (s: BattleState, x: number, y: number) => y * s.w + x;

describe('scenario data', () => {
  it('every battle has a flag, rectangular map and texts for all squads and events', () => {
    for (const b of BATTLES) {
      const s = createBattle(b.id);
      expect(s.tiles.filter((t) => t === Tile.Flag)).toHaveLength(1);
      const T = BT.battles[b.id];
      expect(T).toBeDefined();
      for (const q of b.squads) expect(T.units[q.name], `${b.id}.${q.name}`).toBeTruthy();
      expect(T.events.length).toBe(b.events.length);
    }
  });
  it('every crisis has texts for all decrees and petition choices', () => {
    for (const c of CRISES) {
      const T = SC.crises[c.id];
      for (const d of c.decrees) expect(T.decrees[d.id], `${c.id}.${d.id}`).toBeTruthy();
      for (const p of c.petitions) for (const ch of p.choices) {
        expect(T.petitions[p.id].choices[ch.id], `${c.id}.${p.id}.${ch.id}`).toBeTruthy();
        expect(T.petitions[p.id].results[ch.id], `${c.id}.${p.id}.${ch.id} result`).toBeTruthy();
      }
    }
  });
});

describe('siege mechanics', () => {
  it('cannons turn a wall piece into rubble', () => {
    const s = createBattle('brno');
    only(s, (n) => n === 'guns' || n === 'garrison2');
    const g = byName(s, 'guns');
    const wall = idxOf(s, 9, 8);
    expect(dispatchBattle(s, { type: 'order', id: g.id, order: { t: 'siege', tile: wall } })).toBe(true);
    run(s, 1200);
    expect(s.tiles[wall]).toBe(Tile.Rubble);
  });
  it('a ram breaks the gate and only rams may batter gates', () => {
    const s = createBattle('torquilstone');
    only(s, (n) => n === 'ram' || n === 'saxons' || n === 'bracy');
    const gate = idxOf(s, 18, 8);
    expect(dispatchBattle(s, { type: 'order', id: byName(s, 'saxons').id, order: { t: 'siege', tile: gate } })).toBe(false);
    dispatchBattle(s, { type: 'order', id: byName(s, 'ram').id, order: { t: 'siege', tile: gate } });
    run(s, 1500);
    expect(s.tiles[gate]).toBe(Tile.BrokenGate);
  });
  it('ladder troops raise ladders, then climb as infantry', () => {
    const s = createBattle('torquilstone');
    only(s, (n) => n === 'outlaws' || n === 'bracy');
    const q = byName(s, 'outlaws');
    const wall = idxOf(s, 26, 11);
    expect(dispatchBattle(s, { type: 'order', id: q.id, order: { t: 'ladder', tile: wall } })).toBe(true);
    run(s, 900);
    expect(s.ladders).toContain(wall);
    expect(s.squads[q.id].kind).toBe('infantry');
  });
  it('a hidden way lets attackers into the inner ward, where they unbar the gate', () => {
    const s = createBattle('gaillard');
    only(s, (n) => n === 'climbers' || n === 'lacy');
    const c = byName(s, 'climbers');
    c.x = 12.5;
    c.y = 12.5;
    byName(s, 'lacy').x = 25.5; // keep the defenders out of the way
    byName(s, 'lacy').y = 6.5;
    dispatchBattle(s, { type: 'order', id: c.id, order: { t: 'move', x: 12.5, y: 8.5 } });
    run(s, 300);
    expect(Math.floor(s.squads[c.id].y)).toBe(8);
    const gate = idxOf(s, 18, 10);
    expect(dispatchBattle(s, { type: 'order', id: c.id, order: { t: 'open', tile: gate } })).toBe(true);
    run(s, 400);
    expect(s.tiles[gate]).toBe(Tile.BrokenGate);
  });
  it('at night the Trojans sleep until the gate opens', () => {
    const s = createBattle('troja');
    expect(s.alarm).toBe(false);
    const o = byName(s, 'odysseus');
    const gate = idxOf(s, 18, 13);
    expect(dispatchBattle(s, { type: 'order', id: o.id, order: { t: 'open', tile: gate } })).toBe(true);
    run(s, 600);
    expect(s.tiles[gate]).toBe(Tile.BrokenGate);
    expect(s.alarm).toBe(true);
  });
  it('attackers ordered to an unreachable flag stop outside intact walls', () => {
    const s = createBattle('gaillard');
    only(s, (n) => n === 'sergeants' || n === 'lacy');
    const q = byName(s, 'sergeants');
    dispatchBattle(s, { type: 'order', id: q.id, order: { t: 'move', x: s.flag.x, y: s.flag.y } });
    const inside = insideMask(s);
    for (let i = 0; i < 900; i++) {
      tickBattle(s, { ai: [] });
      const here = s.squads[q.id];
      if (!here) break;
      expect(inside[Math.floor(here.y) * s.w + Math.floor(here.x)]).toBe(0);
    }
    expect(s.tiles).not.toContain(Tile.BrokenGate);
  });
  it('a squad inside the walls can fight the men on the wall-walk above it', () => {
    const s = createBattle('torquilstone');
    only(s, (n) => n === 'saxons' || n === 'crossbows');
    const a = byName(s, 'saxons');
    const d = byName(s, 'crossbows'); // stands on the north wall at (14, 8)
    a.x = 14.5;
    a.y = 9.5; // courtyard right below
    const hp = d.hp;
    dispatchBattle(s, { type: 'order', id: a.id, order: { t: 'attack', id: d.id } });
    run(s, 50);
    expect(s.squads[d.id]?.hp ?? 0).toBeLessThan(hp);
  });
  it('an uncontested squad at the flag takes it', () => {
    const s = createBattle('torquilstone');
    only(s, (n) => n === 'blackKnight' || n === 'bracy');
    const k = byName(s, 'blackKnight');
    k.x = s.flag.x;
    k.y = s.flag.y;
    byName(s, 'bracy').x = 22.5; // far corner, outside the capture radius
    run(s, BATTLE.captureTicks + 5);
    expect(s.outcome).toEqual({ winner: 'atk', reason: 'flag' });
  });
  it('defenders win when the time runs out', () => {
    const s = createBattle('torquilstone');
    only(s, (n) => n === 'yeomen' || n === 'bracy');
    run(s, 5000);
    expect(s.outcome).toEqual({ winner: 'def', reason: 'time' });
  });
  it('is deterministic and survives a JSON round trip', () => {
    const a = createBattle('brno', 5);
    run(a, 300, ['atk', 'def']);
    const b = JSON.parse(JSON.stringify(a)) as BattleState;
    run(a, 400, ['atk', 'def']);
    run(b, 400, ['atk', 'def']);
    expect(b).toEqual(a);
  });
});

describe('battle balance', () => {
  // Every battle should be winnable by a side that acts and lost by a player who does nothing.
  // Defence: the defender AI stands in for the player. Attack: the attacker AI works the engines, ladders and
  // archers, and once there is a way in, everyone who can fight goes for the flag together (a massed assault).
  const massedAssault = (s: BattleState) => {
    if (s.tick % 50 !== 0 || !breached(s)) return;
    for (const q of Object.values(s.squads)) {
      if (q.side !== 'atk' || q.routed || q.order.t === 'open') continue;
      if (q.kind === 'ram' || q.kind === 'cannon' || q.kind === 'catapult' || q.kind === 'ladders') continue;
      dispatchBattle(s, { type: 'order', id: q.id, order: { t: 'move', x: s.flag.x, y: s.flag.y } });
    }
  };
  for (const b of BATTLES) {
    const enemy = b.player === 'atk' ? 'def' : 'atk';
    it(`${b.id}: acting wins, idling loses`, () => {
      let wins = 0;
      let idleLosses = 0;
      for (const seed of [1, 2, 3]) {
        const active = createBattle(b.id, seed);
        while (!active.outcome && active.tick < 7000) {
          tickBattle(active, { ai: ['atk', 'def'] });
          if (b.player === 'atk') massedAssault(active);
        }
        if (active.outcome?.winner === b.player) wins++;
        const idle = createBattle(b.id, seed);
        run(idle, 7000, [enemy]);
        if (idle.outcome?.winner === enemy) idleLosses++;
      }
      expect(wins).toBeGreaterThanOrEqual(2);
      expect(idleLosses).toBeGreaterThanOrEqual(2);
    });
  }
});
