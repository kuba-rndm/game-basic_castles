// The best results of the player, kept in this browser only: one medal for each battle and campaign, and whether
// the first battle was already explained. Nothing else is saved; a battle or a campaign always starts from the beginning.
import type { Medal } from '../sim/tactics/campaign';

const KEY = 'hrad:medaile';
const ORDER: Medal[] = ['bronze', 'silver', 'gold'];
const read = (): Record<string, Medal> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Medal>; } catch { return {}; }
};
export const bestOf = (id: string): Medal | undefined => read()[id];

/** Keeps the better of the two; true when this is a new best. */
export function saveBest(id: string, medal: Medal): boolean {
  const all = read();
  if (all[id] && ORDER.indexOf(all[id]) >= ORDER.indexOf(medal)) return false;
  try { localStorage.setItem(KEY, JSON.stringify({ ...all, [id]: medal })); } catch { /* private window: no memory */ }
  return true;
}

export const taught = (): boolean => { try { return localStorage.getItem('hrad:poucen') === '1'; } catch { return false; } };
export const setTaught = (): void => { try { localStorage.setItem('hrad:poucen', '1'); } catch { /* private window */ } };
