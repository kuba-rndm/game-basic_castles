// Tactics mode: the original battle maps (battles.ts) with armies, engines and supplies for the new rules.
import type { TacKind, TacScenario, TacSquadSpec, WorkName } from '../sim/tactics/types';
import { BATTLES } from './battles';

interface Extra {
  /** Squads of the old battle that change their kind (by name). */
  kinds?: Record<string, TacKind>;
  /** Squads added to the old army. */
  add?: TacSquadSpec[];
  drop?: string[];
  /** Men of the enemy squads, times this. */
  foe?: number;
  gold?: number;
  buy?: TacKind[];
  works?: WorkName[];
  timeLimit?: number;
  stormAfter?: number;
}

const WALL: TacKind[] = ['archers', 'crossbows', 'infantry', 'spearmen', 'swords', 'ballista', 'cauldron'];
const SIEGE: TacKind[] = ['infantry', 'swords', 'archers', 'crossbows', 'ladders', 'ram', 'catapult', 'tower'];

const EXTRA: Record<string, Extra> = {
  brno: { gold: 200, buy: ['gunners', 'infantry', 'spearmen', 'cannon', 'ballista', 'cauldron'] },
  torquilstone: { gold: 200, buy: SIEGE },
  karlstejn: { gold: 200, buy: WALL, foe: 1.1, stormAfter: 900 },
  gaillard: { gold: 300, buy: SIEGE },
  troja: { gold: 120, buy: ['infantry', 'spearmen', 'archers', 'ladders'], works: [] },
  orleans: { gold: 220, buy: SIEGE },
  alesia: { gold: 220, buy: ['infantry', 'spearmen', 'archers', 'ballista'] },
  konstantinopol: { foe: 1.18, gold: 220, buy: WALL, add: [{ side: 'atk', kind: 'tower', name: 'tower', x: 32, y: 1 }] },
  vitkov: { gold: 130, buy: ['militia', 'spearmen', 'crossbows'] },
  field: { foe: 0.76 },
  mill: { foe: 0.76 },
  duke: { foe: 0.78 },
};

export const TACTICS_MAPS: TacScenario[] = BATTLES.map((b) => {
  const e = EXTRA[b.id] ?? {};
  const fix = (q: TacSquadSpec): TacSquadSpec => {
    const kind = e.kinds?.[q.name] ?? (/crossbow/i.test(q.name) ? 'crossbows' : q.kind);
    const men = e.foe && q.side !== b.player ? Math.round((q.men ?? 28) * e.foe) : q.men;
    return { ...q, kind, men };
  };
  const field = !!b.muster;
  return {
    id: b.id,
    player: b.player,
    map: b.map,
    squads: [...b.squads.filter((q) => !e.drop?.includes(q.name)).map(fix), ...(e.add ?? [])],
    events: b.events.map((v) => (v.kind === 'spawn' ? { ...v, squads: v.squads.map((q) => fix(q)) as typeof v.squads } : v)),
    timeLimit: e.timeLimit ?? b.timeLimit,
    stormAfter: e.stormAfter ?? b.stormAfter,
    asleep: b.asleep,
    night: b.night,
    wood: b.wood,
    tents: b.tents,
    look: b.look ?? { atk: 'medieval', def: 'medieval' },
    season: b.season ?? 1,
    clock: b.clock,
    supply: {
      gold: e.gold ?? (b.muster ? b.muster.budget : 0),
      kinds: e.buy ?? (b.muster ? b.muster.kinds : []),
      works: e.works ?? (b.player === 'def' ? ['stakes', 'pits'] : []),
    },
    field,
  };
});

export const tacticsById = (id: string): TacScenario | undefined => TACTICS_MAPS.find((m) => m.id === id);
