import { describe, expect, it } from 'vitest';
import { CITY_MAPS, MAP_H, MAP_W, MAP_WALL } from '../../src/config/citymap';
import { CM } from '../../src/config/citymap.cs';
import { CRISES } from '../../src/config/crisis';
import { createCrisis, dispatchCrisis } from '../../src/sim/crisis/crisis';
import { districtLoad, districtWeights, pour, townLoad } from '../../src/sim/crisis/districts';

const total = (s: ReturnType<typeof createCrisis>, k: 'hit' | 'lost') => Object.values(districtLoad(s)).reduce((a, d) => a + d[k] * d.weight, 0);

describe('city map: quarters', () => {
  it('every crisis has a map with named quarters inside the board', () => {
    for (const sc of CRISES) {
      const def = CITY_MAPS[sc.id];
      expect(def, sc.id).toBeDefined();
      expect(districtWeights(def.districts).reduce((a, b) => a + b, 0), sc.id).toBeCloseTo(1, 6);
      expect(CM.legend[sc.id], sc.id).toBeDefined();
      for (const d of def.districts) {
        expect(CM.districts[sc.id][d.id]?.name, `${sc.id}.${d.id}`).toBeTruthy();
        expect(d.x >= 0 && d.y >= 0 && d.x + d.w <= MAP_W && d.y + d.h <= MAP_H, `${sc.id}.${d.id} on board`).toBe(true);
        const inside = d.x > MAP_WALL.x0 && d.y > MAP_WALL.y0 && d.x + d.w < MAP_WALL.x1 && d.y + d.h < MAP_WALL.y1;
        expect(inside, `${sc.id}.${d.id} wall`).toBe(!d.outside);
      }
      expect(Object.keys(CM.districts[sc.id]).sort(), sc.id).toEqual(def.districts.map((d) => d.id).sort());
      // Quarters do not overlap.
      for (const a of def.districts) for (const b of def.districts) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${sc.id}: ${a.id} x ${b.id}`).toBe(false);
    }
  });

  it('pour keeps the total, respects the caps and fills the strongest pull first', () => {
    const out = pour(0.5, [0.2, 0.3, 0.5], [1, 0.5, 0.25]);
    expect(out.reduce((a, b) => a + b, 0)).toBeCloseTo(0.5, 9);
    expect(out[0]).toBeLessThanOrEqual(0.2 + 1e-9);
    expect(out[0] / 0.2).toBeGreaterThan(out[1] / 0.3);
    expect(out[1] / 0.3).toBeGreaterThan(out[2] / 0.5);
    expect(pour(2, [0.2, 0.3, 0.5], [1, 1, 1])).toEqual([0.2, 0.3, 0.5]);
    expect(pour(0, [0.5, 0.5], [1, 1])).toEqual([0, 0]);
  });

  it('the quarters always add up to the town-wide numbers, all the way through every crisis', () => {
    for (const sc of CRISES) {
      const s = createCrisis(sc.id, 3);
      let peak = 0;
      for (let i = 0; i < sc.weeks && !s.outcome; i++) {
        if (s.pending) dispatchCrisis(s, { type: 'answer', choice: sc.petitions.find((p) => p.id === s.pending)!.choices[0].id });
        dispatchCrisis(s, { type: 'endWeek' });
        const town = townLoad(s);
        peak = Math.max(peak, town.hit + town.lost);
        expect(total(s, 'hit'), `${sc.id} hit week ${s.week}`).toBeCloseTo(town.hit, 6);
        expect(total(s, 'lost'), `${sc.id} lost week ${s.week}`).toBeCloseTo(town.lost, 6);
        for (const d of Object.values(districtLoad(s))) expect(d.hit + d.lost, sc.id).toBeLessThanOrEqual(1 + 1e-6);
      }
      // A ruler who does nothing must see the trouble on the map.
      expect(peak, `${sc.id} shows something`).toBeGreaterThan(0.01);
    }
  });

  it('trouble starts where the map says: the fire in the middle of the town, the guns on Spilberk', () => {
    const fire = districtLoad(createCrisis('fire'));
    expect(fire.middle.hit).toBeGreaterThan(fire.upper.hit);
    expect(fire.upper.hit).toBeGreaterThan(fire.riverside.hit);
    const siege = districtLoad(createCrisis('siege'));
    expect(siege.spilberk.hit).toBeGreaterThan(siege.west.hit);
    expect(siege.west.hit).toBeGreaterThan(siege.east.hit);
    expect(districtLoad(createCrisis('plague')).merchants.hit).toBe(0);
  });

  it('is a pure view: the same state gives the same map and the state is not touched', () => {
    const s = createCrisis('fire', 5);
    dispatchCrisis(s, { type: 'answer', choice: CRISES.find((c) => c.id === 'fire')!.petitions.find((p) => p.id === s.pending)?.choices[0].id ?? '' });
    dispatchCrisis(s, { type: 'endWeek' });
    const before = JSON.stringify(s);
    expect(districtLoad(s)).toEqual(districtLoad(s));
    expect(JSON.stringify(s)).toBe(before);
  });
});
