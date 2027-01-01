// Campaign ("Tažení"): the battles in CAMPAIGN one after another on the same page, with a short screen between
// them. Kept in memory only: a reload starts it again.
import { TACTICS as K } from '../../config/balance';
import { CAMPAIGN } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { TT } from '../../config/tactics.cs';
import { STORY, storyKind, type StoryId } from '../../config/tazeni.cs';
import { campaignScenario, fallen, nextCarry, vetLevel } from '../../sim/tactics/campaign';
import type { Carry, TacKind, TacState } from '../../sim/tactics/types';
import { openTactics } from './view';

export function openCampaign(root: HTMLElement, seed: number, story?: StoryId): void {
  const C = TT.campaign;
  const V = story && STORY[story];
  const nameOf = (k: TacKind) => (V && storyKind(V, k, true)) ?? TT.kind[k].name;
  const text = (i: number) => V?.battles[CAMPAIGN[i]] ?? BT.battles[CAMPAIGN[i]];
  const stars = (xp: number) => '★'.repeat(vetLevel(xp));

  const army = (c: Carry): string =>
    `<dl>${c.army.map((q) => `<dt>${nameOf(q.kind)} ${stars(q.xp)}</dt><dd>${C.of(q.men, K.units[q.kind].men)}</dd>`).join('')}</dl>`;

  function play(step: number, carry?: Carry): void {
    void openTactics(root, CAMPAIGN[step], seed + step, story, {
      sc: campaignScenario(step, V?.twist),
      story: V,
      carry,
      label: C.step(step + 1, CAMPAIGN.length),
      note: carry ? C.carried(carry.army.length, carry.gold) : C.first,
      lost: C.lost,
      next: C.next,
      retry: C.retry,
      onWin: (s, modal) => between(step, s, modal),
    });
  }

  function between(step: number, s: TacState, modal: HTMLElement): void {
    const next = nextCarry(s);
    const names = fallen(s).map((q) => V ? nameOf(q.kind) : TT.kind[q.kind].name.toLowerCase());
    const gone = [...new Set(names)].map((n) => { const k = names.filter((x) => x === n).length; return k > 1 ? `${k}× ${n}` : n; }).join(', ');
    const last = step === CAMPAIGN.length - 1;
    modal.innerHTML = last
      ? `<div class="tac-card end win"><small>${V?.name ?? BT.ui.campaign.name}</small><h1>${C.won}</h1><p>${V?.won ?? C.wonText}</p>
          <p class="tip">${C.home}</p>${army(next)}
          <div class="tac-bts"><button class="tac-go" data-c="0">${C.again}</button><a class="tac-b" href="?">${TT.end.menu}</a></div></div>`
      : `<div class="tac-card end win"><small>${C.step(step + 1, CAMPAIGN.length)}</small><h1>${C.between}</h1><p>${text(step).win}</p>
          ${army(next)}<p>${C.healed} ${gone ? C.fallen(gone) : ''}</p><p>${C.gold(s.gold, next.gold - s.gold)}</p>
          <p class="tip">${C.nextUp(text(step + 1).name, campaignScenario(step + 1).player === 'atk')}</p>
          <div class="tac-bts"><button class="tac-go" data-c="1">${C.march}</button><a class="tac-b" href="?">${TT.end.menu}</a></div></div>`;
    modal.querySelector('.tac-card')!.scrollTop = 0;
    modal.querySelector('[data-c]')!.addEventListener('click', () => { if (last) play(0); else play(step + 1, next); });
  }

  play(0);
}
