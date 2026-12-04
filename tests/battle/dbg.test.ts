import { it } from 'vitest';
import { createBattle, tickBattle } from '../../src/sim/battle/battle';
import { BATTLES } from '../../src/config/battles';
for (const b of BATTLES) it(b.id, () => {
  const out: string[] = [];
  for (const mode of ['ai','idle']) for (const seed of [1,2,3]) {
    const s = createBattle(b.id, seed);
    while (!s.outcome && s.tick < 7000) tickBattle(s, mode === 'ai' ? { ai: ['atk','def'] } : {});
    out.push(`${mode}${seed}:${s.outcome!.winner}@${s.tick}`);
  }
  console.log('R', b.id.padEnd(13), b.player, out.join(' '));
});
