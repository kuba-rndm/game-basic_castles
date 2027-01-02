// Advice for the player who does not know what to hire: a balanced army bought for the gold at hand and put into
// a plain order (spears in front, bows behind them, heavy foot in reserve, horse on the wings). Only commands the
// player has too. Open field battles only, where the army is bought.
import { TACTICS as K } from '../../config/balance';
import { tacticsById } from '../../config/tacticsMaps';
import { cx, cy, T } from './map';
import { dispatchTactics, isShooter } from './sim';
import type { Squad, TacState } from './types';

/** Gives back what was bought by hand and hires a whole army again. Squads from the last battle stay. */
export function adviseArmy(s: TacState): boolean {
  const front = K.advice.front[s.id];
  if (s.phase !== 'deploy' || front == null) return false;
  for (const q of s.squads.filter((v) => v.side === s.player && v.bought)) dispatchTactics(s, { c: 'sell', id: q.id });
  const kinds = tacticsById(s.id)!.supply.kinds;
  const mine = () => s.squads.filter((q) => q.side === s.player);
  const have = mine().map((q) => q.kind);
  for (const k of K.advice.army) {
    const i = have.indexOf(k);
    if (i >= 0) have.splice(i, 1);
    else if (kinds.includes(k)) dispatchTactics(s, { c: 'buy', kind: k });
  }
  for (const k of K.advice.rest) while (kinds.includes(k) && mine().length < K.advice.most && dispatchTactics(s, { c: 'buy', kind: k }) === 'ok');
  lineUp(s, mine(), front * T);
  return true;
}

function lineUp(s: TacState, army: Squad[], x: number): void {
  const y = cy(s, s.flag);
  const put = (q: Squad, px: number, py: number) => dispatchTactics(s, { c: 'place', id: q.id, x: px, y: py });
  const row = (list: Squad[], back: number, gap: number) => list.forEach((q, i) => put(q, x - back * T, y + (i - (list.length - 1) / 2) * gap * T));
  const horse = army.filter((q) => q.kind === 'knights');
  const bows = army.filter((q) => isShooter(q.kind));
  const heavy = army.filter((q) => q.kind === 'swords');
  row(army.filter((q) => !horse.includes(q) && !bows.includes(q) && !heavy.includes(q)), 0, 2.2);
  row(bows, 2.3, 2.2);
  row(heavy, 4.3, 2.4);
  horse.forEach((q, i) => put(q, x - 2 * T, y + (i % 2 ? 1 : -1) * (8.5 + Math.floor(i / 2) * 2) * T));
}
