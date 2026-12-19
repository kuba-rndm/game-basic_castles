import '@fontsource-variable/fraunces';
import '@fontsource-variable/source-sans-3';
import './scenario.css';
import { BATTLES } from '../config/battles';
import { CRISES } from '../config/crisis';

// Router: no ?play shows the menu; ?play=campaign | crisis:<id> | battle:<id> | tazeni (field campaign) starts a mode.
// Old links with only ?seed= still go straight to the campaign.
const params = new URLSearchParams(location.search);
const play = params.get('play') ?? (params.has('seed') ? 'campaign' : '');
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const hud = document.getElementById('hud')!;
const known = (kind: string) => (kind === 'crisis' ? CRISES : BATTLES).some((x) => x.id === play.slice(kind.length + 1));
if (play !== 'campaign') document.documentElement.classList.add('sc-page', ...((play.startsWith('battle:') && known('battle')) || play === 'tazeni' ? ['sc-battle-page'] : []));

if (play === 'campaign') {
  void import('./campaign').then((m) => m.startCampaign(seed));
} else if (play.startsWith('crisis:') && known('crisis')) {
  void import('./crisis/crisisView').then((m) => m.mountCrisis(hud, play.slice(7), seed));
} else if (play.startsWith('battle:') && known('battle')) {
  void import('./battle/battleView').then((m) => m.mountBattle(hud, play.slice(7), seed));
} else if (play === 'tazeni') {
  void import('./battle/campaignView').then((m) => m.mountCampaign(hud, seed));
} else if (play === 'units') {
  void import('./battle/unitSheet').then((m) => m.mountUnitSheet(hud));
} else {
  void import('./menu').then((m) => m.mountMenu(hud));
}
