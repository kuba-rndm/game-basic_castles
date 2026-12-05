import { it } from 'vitest';
import { createBattle, tickBattle, dispatchBattle, alive } from '../../src/sim/battle/battle';
it('troja once', () => {
  const out: string[] = [];
  for (const seed of [1,2,3]) {
    const s = createBattle('troja', seed);
    const o = Object.values(s.squads).find(q => q.name === 'odysseus')!;
    dispatchBattle(s, { type: 'order', id: o.id, order: { t: 'open', tile: 13*36+18 } });
    let sent = false;
    while (!s.outcome && s.tick < 4000) { tickBattle(s); if (!sent && s.opened.length) { sent = true; for (const q of alive(s, 'atk')) dispatchBattle(s, { type: 'order', id: q.id, order: { t: 'move', x: s.flag.x + 1, y: s.flag.y } }); } }
    out.push(`${s.outcome!.winner}/${s.outcome!.reason}@${s.tick}`);
  }
  console.log('T', out.join(' '));
});
