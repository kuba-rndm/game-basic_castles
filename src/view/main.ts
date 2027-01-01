import '@fontsource-variable/fraunces';
import '@fontsource-variable/source-sans-3';
import './scenario.css';
import { BATTLES } from '../config/battles';
import { CRISES } from '../config/crisis';
import type { StoryId } from '../config/tazeni.cs';

// Router: no ?play shows the menu; ?play=campaign | crisis:<id> | battle:<id> (old rules) | boj:<id> (tactics) | vzhled:<look> (trial battles D, E, F), boj:<id>&look=<look> tries another look | tazeni (campaign of three field battles), tazeni:obed | tazeni:rukopis | tazeni:vitraz (its versions with own look and rule) | stare-tazeni (the same on the old rules, not in the menu) | nahled:<id> (menu picture) starts a mode.
// Old links with only ?seed= still go straight to the campaign.
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const hud = document.getElementById('hud')!;

function open(play: string): void {
  const known = (kind: string) => (kind === 'crisis' ? CRISES : BATTLES).some((x) => x.id === play.slice(kind.length + 1));
  const battle = (play.startsWith('battle:') && known('battle')) || play === 'stare-tazeni';
  document.documentElement.classList.toggle('sc-page', play !== 'campaign');
  document.documentElement.classList.toggle('sc-battle-page', battle);
  if (play === 'campaign') {
    void import('./campaign').then((m) => m.startCampaign(seed));
  } else if (play.startsWith('crisis:') && known('crisis')) {
    void import('./crisis/crisisView').then((m) => m.mountCrisis(hud, play.slice(7), seed));
  } else if (play.startsWith('battle:') && known('battle')) {
    void import('./battle/battleView').then((m) => m.mountBattle(hud, play.slice(7), seed));
  } else if (play.startsWith('boj:') && known('boj')) {
    void import('./tactics/view').then((m) => m.openTactics(hud, play.slice(4), seed, params.get('look') ?? undefined));
  } else if (/^vzhled:(sen|robot|papir)$/.test(play)) {
    void import('./tactics/view').then((m) => m.openTactics(hud, 'karlstejn', seed, play.slice(7)));
  } else if (play.startsWith('nahled:')) {
    void import('./tactics/preview').then(async (m) => hud.replaceChildren(await m.drawTacticsPreview(play.slice(7))));
  } else if (/^tazeni(:(obed|rukopis|vitraz))?$/.test(play)) {
    void import('./tactics/campaign').then((m) => m.openCampaign(hud, seed, (play.slice(7) || undefined) as StoryId | undefined));
  } else if (play === 'stare-tazeni') {
    void import('./battle/campaignView').then((m) => m.mountCampaign(hud, seed));
  } else if (play === 'units') {
    void import('./battle/unitSheet').then((m) => m.mountUnitSheet(hud));
  } else {
    void import('./menu').then((m) => m.mountMenu(hud));
  }
}

open(params.get('play') ?? (params.has('seed') ? 'campaign' : ''));

// Embedded in another page (a preview frame) the address may not carry ?play=, so menu links switch in place.
if (window.self !== window.top) {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="?"]');
    if (!a) return;
    e.preventDefault();
    if (document.querySelector('#game canvas')) return location.reload(); // the city builder does not unmount
    hud.innerHTML = '';
    document.body.classList.remove('sc-page', 'sc-battle-page');
    window.scrollTo(0, 0);
    open(new URLSearchParams(a.getAttribute('href')!.slice(1)).get('play') ?? '');
  });
}
