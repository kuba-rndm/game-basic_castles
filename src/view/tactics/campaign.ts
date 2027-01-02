// Campaign ("Tažení"): the battles in CAMPAIGN one after another on the same page, with a short screen between
// them. Kept in memory only: a reload starts it again.
import { TACTICS as K } from '../../config/balance';
import { CAMPAIGN } from '../../config/battles';
import { BT } from '../../config/battles.cs';
import { TT } from '../../config/tactics.cs';
import { STORY, storyKind, type StoryId } from '../../config/tazeni.cs';
import { applyBoon, campaignScenario, fallen, medalOf, nextCarry, vetLevel } from '../../sim/tactics/campaign';
import type { Boon, Carry, TacKind, TacState } from '../../sim/tactics/types';
import { saveBest } from '../best';
import { openTactics } from './view';

export function openCampaign(root: HTMLElement, seed: number, story?: StoryId): void {
  const C = TT.campaign;
  const V = story && STORY[story];
  const nameOf = (k: TacKind) => (V && storyKind(V, k, true)) ?? TT.kind[k].name;
  const text = (i: number) => V?.battles[CAMPAIGN[i]] ?? BT.battles[CAMPAIGN[i]];
  const stars = (xp: number) => '★'.repeat(vetLevel(xp));

  const army = (c: Carry): string =>
    `<dl class="army">${c.army.map((q) => `<dt>${nameOf(q.kind)} ${stars(q.xp)}</dt><dd>${q.men}/${K.units[q.kind].men}</dd>`).join('')}</dl>`;

  let [lost, all] = [0, 0];

  function play(step: number, carry?: Carry, boon?: Boon): void {
    if (!step) lost = all = 0;
    void openTactics(root, CAMPAIGN[step], seed + step, story, {
      sc: campaignScenario(step, V?.twist, boon),
      story: V,
      carry,
      label: C.step(step + 1, CAMPAIGN.length),
      note: carry ? C.carried(carry.army.length, carry.gold) : C.first,
      advice: campaignScenario(step).player === 'atk' ? C.advice : '',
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
    lost += s.lost[s.player];
    all += s.squads.filter((q) => q.side === s.player).reduce((a, q) => a + q.men0, 0);
    const last = step === CAMPAIGN.length - 1;
    const medal = medalOf(lost, all);
    const best = last && saveBest(story ? `tazeni:${story}` : 'tazeni', medal);
    modal.innerHTML = last
      ? `<div class="tac-card end win"><small>${V?.name ?? BT.ui.campaign.name}</small><h1>${C.won}</h1><p>${V?.won ?? C.wonText}</p>
          <p class="medal ${medal}"><i></i><b>${TT.medal[medal]}</b> ${best ? TT.medalBest : ''} ${TT.medalNext[medal]}</p>
          <p class="tip">${C.home}</p>${army(next)}
          <div class="tac-bts"><button class="tac-go" data-c="0">${C.again}</button><a class="tac-b" href="?">${TT.end.menu}</a></div></div>`
      : `<div class="tac-card end win"><small>${C.step(step + 1, CAMPAIGN.length)}</small><h1>${C.between}</h1><p>${text(step).win}</p>
          ${army(next)}<p>${C.healed} ${gone ? C.fallen(gone) : ''} ${C.gold(s.gold, next.gold - s.gold)}</p>
          <p class="tip">${C.nextUp(text(step + 1).name, campaignScenario(step + 1).player === 'atk')}</p>
          <p class="goal">${C.choose}</p>
          <div class="tac-boons">${K.boons.offer[step].map((b) => `<button data-boon="${b}"><b>${b === 'recruit' && V ? nameOf('swords') : C.boon[b as Boon].name}</b><span>${C.boon[b as Boon].does}</span></button>`).join('')}</div>
          <div class="tac-bts"><button class="tac-go" data-c="1" disabled>${C.march}</button><a class="tac-b" href="?">${TT.end.menu}</a></div></div>`;
    modal.querySelector('.tac-card')!.scrollTop = 0;
    const go = modal.querySelector<HTMLButtonElement>('[data-c]')!;
    let pick: Boon | undefined;
    const list = [...modal.querySelectorAll<HTMLElement>('[data-boon]')];
    for (const b of list) b.addEventListener('click', () => { pick = b.dataset.boon as Boon; go.disabled = false; for (const v of list) v.setAttribute('aria-pressed', String(v === b)); });
    go.addEventListener('click', () => { if (last) play(0); else if (pick) play(step + 1, applyBoon(next, pick), pick); });
  }

  play(0);
}
