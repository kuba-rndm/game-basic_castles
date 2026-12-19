import { describe, expect, it } from 'vitest';
import { CRISES } from '../../src/config/crisis';
import { choiceAllowed, combinedEffects, createCrisis, dispatchCrisis, fatigueOf, garrisonShare, housesSaved, stepWeek, type CrisisState } from '../../src/sim/crisis/crisis';

type Policy = (s: CrisisState) => void;
/** Keeps exactly these decrees in force (repeals the rest first). */
const keep = (ids: string[]): Policy => (s) => {
  for (const d of [...s.decrees]) if (!ids.includes(d)) dispatchCrisis(s, { type: 'repeal', id: d });
  for (const d of ids) dispatchCrisis(s, { type: 'enact', id: d });
};
/** Answers every petition with its last choice (usually the cautious "no"). */
const lastChoice = (s: CrisisState) => {
  const p = CRISES.find((c) => c.id === s.scenario)!.petitions.find((x) => x.id === s.pending)!;
  return p.choices[p.choices.length - 1].id;
};
function play(id: string, pol: Policy, seed = 1): CrisisState {
  const s = createCrisis(id, seed);
  while (!s.outcome) {
    pol(s);
    if (s.pending) expect(dispatchCrisis(s, { type: 'answer', choice: lastChoice(s) }).ok).toBe(true);
    expect(dispatchCrisis(s, { type: 'endWeek' }).ok).toBe(true);
  }
  return s;
}

describe('crisis rules', () => {
  it('decrees are switches: all five can be on, the fourth and fifth tire the council, the cost is charged', () => {
    const s = createCrisis('plague');
    const gold = s.gold;
    expect(dispatchCrisis(s, { type: 'enact', id: 'quarantine' }).ok).toBe(true);
    expect(s.gold).toBe(gold - 120);
    for (const id of ['burials', 'taverns']) dispatchCrisis(s, { type: 'enact', id });
    expect(fatigueOf(s)).toBe(0);
    for (const id of ['physicians', 'procession']) expect(dispatchCrisis(s, { type: 'enact', id }).ok).toBe(true);
    expect(s.decrees).toHaveLength(5);
    expect(fatigueOf(s)).toBeGreaterThan(0);
    dispatchCrisis(s, { type: 'repeal', id: 'procession' });
    expect(fatigueOf(s)).toBeGreaterThan(0);
    dispatchCrisis(s, { type: 'repeal', id: 'physicians' });
    expect(fatigueOf(s)).toBe(0);
  });

  it('every crisis has five decrees and "all on" is never the best choice', () => {
    for (const sc of CRISES) {
      expect(sc.decrees).toHaveLength(5);
      const stars = (st: CrisisState) => (st.outcome?.kind === 'won' ? st.outcome.stars : 0);
      let sum = 0;
      for (const seed of [1, 2, 3]) {
      const st = createCrisis(sc.id, seed);
      while (!st.outcome) {
        keep(sc.decrees.map((d) => d.id))(st);
        if (st.pending) {
          const ok = sc.petitions.find((p) => p.id === st.pending)!.choices.filter((c) => choiceAllowed(st, c));
          dispatchCrisis(st, { type: 'answer', choice: ok[ok.length - 1].id });
        }
        dispatchCrisis(st, { type: 'endWeek' });
      }
      sum += stars(st);
      }
      expect(sum / 3, sc.id).toBeLessThan(2.5);
    }
  });

  it('combines multiplier effects multiplicatively', () => {
    const s = createCrisis('plague');
    keep(['quarantine', 'burials'])(s);
    const e = combinedEffects(s);
    expect(e.spread).toBeCloseTo(0.75 * 0.8);
    expect(e.order).toBe(0);
  });

  it('a pending petition blocks the week; a choice can need a decree', () => {
    const s = createCrisis('plague');
    for (let i = 0; i < 2; i++) dispatchCrisis(s, { type: 'endWeek' });
    expect(s.pending).toBe('merchants');
    expect(dispatchCrisis(s, { type: 'endWeek' })).toEqual({ ok: false, reason: 'pending' });
    expect(dispatchCrisis(s, { type: 'answer', choice: 'isolate' })).toEqual({ ok: false, reason: 'needs' });
    expect(dispatchCrisis(s, { type: 'answer', choice: 'admit' }).ok).toBe(true);
    expect(s.sick).toBeGreaterThan(10);
  });

  it('a choice that costs more than the treasury holds is not offered', () => {
    const s = createCrisis('frost');
    for (let i = 0; i < 5; i++) {
      if (s.pending) dispatchCrisis(s, { type: 'answer', choice: lastChoice(s) });
      dispatchCrisis(s, { type: 'endWeek' });
    }
    expect(s.pending).toBe('peat');
    s.gold = 5;
    expect(dispatchCrisis(s, { type: 'answer', choice: 'buy' })).toEqual({ ok: false, reason: 'needs' });
    expect(dispatchCrisis(s, { type: 'answer', choice: 'refuse' }).ok).toBe(true);
  });
  it('seed grain cannot be handed out twice', () => {
    const s = createCrisis('famine');
    s.pending = 'seedbeg';
    s.seedGrain = 0;
    const food = s.food;
    expect(dispatchCrisis(s, { type: 'answer', choice: 'give' }).ok).toBe(false);
    expect(s.food).toBe(food);
  });
  it('is deterministic and survives a JSON round trip', () => {
    const a = createCrisis('plague', 7);
    const b = JSON.parse(JSON.stringify(a)) as CrisisState;
    for (let i = 0; i < 8; i++) {
      a.pending = b.pending = null;
      stepWeek(a);
      stepWeek(b);
    }
    expect(b).toEqual(a);
  });
});

describe('plague balance', () => {
  it('doing nothing ends in revolt', () => {
    expect(play('plague', () => {}).outcome?.kind).toBe('revolt');
  });
  it('processions spread the plague faster than doing nothing', () => {
    const none = createCrisis('plague');
    const proc = createCrisis('plague');
    keep(['procession'])(proc);
    for (let i = 0; i < 7; i++) {
      none.pending = proc.pending = null;
      stepWeek(none);
      stepWeek(proc);
    }
    expect(proc.dead).toBeGreaterThan(none.dead * 1.5);
  });
  it('quarantine, burials outside the walls and closed taverns give three stars', () => {
    expect(play('plague', keep(['quarantine', 'burials', 'taverns'])).outcome).toEqual({ kind: 'won', stars: 3 });
  });
});

describe('frost balance', () => {
  it('doing nothing ends in revolt', () => {
    expect(play('frost', () => {}).outcome?.kind).toBe('revolt');
  });
  it('a fixed set of decrees survives but not with three stars', () => {
    const o = play('frost', keep(['woodcut', 'ice', 'warmrooms'])).outcome;
    expect(o?.kind).toBe('won');
    expect(o?.kind === 'won' && o.stars).toBeLessThan(3);
  });
  it('switching decrees as the winter turns gives three stars', () => {
    const s = play('frost', (st) => keep(st.week < 6 ? ['woodcut', 'ice', 'warmrooms'] : ['warmrooms', 'register', 'sleds'])(st));
    expect(s.outcome).toEqual({ kind: 'won', stars: 3 });
  });
});

describe('famine balance', () => {
  it('doing nothing ends in revolt', () => {
    expect(play('famine', () => {}).outcome?.kind).toBe('revolt');
  });
  it('banning beer and exports and buying grain gives three stars; buying grain alone does not', () => {
    expect(play('famine', keep(['nobeer', 'export', 'buygrain'])).outcome).toEqual({ kind: 'won', stars: 3 });
    const alone = play('famine', keep(['buygrain'])).outcome;
    expect(alone?.kind === 'won' && alone.stars === 3).toBe(false);
  });
  it('eating the seed grain helps now but shrinks the harvest', () => {
    const eat = play('famine', keep(['eatseed', 'soup', 'guards']));
    const harvest = (s: CrisisState) => s.history.reduce((a, h) => a + h.harvested, 0);
    const save = play('famine', keep(['nobeer', 'export', 'buygrain']));
    expect(harvest(eat)).toBeLessThan(harvest(save) * 0.2);
    expect(eat.outcome?.kind === 'won' && eat.outcome.stars === 3).toBe(false);
  });
});

describe('fire (turns are hours)', () => {
  it('doing nothing loses nearly everything, as in 1541, and ends in ashes, not in a revolt', () => {
    const s = play('fire', () => {});
    expect(housesSaved(s)).toBeLessThan(0.2);
    expect(s.outcome).toEqual({ kind: 'won', stars: 0 });
  });
  it('a fire fought hard enough is put out before the twelfth hour', () => {
    const s = createCrisis('fire');
    s.burning = 3;
    keep(['buckets', 'barrels', 'firebreak'])(s);
    while (!s.outcome) {
      s.pending = null;
      stepWeek(s);
    }
    expect(s.outcome?.kind).toBe('won');
    expect(s.week).toBeLessThan(12);
  });
  it('buckets, bells and water carts save most of the town', () => {
    const s = play('fire', keep(['buckets', 'bells', 'barrels']));
    expect(s.outcome).toEqual({ kind: 'won', stars: 3 });
    expect(housesSaved(s)).toBeGreaterThan(0.7);
  });
  it('a firebreak slows the fire but costs houses and goodwill', () => {
    const a = createCrisis('fire');
    const b = createCrisis('fire');
    keep(['firebreak'])(b);
    stepWeek(a);
    stepWeek(b);
    expect(b.history[0].lit!).toBeLessThan(a.history[0].lit!);
    expect(b.burned).toBeGreaterThan(a.burned);
    expect(b.order).toBeLessThan(a.order);
  });
  it('saving the land tables costs houses', () => {
    const run = (choice: string) => {
      const s = createCrisis('fire');
      while (!s.outcome) {
        keep(['buckets', 'bells', 'barrels'])(s);
        if (s.pending) dispatchCrisis(s, { type: 'answer', choice: s.pending === 'tables' ? choice : lastChoice(s) });
        dispatchCrisis(s, { type: 'endWeek' });
      }
      return s;
    };
    expect(housesSaved(run('save'))).toBeLessThan(housesSaved(run('leave')));
  });
});

describe('siege from inside (Brno 1645)', () => {
  it('doing nothing loses the town at the first general assault', () => {
    const s = play('siege', () => {});
    expect(s.outcome).toEqual({ kind: 'fallen' });
    expect(s.week).toBe(11);
  });
  it('repairs, armed townsmen and the ox mill hold until the Swedes leave', () => {
    const s = createCrisis('siege');
    while (!s.outcome) {
      keep(['repairs', 'students', 'oxmill'])(s);
      if (s.pending) {
        const p = CRISES.find((c) => c.id === 'siege')!.petitions.find((x) => x.id === s.pending)!;
        if (!dispatchCrisis(s, { type: 'answer', choice: p.choices[0].id }).ok) dispatchCrisis(s, { type: 'answer', choice: lastChoice(s) });
      }
      dispatchCrisis(s, { type: 'endWeek' });
    }
    expect(s.outcome?.kind).toBe('won');
    expect(s.enemy).toBeLessThan(22000);
  });
  it('men lost or gained through petitions are counted', () => {
    const s = createCrisis('siege');
    s.pending = 'bigsortie';
    dispatchCrisis(s, { type: 'answer', choice: 'lead' });
    expect(s.dead).toBe(45);
    s.pending = 'relief';
    dispatchCrisis(s, { type: 'answer', choice: 'meet' });
    expect(s.joined).toBe(190);
    expect(garrisonShare(s)).toBeCloseTo((1500 - 45 + 190) / (1500 + 190));
  });
  it('walls wear down under the guns and night repairs hold them up', () => {
    const a = createCrisis('siege');
    const b = createCrisis('siege');
    keep(['repairs'])(b);
    for (let i = 0; i < 5; i++) {
      a.pending = b.pending = null;
      stepWeek(a);
      stepWeek(b);
    }
    expect(a.walls).toBeLessThan(60);
    expect(b.walls).toBeGreaterThan(a.walls + 15);
  });
  it('hunger and empty powder kegs weaken the defence in an assault', () => {
    const fed = createCrisis('siege');
    const starved = createCrisis('siege');
    starved.food = 0;
    starved.fuel = 0;
    for (const s of [fed, starved]) {
      s.week = 10;
      s.pending = null;
      stepWeek(s);
    }
    expect(starved.history[0].assault!).toBeGreaterThan(fed.history[0].assault! * 1.4);
  });
});

describe('crisis characters', () => {
  it('every character likes only petitions and answers that exist', async () => {
    const { PEOPLE } = await import('../../src/config/people.cs');
    for (const [cid, people] of Object.entries(PEOPLE)) {
      const sc = CRISES.find((c) => c.id === cid)!;
      expect(sc, cid).toBeTruthy();
      for (const p of people)
        for (const [pid, choices] of Object.entries(p.likes)) {
          const pet = sc.petitions.find((x) => x.id === pid);
          expect(pet, `${cid}.${p.id}.${pid}`).toBeTruthy();
          for (const c of choices) expect(pet!.choices.some((x) => x.id === c), `${cid}.${p.id}.${pid}.${c}`).toBe(true);
        }
    }
  });
});

describe('chronicle', () => {
  it('each turn records the decrees in force and the petition answered before it', () => {
    const s = createCrisis('plague');
    dispatchCrisis(s, { type: 'enact', id: 'burials' });
    dispatchCrisis(s, { type: 'endWeek' });
    dispatchCrisis(s, { type: 'endWeek' });
    expect(s.pending).toBe('merchants');
    dispatchCrisis(s, { type: 'answer', choice: 'refuse' });
    dispatchCrisis(s, { type: 'repeal', id: 'burials' });
    dispatchCrisis(s, { type: 'endWeek' });
    expect(s.history[0].on).toEqual(['burials']);
    expect(s.history[0].answer).toBeUndefined();
    expect(s.history[2].on).toEqual([]);
    expect(s.history[2].answer).toEqual(['merchants', 'refuse']);
  });
});
