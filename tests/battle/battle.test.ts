import { describe, expect, it } from 'vitest';
import { BATTLES, CAMPAIGN } from '../../src/config/battles';
import { BT } from '../../src/config/battles.cs';
import { CRISES } from '../../src/config/crisis';
import { SC } from '../../src/config/scenarios.cs';
import { BATTLE } from '../../src/config/balance';
import { breached, nextCarry, survivors, createBattle, flankMult, hasEnemyWaves, rangeBonus, spawnSquad, vetLevel, dispatchBattle, insideMask, nextEnemyWave, skipToNextWave, tickBattle, Tile, type BattleState } from '../../src/sim/battle/battle';

const run = (s: BattleState, ticks: number, ai: ('atk' | 'def')[] = []) => {
  for (let i = 0; i < ticks && !s.outcome; i++) tickBattle(s, { ai });
};
const only = (s: BattleState, keep: (name: string) => boolean) => {
  for (const q of Object.values(s.squads)) if (!keep(q.name)) delete s.squads[q.id];
};
/** Field battles start without the player's army: buy a sensible mixed one before the start. */
const ARMY = ['spearmen', 'spearmen', 'spearmen', 'swords', 'swords', 'archers', 'archers', 'archers', 'archers', 'crossbows', 'crossbows', 'knights', 'knights', 'infantry'] as const;
const prep = (s: BattleState) => {
  if (!BATTLES.find((b) => b.id === s.scenario)!.muster) return s;
  for (const k of ARMY) dispatchBattle(s, { type: 'recruit', kind: k });
  return s;
};
const byName = (s: BattleState, name: string) => Object.values(s.squads).find((q) => q.name === name)!;
const idxOf = (s: BattleState, x: number, y: number) => y * s.w + x;
const tileAtXY = (s: BattleState, x: number, y: number) => s.tiles[idxOf(s, Math.floor(x), Math.floor(y))];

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
  it('a squad ordered onto an unreachable target still fights back when attacked', () => {
    const s = createBattle('gaillard');
    only(s, (n) => n === 'sergeants' || n === 'innerCrossbows' || n === 'outerGuard');
    const a = byName(s, 'sergeants');
    const guard = byName(s, 'outerGuard');
    const hp = guard.hp;
    dispatchBattle(s, { type: 'order', id: a.id, order: { t: 'attack', id: byName(s, 'innerCrossbows').id } });
    guard.x = a.x + 1;
    guard.y = a.y;
    run(s, 100);
    expect(s.squads[guard.id]?.hp ?? 0).toBeLessThan(hp);
  });
  it('a siege engine that was moved goes back to firing on its own', () => {
    const s = createBattle('gaillard');
    only(s, (n) => n === 'petraries' || n === 'sergeants' || n === 'lacy');
    const c = byName(s, 'petraries');
    dispatchBattle(s, { type: 'order', id: c.id, order: { t: 'move', x: c.x + 2, y: c.y } });
    run(s, 400);
    expect(s.squads[c.id].order.t).toBe('hold');
    expect(s.hp.some((h, i) => h > 0 && h < 600 && s.tiles[i] === Tile.Wall)).toBe(true);
  });
  it('rejects broken orders', () => {
    const s = createBattle('troja');
    const archers = byName(s, 'archers');
    expect(dispatchBattle(s, { type: 'order', id: archers.id, order: { t: 'move', x: NaN, y: 1 } })).toBe(false);
    expect(dispatchBattle(s, { type: 'order', id: archers.id, order: { t: 'open', tile: idxOf(s, 18, 13) } })).toBe(false);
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
        const active = prep(createBattle(b.id, seed));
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

describe('unit counters', () => {
  // One squad against another on open grass (Vitkov's southern field), both told to attack. Returns the winner.
  type K = Parameters<typeof spawnSquad>[1]['kind'];
  const duel = (a: K, b: K, seed = 1, gap = 1.2) => {
    const s = createBattle('vitkov', seed);
    for (const id of Object.keys(s.squads)) delete s.squads[Number(id)];
    const ia = spawnSquad(s, { side: 'def', kind: a, name: 'a', x: 26, y: 20 });
    const ib = spawnSquad(s, { side: 'atk', kind: b, name: 'b', x: Math.round(26 + gap), y: 20 });
    dispatchBattle(s, { type: 'order', id: ia, order: { t: 'attack', id: ib } });
    dispatchBattle(s, { type: 'order', id: ib, order: { t: 'attack', id: ia } });
    for (let i = 0; i < 1500; i++) {
      tickBattle(s, { ai: [] });
      const A = s.squads[ia];
      const B = s.squads[ib];
      if (!A || A.routed) return b;
      if (!B || B.routed) return a;
    }
    return 'draw';
  };
  const wins = (a: K, b: K) => [1, 2, 3].filter((seed) => duel(a, b, seed) === a).length;
  it('spearmen beat horsemen', () => expect(wins('spearmen', 'knights')).toBeGreaterThanOrEqual(2));
  it('horsemen ride down archers and crossbows', () => {
    expect(wins('knights', 'archers')).toBeGreaterThanOrEqual(2);
    expect(wins('knights', 'crossbows')).toBeGreaterThanOrEqual(2);
  });
  it('swordsmen beat spearmen and common foot', () => {
    expect(wins('swords', 'spearmen')).toBeGreaterThanOrEqual(2);
    expect(wins('swords', 'infantry')).toBeGreaterThanOrEqual(2);
  });
  it('a horse charge breaks swordsmen, so nothing wins everything', () => expect(wins('knights', 'swords')).toBeGreaterThanOrEqual(2));
  it('crossbow bolts go through armour better than arrows', () => {
    const s = createBattle('vitkov');
    const t = spawnSquad(s, { side: 'atk', kind: 'swords', name: 't', x: 30, y: 20 });
    expect(t).toBeGreaterThan(0);
    expect(BATTLE.units.crossbows.pierce).toBe(true);
    expect(1 - (1 - BATTLE.units.swords.missileTaken) * BATTLE.pierceKeeps).toBeGreaterThan(BATTLE.units.swords.missileTaken);
  });
});

describe('field battle muster', () => {
  it('buys squads into the camp before the start, refunds them, and trains recruits during the battle', () => {
    const s = createBattle('field');
    const gold = s.gold!;
    expect(dispatchBattle(s, { type: 'recruit', kind: 'spearmen' })).toBe(true);
    expect(s.gold).toBe(gold - BATTLE.units.spearmen.cost);
    const id = Object.values(s.squads).find((q) => q.name.startsWith('r_'))!.id;
    expect(dispatchBattle(s, { type: 'dismiss', id })).toBe(true);
    expect(s.gold).toBe(gold);
    expect(dispatchBattle(s, { type: 'recruit', kind: 'cannon' })).toBe(false); // not on offer here
    prep(s);
    const before = Object.values(s.squads).filter((q) => q.side === 'def').length;
    expect(before).toBe(ARMY.length);
    tickBattle(s);
    s.gold = 200;
    expect(dispatchBattle(s, { type: 'recruit', kind: 'knights' })).toBe(true);
    expect(s.gold).toBeCloseTo(200 - BATTLE.units.knights.cost);
    expect(s.training).toHaveLength(1);
    for (let i = 0; i < BATTLE.units.knights.train * 10 + 1; i++) tickBattle(s);
    expect(s.training).toHaveLength(0);
    expect(Object.values(s.squads).filter((q) => q.side === 'def' && q.kind === 'knights').length).toBeGreaterThanOrEqual(2);
    expect(dispatchBattle(s, { type: 'dismiss', id: Object.values(s.squads).find((q) => q.side === 'def')!.id })).toBe(false); // too late
  });
  it('the make-up of the army matters: a mixed one holds, horsemen alone do not', () => {
    const play = (army: readonly string[]) => {
      const s = createBattle('field', 1);
      for (const k of army) dispatchBattle(s, { type: 'recruit', kind: k as never });
      while (!s.outcome && s.tick < 7000) tickBattle(s, { ai: ['atk', 'def'] });
      return s.outcome?.winner;
    };
    expect(play(ARMY)).toBe('def');
    expect(play(Array(10).fill('knights'))).toBe('atk');
  });
  it('without an army the field is lost at once', () => {
    const s = createBattle('field');
    tickBattle(s);
    expect(s.outcome?.winner).toBe('atk');
  });
});

describe('open-field combat', () => {
  const field = () => {
    const s = createBattle('field', 1);
    for (const id of Object.keys(s.squads)) delete s.squads[Number(id)];
    return s;
  };
  it('blows into the flank and the back hurt more', () => {
    const s = field();
    const t = s.squads[spawnSquad(s, { side: 'atk', kind: 'infantry', name: 't', x: 20, y: 14 })];
    t.face = 0; // facing east
    expect(flankMult(t, { x: t.x + 1, y: t.y })).toBe(1);
    expect(flankMult(t, { x: t.x, y: t.y + 1 })).toBe(BATTLE.flank);
    expect(flankMult(t, { x: t.x - 1, y: t.y })).toBe(BATTLE.rear);
  });
  const charge = (target: 'archers' | 'spearmen') => {
    const s = field();
    const k = spawnSquad(s, { side: 'def', kind: 'knights', name: 'k', x: 14, y: 20 });
    const t = spawnSquad(s, { side: 'atk', kind: target, name: 't', x: 22, y: 20 });
    s.squads[t].face = Math.PI; // facing the riders
    dispatchBattle(s, { type: 'order', id: k, order: { t: 'attack', id: t } });
    let i = 0;
    const near = () => Math.hypot(s.squads[k].x - s.squads[t].x, s.squads[k].y - s.squads[t].y) <= BATTLE.meleeRange;
    while (!near() && i++ < 400) tickBattle(s, { ai: [] });
    const hp = { k: s.squads[k].hp, t: s.squads[t].hp };
    for (let j = 0; j < 2; j++) tickBattle(s, { ai: [] }); // the first blow
    return { k: (s.squads[k]?.hp ?? 0) / hp.k, t: (s.squads[t]?.hp ?? 0) / hp.t };
  };
  it('a cavalry charge smashes archers, but braced spears turn it back on the riders', () => {
    const vsArchers = charge('archers');
    expect(vsArchers.t).toBeLessThan(0.8);
    const vsSpears = charge('spearmen');
    expect(vsSpears.k).toBeLessThan(0.95);
    expect(vsSpears.t).toBeGreaterThan(0.9);
  });
  it('squads that kill become veterans', () => {
    const s = field();
    const q = s.squads[spawnSquad(s, { side: 'def', kind: 'swords', name: 'v', x: 20, y: 20 })];
    expect(vetLevel(q)).toBe(0);
    q.xp = BATTLE.vetXp[1];
    expect(vetLevel(q)).toBe(2);
  });
});

describe('stances', () => {
  const setup = (stance: 'hold' | 'guard' | 'charge', gap: number) => {
    const s = createBattle('vitkov', 1);
    for (const id of Object.keys(s.squads)) delete s.squads[Number(id)];
    const me = spawnSquad(s, { side: 'def', kind: 'infantry', name: 'me', x: 20, y: 20 });
    spawnSquad(s, { side: 'atk', kind: 'archers', name: 'foe', x: 20 + gap, y: 20 });
    expect(dispatchBattle(s, { type: 'stance', id: me, stance })).toBe(true);
    for (let i = 0; i < 60; i++) tickBattle(s, { ai: [] });
    return s.squads[me].x - 20.5;
  };
  it('hold stays put, guard goes after enemies close by, charge goes after enemies further away', () => {
    expect(setup('hold', 2)).toBe(0);
    expect(setup('guard', 2)).toBeGreaterThan(0.3);
    expect(setup('guard', 6)).toBe(0);
    expect(setup('charge', 6)).toBeGreaterThan(0.3);
  });
});

describe('terrain', () => {
  it('shooters on a hill reach further, and the slope is slower to climb than grass', () => {
    const s = createBattle('vitkov');
    const q = Object.values(s.squads)[0];
    q.x = 2.5; q.y = 9.5; // hill west of the fort
    expect(tileAtXY(s, q.x, q.y)).toBe(Tile.Hill);
    expect(rangeBonus(s, q)).toBe(BATTLE.hillRange);
    q.x = 30.5; q.y = 9.5; // open grass east
    expect(rangeBonus(s, q)).toBe(0);
    expect(BATTLE.speed.hill).toBeLessThan(1);
  });
});

describe('continuous attack mode', () => {
  const withWaves = BATTLES.filter((b) => hasEnemyWaves(b.id));
  it('puts every enemy wave on the map at the start, waiting in the camp', () => {
    for (const b of withWaves) {
      const w = createBattle(b.id, 1);
      const c = createBattle(b.id, 1, 'continuous');
      expect(Object.keys(c.squads).length, b.id).toBeGreaterThan(Object.keys(w.squads).length);
      const held = Object.values(c.squads).filter((q) => q.held);
      expect(held.length, b.id).toBeGreaterThan(0);
      const q = held[0];
      const x = q.x;
      const y = q.y;
      run(c, Math.max(1, q.held! - 2), [b.player === 'atk' ? 'def' : 'atk']);
      if (c.squads[q.id]?.held) expect([c.squads[q.id].x, c.squads[q.id].y], b.id).toEqual([x, y]);
    }
  });
  for (const b of withWaves) {
    const enemy = b.player === 'atk' ? 'def' : 'atk';
    it(`${b.id} continuous: acting wins, idling loses`, () => {
      let wins = 0;
      let idleLosses = 0;
      for (const seed of [1, 2, 3]) {
        const active = prep(createBattle(b.id, seed, 'continuous'));
        while (!active.outcome && active.tick < 7000) tickBattle(active, { ai: ['atk', 'def'] });
        if (active.outcome?.winner === b.player) wins++;
        const idle = createBattle(b.id, seed, 'continuous');
        run(idle, 7000, [enemy]);
        if (idle.outcome?.winner === enemy) idleLosses++;
      }
      expect(wins, 'wins').toBeGreaterThanOrEqual(2);
      expect(idleLosses, 'idle losses').toBeGreaterThanOrEqual(2);
    });
  }
});

describe('skip to the next wave', () => {
  const foeOf = (id: string) => (BATTLES.find((b) => b.id === id)!.player === 'atk' ? 'def' : 'atk');
  const withWaves = BATTLES.filter((b) => b.events.some((e) => e.kind === 'spawn' && e.squads.some((q) => q.side !== b.player)));
  it('some battles have enemy waves', () => expect(withWaves.length).toBeGreaterThan(0));
  it('is offered only when no enemy can fight, and jumps to exactly the wave tick', () => {
    for (const b of withWaves) {
      const s = prep(createBattle(b.id));
      expect(nextEnemyWave(s), b.id).toBeNull(); // enemies on the field at the start
      only(s, (n) => !b.squads.some((q) => q.name === n && q.side === foeOf(b.id)));
      const wave = nextEnemyWave(s);
      expect(wave, b.id).not.toBeNull();
      const e = b.events[wave!];
      const n = skipToNextWave(s);
      expect(s.eventsDone, b.id).toContain(wave);
      expect(s.tick, b.id).toBe(e.tick);
      expect(n, b.id).toBeGreaterThan(0);
      expect(s.outcome, b.id).toBeNull();
      expect(nextEnemyWave(s), b.id).toBeNull(); // the new wave is on the field
    }
  });
});

describe('field campaign', () => {
  const fight = (s: BattleState) => {
    while (!s.outcome && s.tick < 7000) tickBattle(s, { ai: ['atk', 'def'] });
    return s.outcome?.winner;
  };
  const buy = (s: BattleState, kinds: readonly string[]) => {
    for (const k of kinds) dispatchBattle(s, { type: 'recruit', kind: k as never });
    return s;
  };
  /** A sensible buyer for the next battle: foot first (the survivors are mostly shooters), then the rest. */
  const REBUY = ['spearmen', 'swords', 'infantry', 'spearmen', 'swords', 'knights', 'crossbows', 'infantry', 'spearmen', 'archers', 'knights'];
  const rebuy = (s: BattleState) => {
    for (const k of REBUY) if ((s.gold ?? 0) >= BATTLE.units[k as 'knights'].cost) dispatchBattle(s, { type: 'recruit', kind: k as never });
    return s;
  };

  it('is three field battles, the last one an attack', () => {
    expect(CAMPAIGN.length).toBe(3);
    for (const id of CAMPAIGN) expect(BATTLES.find((b) => b.id === id)?.muster, id).toBeDefined();
    expect(BATTLES.find((b) => b.id === CAMPAIGN[2])!.player).toBe('atk');
  });
  it('survivors carry over with their men and kills, healed a little, and cannot be sold back', () => {
    const s = prep(createBattle('field', 1));
    const vet = Object.values(s.squads).find((q) => q.side === 'def')!;
    vet.xp = 35;
    vet.hp = vet.maxHp / 2;
    tickBattle(s);
    s.gold = 300;
    dispatchBattle(s, { type: 'recruit', kind: 'archers' }); // still training when the battle ends
    const sv = survivors(s);
    expect(sv.length).toBe(ARMY.length + 1);
    const c = nextCarry(s);
    expect(c.gold).toBe(Math.floor(s.gold!) + BATTLE.campaignReward);
    const cv = c.army.find((q) => q.name === vet.name)!;
    expect(cv.xp).toBe(35);
    const full = BATTLE.units[vet.kind].men;
    expect(cv.men).toBe(Math.min(full, Math.ceil(full / 2) + Math.round((full - Math.ceil(full / 2)) * BATTLE.campaignHeal)));
    const next = createBattle('mill', 1, 'waves', c);
    const own = Object.values(next.squads).filter((q) => q.side === 'def');
    expect(own.length).toBe(c.army.length);
    expect(next.gold).toBe(c.gold);
    const nv = own.find((q) => q.name === vet.name)!;
    expect(vetLevel(nv)).toBe(2);
    expect(dispatchBattle(next, { type: 'dismiss', id: nv.id })).toBe(false);
    // New recruits get new numbers, not the carried ones'.
    dispatchBattle(next, { type: 'recruit', kind: 'spearmen' });
    const names = Object.values(next.squads).map((q) => q.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it('the duke keeps his flag: squads posted at it do not run off after enemies far away', () => {
    const s = buy(createBattle('duke', 1), ARMY);
    const guard = byName(s, 'guard');
    for (const q of Object.values(s.squads)) if (q.side === 'atk') { q.x = 30.5; q.y = 14.5; } // across the brook, 11 tiles off
    run(s, 300, ['def']);
    expect(Math.hypot(guard.x - s.flag.x, guard.y - s.flag.y)).toBeLessThanOrEqual(BATTLE.captureRadius);
  });
  it('the make-up of the army matters in the new battles', () => {
    expect(fight(buy(createBattle('mill', 1), ARMY))).toBe('def');
    expect(fight(buy(createBattle('mill', 1), ['militia', 'militia', 'militia']))).toBe('atk');
    expect(fight(buy(createBattle('duke', 1), ARMY))).toBe('atk');
    expect(fight(buy(createBattle('duke', 1), Array(8).fill('knights')))).toBe('def');
    expect(fight(buy(createBattle('duke', 1), ARMY.slice(0, 7)))).toBe('def');
  });
  it('a sensible commander wins the whole campaign', () => {
    let won = 0;
    for (const seed of [1, 2, 3]) {
      let carry;
      let ok = true;
      for (const id of CAMPAIGN) {
        const s = carry ? rebuy(createBattle(id, seed, 'waves', carry)) : prep(createBattle(id, seed));
        const b = BATTLES.find((x) => x.id === id)!;
        if (fight(s) !== b.player) { ok = false; break; }
        carry = nextCarry(s);
      }
      if (ok) won++;
    }
    expect(won).toBeGreaterThanOrEqual(2);
  });
});
