import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/config/missions';
import { T } from '../../src/config/terrain';
import { totals } from '../../src/sim/logistics';
import { startCenter } from '../../src/sim/mapgen';
import { currentMission, objectiveProgress } from '../../src/sim/systems/missions';
import { build, flatSim, paint, rich } from './helpers';

const C = startCenter(64);

describe('intro missions', () => {
  it('mission 1 completes after a woodcutter brings 20 wood and pays its reward', () => {
    const sim = flatSim();
    rich(sim);
    expect(currentMission(sim)?.id).toBe('wood');
    paint(sim, T.forest, C.x - 13, C.y - 2, 2, 5);
    build(sim, 'woodcutter', C.x - 10, C.y - 1);
    const stone = totals(sim.state).stone!;
    sim.run(200);
    expect(sim.state.missions.index).toBe(0);
    sim.run(3000);
    expect(sim.state.missions.completed).toEqual(['wood']);
    expect(totals(sim.state).stone).toBe(stone + MISSIONS[0].reward.stone!);
    expect(currentMission(sim)?.id).toBe('food');
  });

  it('mission 2 counts food kinds, housing and people, then all missions are done', () => {
    const sim = flatSim();
    rich(sim);
    sim.state.missions.index = 1;
    const m = currentMission(sim)!;
    expect(objectiveProgress(sim, m.objectives[1])).toEqual({ have: 1, need: 2 });
    paint(sim, T.forest, C.x - 14, C.y + 3, 3, 3);
    build(sim, 'hunter_lodge', C.x - 9, C.y + 4);
    build(sim, 'hovel', C.x + 8, C.y + 2);
    sim.state.popularity.value = 90;
    sim.run(4000);
    expect(sim.state.missions.completed).toEqual(['food']);
    expect(currentMission(sim)).toBeNull();
  });

  it('production counts only from the start of the mission', () => {
    const sim = flatSim();
    sim.state.stats.produced.wood = 50;
    sim.state.missions.baseline = { wood: 50 };
    expect(objectiveProgress(sim, { kind: 'produce', res: 'wood', qty: 20 })).toEqual({ have: 0, need: 20 });
  });
});
