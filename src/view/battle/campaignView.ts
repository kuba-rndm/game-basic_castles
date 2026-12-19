// Field campaign ("Tažení"): the battles in CAMPAIGN one after another in the same page. Survivors (men left,
// veteran kills) and gold carry over through nextCarry; between battles a short screen sums up the last one.
// Kept in memory only: a reload starts the campaign again (saving is out of scope for this project).

import { BATTLE } from '../../config/balance';
import { battleById, CAMPAIGN } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { nextCarry, type BattleState, type Carry, type CarrySquad } from '../../sim/battle/battle';
import { mountBattle } from './battleView';

export function mountCampaign(root: HTMLElement, seed: number): void {
  const C = BT.ui.campaign;
  let step = 0;
  /** What the current battle started with (kept for a retry after a loss). */
  let carry: Carry | undefined;

  function play(): void {
    const id = CAMPAIGN[step];
    mountBattle(root, id, seed + step, {
      carry,
      step: step + 1,
      of: CAMPAIGN.length,
      onWin: (s, title, fallen) => between(s, title, fallen),
      onRetry: play,
    });
  }

  function armyList(army: CarrySquad[], title: (n: string) => string): string {
    if (!army.length) return `<p class="sc-hist">${C.none}</p>`;
    const rows = army
      .map((q) => {
        const full = BATTLE.units[q.kind].men;
        const lvl = BATTLE.vetXp.filter((t) => q.xp >= t).length;
        const extra = [`${q.men} z ${BT.ui.men(full)}`, lvl ? C.vet(lvl) : ''].filter(Boolean).join(' · ');
        return `<li><b>${title(q.name)}</b> <small>${extra}</small></li>`;
      })
      .join('');
    return `<ul class="sc-carmy">${rows}</ul>`;
  }

  function between(s: BattleState, title: (n: string) => string, fallen: string[]): void {
    const T = BT.battles[CAMPAIGN[step]];
    const next = nextCarry(s);
    const last = step === CAMPAIGN.length - 1;
    const modal = root.querySelector('[data-k="modal"]') as HTMLElement;
    modal.hidden = false;
    modal.innerHTML = last
      ? `<div class="sc-mcard"><div class="sc-plabel">${C.name}</div><h2>${C.endTitle}</h2><p><b>${C.endText}</b></p>
          <h3>${C.endArmy}</h3>${armyList(next.army, title)}
          <div class="sc-mbtns"><a class="sc-play" href="?play=tazeni">${C.again}</a><a class="sc-btn" href="?">${BT.ui.menu}</a></div></div>`
      : `<div class="sc-mcard"><div class="sc-plabel">${C.step(step + 1, CAMPAIGN.length)}</div><h2>${C.won}</h2><p><b>${T.win}</b></p>
          <h3>${C.survivors}</h3>${armyList(next.army, title)}
          <h3>${C.fallen}</h3><p class="sc-hist">${fallen.length ? fallen.join(', ') : C.none}</p>
          <p>${C.gold(s.gold ?? 0, BATTLE.campaignReward)}</p>
          <p class="sc-hist">${C.nextUp(BT.battles[CAMPAIGN[step + 1]].name, battleById(CAMPAIGN[step + 1])!.player === 'atk')}</p>
          <div class="sc-mbtns"><button data-cgo="1" class="sc-primary">${C.next}</button><a class="sc-btn" href="?">${BT.ui.menu}</a></div></div>`;
    modal.querySelector('[data-cgo]')?.addEventListener('click', () => {
      carry = next;
      step++;
      play();
    });
  }

  play();
}
