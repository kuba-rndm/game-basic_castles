import { it } from 'vitest';
import { createBattle, tickBattle, alive, men } from '../../src/sim/battle/battle';
for (const id of ['brno','torquilstone']) it('bdebug '+id, () => {
  const s = createBattle(id, 1);
  while (!s.outcome && s.tick < 6000) {
    tickBattle(s, { ai: ['atk', 'def'] });
    if (s.tick % 300 === 0) console.log(id, s.tick, 'lad', s.ladders.length, 'brk', s.tiles.filter(t => t === 11 || t === 12).length, 'cap', s.capture, '|', alive(s).map(q => `${q.side[0]}:${q.name}@${q.x.toFixed(0)},${q.y.toFixed(0)} ${q.order.t} m${men(q)}${q.routed?'R':''}`).join(' | '));
  }
  console.log(id, 'END', JSON.stringify(s.outcome), s.tick);
});
