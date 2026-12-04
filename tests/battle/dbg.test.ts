import { it } from 'vitest';
import { createBattle, tickBattle, alive, men } from '../../src/sim/battle/battle';
import { battleById } from '../../src/config/battles';
for (const id of ['karlstejn','gaillard','troja']) for (const mode of ['ai','idle']) it(id+mode, () => {
  const s = createBattle(id, 1);
  const pl = battleById(id)!.player;
  while (!s.outcome && s.tick < 7000) tickBattle(s, mode === 'ai' ? { ai: ['atk','def'] } : {});
  console.log(id, mode, 'player', pl, JSON.stringify(s.outcome), s.tick, 'lad', s.ladders.length, 'brk', s.tiles.filter(t => t === 11 || t === 12).length, alive(s).map(q => `${q.side[0]}:${q.name}:${men(q)}${q.routed?'R':''}`).join(' '));
});
