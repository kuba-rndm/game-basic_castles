// Balance sweep over every combination of a crisis's decrees (2^5 = 32), several seeds and petition policies.
// Skipped in `npm test`; run with `SWEEP=1 npx vitest run tests/crisis/sweep.test.ts` (optionally SWEEP=plague); table goes to SWEEP_OUT or the temp folder.
import { appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'vitest';
import { CRISES } from '../../src/config/crisis';
import { choiceAllowed, createCrisis, dispatchCrisis, type CrisisState } from '../../src/sim/crisis/crisis';

const SEEDS = [1, 2, 3, 4, 5];
type Answer = 'first' | 'last' | 'alt';

function play(id: string, ids: string[], seed: number, answer: Answer): CrisisState {
  const s = createCrisis(id, seed);
  const sc = CRISES.find((c) => c.id === id)!;
  let n = 0;
  while (!s.outcome) {
    for (const d of ids) dispatchCrisis(s, { type: 'enact', id: d });
    if (s.pending) {
      const ok = sc.petitions.find((p) => p.id === s.pending)!.choices.filter((c) => choiceAllowed(s, c));
      const pick = answer === 'first' ? ok[0] : answer === 'last' ? ok[ok.length - 1] : ok[n++ % ok.length];
      dispatchCrisis(s, { type: 'answer', choice: pick.id });
    }
    dispatchCrisis(s, { type: 'endWeek' });
  }
  return s;
}

const score = (s: CrisisState) => (s.outcome?.kind === 'won' ? s.outcome.stars : 0);

describe.skipIf(!process.env.SWEEP)('decree sweep', () => {
  for (const sc of CRISES) {
    if (process.env.SWEEP !== '1' && process.env.SWEEP !== sc.id) continue;
    it(sc.id, () => {
      const ids = sc.decrees.map((d) => d.id);
      const rows: { set: string; avg: number; win: number; outcomes: string }[] = [];
      for (let mask = 0; mask < 1 << ids.length; mask++) {
        const set = ids.filter((_, i) => mask & (1 << i));
        const res: CrisisState[] = [];
        for (const seed of SEEDS) for (const a of ['first', 'last', 'alt'] as Answer[]) res.push(play(sc.id, set, seed, a));
        const sum = res.reduce((x, s) => x + score(s), 0);
        const kinds = new Map<string, number>();
        for (const s of res) kinds.set(s.outcome!.kind, (kinds.get(s.outcome!.kind) ?? 0) + 1);
        rows.push({
          set: set.join('+') || '(nic)',
          avg: sum / res.length,
          win: res.filter((s) => s.outcome?.kind === 'won').length / res.length,
          outcomes: [...kinds].map(([k, v]) => `${k}:${v}`).join(' '),
        });
      }
      rows.sort((a, b) => b.avg - a.avg);
      const all = rows.find((r) => r.set === ids.join('+'))!;
      const rank = rows.indexOf(all) + 1;
      const lines = rows.map((r) => `${r.avg.toFixed(2).padStart(5)} ${(r.win * 100).toFixed(0).padStart(4)}%  ${r.set}  [${r.outcomes}]`);
      appendFileSync(process.env.SWEEP_OUT ?? join(tmpdir(), 'crisis-sweep.txt'), `\n== ${sc.id}: all-on rank ${rank}/32, avg ${all.avg.toFixed(2)}; sets with avg>=2.5: ${rows.filter((r) => r.avg >= 2.5).length}, winning anything: ${rows.filter((r) => r.win > 0).length}\n${lines.join('\n')}\n`);
    });
  }
});
