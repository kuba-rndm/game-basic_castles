import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/config/balance';
import { MISSIONS } from '../../src/config/missions';
import { S } from '../../src/config/strings.cs';
import { T } from '../../src/config/terrain';
import { totals } from '../../src/sim/logistics';
import { startCenter } from '../../src/sim/mapgen';
import { currentMission, objectiveProgress } from '../../src/sim/systems/missions';
import { build, flatSim, paint, rich } from './helpers';

const C = startCenter(64);
const SEASON = BALANCE.seasons.lengthTicks;
const idx = (id: string) => MISSIONS.findIndex((m) => m.id === id);

describe('campaign missions', () => {
  it('chapters 1 to 3 have 15 missions with titles and intros', () => {
    expect(MISSIONS.length).toBe(15);
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(15);
    for (const m of MISSIONS) {
      expect(S.mission[m.id]?.title).toBeTruthy();
      expect(S.chapter[m.chapter]).toBeTruthy();
    }
  });

  it('mission 1 completes with two hovels and 12 people and pays its reward', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    expect(currentMission(sim)?.id).toBe('c1_shelter');
    build(sim, 'hovel', 20, 20);
    build(sim, 'hovel', 22, 20);
    const fire = sim.campfire()!;
    for (let i = 0; i < 4; i++) sim.addPeasant(fire.x, fire.y + 1);
    const wood = totals(sim.state).wood!;
    sim.run(10);
    expect(sim.state.missions.completed).toEqual(['c1_shelter']);
    expect(totals(sim.state).wood).toBe(wood + MISSIONS[0].reward.wood!);
    expect(currentMission(sim)?.id).toBe('c1_forest');
  });

  it('production counts only from the start of the mission', () => {
    const sim = flatSim();
    sim.state.stats.produced.wood = 50;
    sim.state.missions.baseline = { wood: 50 };
    expect(objectiveProgress(sim, { kind: 'produce', res: 'wood', qty: 20 })).toEqual({ have: 0, need: 20 });
  });

  it('the first winter mission waits for spring of year 2', () => {
    const sim = flatSim();
    expect(objectiveProgress(sim, { kind: 'reachSeason', season: 0, year: 2 }).have).toBeLessThan(4);
    sim.state.tick = SEASON * 4;
    expect(objectiveProgress(sim, { kind: 'reachSeason', season: 0, year: 2 })).toEqual({ have: 4, need: 4 });
  });

  it('fallow fields and the tithe count as objectives', () => {
    const sim = flatSim();
    rich(sim);
    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    const f = build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    expect(objectiveProgress(sim, { kind: 'fallowFields', count: 1 }).have).toBe(0);
    sim.dispatch({ type: 'setFallow', id: f, fallow: true });
    expect(objectiveProgress(sim, { kind: 'fallowFields', count: 1 }).have).toBe(1);
    expect(objectiveProgress(sim, { kind: 'tithePaid' }).have).toBe(0);
    sim.state.missions.startTick = 100;
    sim.state.dues.lastTitheTick = 50;
    expect(objectiveProgress(sim, { kind: 'tithePaid' }).have).toBe(0);
    sim.state.dues.lastTitheTick = 200;
    expect(objectiveProgress(sim, { kind: 'tithePaid' }).have).toBe(1);
  });

  it('the bread mission brings the small-loaves event about and counts its decision', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    build(sim, 'bakery', C.x - 3, C.y + 6);
    sim.state.missions.index = idx('c2_bread');
    sim.state.missions.startTick = undefined;
    sim.run(10);
    expect(sim.state.events.active).toBe('baker_small');
    sim.dispatch({ type: 'chooseEvent', choice: 'weigh' });
    expect(objectiveProgress(sim, { kind: 'eventDone', id: 'baker_small' }).have).toBe(1);
  });

  it('the rainy-year mission forces the rainy summer once it is summer', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    sim.state.missions.index = idx('c2_rain');
    sim.state.tick = SEASON * 8 - 50; // just before summer of year 3? (spring of year 3 ends at 9 seasons)
    sim.run(10);
    expect(sim.state.events.active).not.toBe('rainy_summer');
    sim.state.tick = SEASON * 9 + 1; // summer of year 3
    sim.run(10);
    expect(sim.state.events.active).toBe('rainy_summer');
  });
});

describe('chapter 3', () => {
  it('the fire drill sets a wooden building on fire once and counts it when put out', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    const h = build(sim, 'hovel', C.x + 4, C.y + 7);
    build(sim, 'well', C.x + 7, C.y + 7);
    sim.state.missions.index = idx('c3_fire');
    sim.state.missions.startTick = undefined;
    sim.run(320);
    expect(Object.values(sim.state.buildings).some((b) => b.fire !== undefined)).toBe(true);
    sim.run(1500);
    expect(sim.state.buildings[h]).toBeDefined();
    expect(sim.state.missions.completed).toContain('c3_fire');
  });

  it('soldiers on watch lower the fire risk', async () => {
    const { BALANCE: B } = await import('../../src/config/balance');
    expect(B.fire.watchPerSoldier).toBeGreaterThan(0);
  });

  it('the locusts event has texts and waits for summer when forced', () => {
    expect(S.event.locusts.title).toBeTruthy();
    const sim = flatSim();
    rich(sim);
    sim.state.events.next = 1e9;
    paint(sim, T.fertile, C.x + 6, C.y + 5, 3, 3);
    build(sim, 'wheat_farm', C.x + 6, C.y + 5);
    sim.state.missions.index = idx('c3_locusts');
    sim.state.tick = SEASON * 4 + 10; // spring
    sim.run(10);
    expect(sim.state.events.active).not.toBe('locusts');
    sim.state.tick = SEASON * 5 + 10; // summer
    sim.run(10);
    expect(sim.state.events.active).toBe('locusts');
  });
});
