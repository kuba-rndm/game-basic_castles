// In-game text (Czech) for battle mode. Code refers to keys only.

import type { ScenarioTag } from './scenarios.cs';
import type { UnitKind } from './battles';

export interface BattleText {
  name: string;
  place: string;
  tag: ScenarioTag;
  intro: string;
  goal: string;
  units: Record<string, string>;
  /** Toast per scenario event (index in BattleScenario.events). */
  events: string[];
  win: string;
  lose: string;
  history: string;
}

export const BT = {
  ui: {
    youAttack: 'útočíš',
    youDefend: 'bráníš',
    realtime: 'Reálný čas',
    turns: 'Tahy',
    pause: 'Pauza',
    play: 'Hrát',
    nextTurn: 'Další kolo',
    turnRunning: 'Kolo běží…',
    start: 'Do boje',
    timeLeft: 'Zbývá',
    capture: 'Vlajka',
    men: (n: number) => `${n} mužů`,
    morale: 'Morálka',
    routed: 'prchá',
    help: 'Ťukni na svůj oddíl, pak na místo (jdi) nebo na nepřítele (útoč). Beranidlo pošli na bránu, žebříky na hradbu.',
    helpShort: 'Vyber oddíl a ťukni, kam má jít.',
    orders: { hold: 'stojí', move: 'jde', attack: 'útočí', siege: 'ostřeluje', ladder: 'staví žebříky' } as Record<string, string>,
    hold: 'Stůj',
    won: 'Vítězství',
    lost: 'Porážka',
    reason: {
      flag: 'Vlajka padla do rukou útočníků.',
      routed: 'Nepřítel se rozprchl.',
      time: 'Obránci vydrželi.',
    } as Record<string, string>,
    really: 'Jak to bylo doopravdy',
    again: 'Hrát znovu',
    menu: 'Menu',
    clock: (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`,
  },
  kind: {
    infantry: 'pěchota',
    militia: 'domobrana',
    knights: 'jízda',
    archers: 'střelci',
    gunners: 'mušketýři',
    ladders: 'žebříky',
    ram: 'beranidlo',
    catapult: 'prak',
    cannon: 'děla',
  } as Record<UnitKind, string>,
  battles: {
    brno: {
      name: 'Obrana Brna',
      place: 'Brno, léto 1645',
      tag: 'history',
      intro: 'Švédská armáda generála Torstenssona obléhá Brno už třetí měsíc. Ve městě je pár set vojáků plukovníka de Souches a ozbrojení měšťané se studenty. Děla bijí do hradeb a pěchota se chystá k útoku.',
      goal: 'Vydrž do poledne. Nepusť Švédy k vlajce na náměstí.',
      units: {
        musketeers: 'Mušketýři de Souches',
        musketeers2: 'Mušketýři od Petrova',
        musketeers3: 'Mušketýři u brány',
        garrison: 'Císařská posádka',
        garrison2: 'Dragouni z hradu',
        burghers: 'Ozbrojení měšťané',
        students: 'Studenti',
        guns: 'Švédská děla',
        guns2: 'Švédská děla',
        swedeShot: 'Švédští mušketýři',
        swedeFoot: 'Švédská pěchota',
        swedeFoot2: 'Švédská pěchota',
        swedeFoot3: 'Švédští granátníci',
        swedeLadders: 'Útočníci se žebříky',
        swedeLadders2: 'Útočníci se žebříky',
        swedeHorse: 'Švédští jezdci',
      },
      events: ['Z Petrova se ozval zvon. Podle pověsti zvoník odbil poledne už v jedenáct.'],
      win: 'Švédové odtáhli. Brno se ubránilo.',
      lose: 'Švédové jsou na náměstí. Město padlo.',
      history: 'Brno obléhali Švédové od 3. května do 23. srpna 1645, 112 dní. Torstensson měl 18 až 28 tisíc mužů, obránců bylo asi 1500: 430 až 500 vojáků plukovníka de Souches a asi tisíc ozbrojených měšťanů a studentů. Poslední útok 15. srpna obránci odrazili a Švédové odtáhli. Dodnes odbíjí Petrov poledne v jedenáct; příběh o zvoníkově lsti je ale jen pověst.',
    },
    torquilstone: {
      name: 'Hrad Torquilstone',
      place: 'Anglie, 12. století, podle románu Ivanhoe',
      tag: 'book',
      intro: 'Normanský baron Front-de-Boeuf drží na svém hradě zajatce: Sasa Cedrica, lady Rowenu i zraněného Ivanhoea. Před hradem se sešli zbojníci lučištníka Locksleyho, Cedricovi Sasové a tajemný Černý rytíř.',
      goal: 'Prolom bránu nebo vylez na hradby a obsaď nádvoří u vlajky. Máš osm minut.',
      units: {
        yeomen: 'Locksleyho lučištníci',
        yeomen2: 'Zbojníci s luky',
        blackKnight: 'Černý rytíř',
        ram: 'Beranidlo',
        saxons: 'Cedricovi Sasové',
        outlaws: 'Zbojníci se žebříky',
        crossbows: 'Kušiníci',
        crossbows2: 'Kušiníci',
        crossbows3: 'Kušiníci na věži',
        menAtArms: 'Zbrojnoši Front-de-Boeufa',
        templars: 'Templáři Bois-Guilberta',
        servants: 'Hradní čeleď',
        bracy: 'Družina De Bracyho',
      },
      events: ['Ulrika, poslední Saska z hradu, zapálila sklepy. Hrad hoří a obránci propadají panice!'],
      win: 'Hrad padl, zajatci jsou volní.',
      lose: 'Hradby vydržely. Zajatci zůstávají v podzemí.',
      history: 'Torquilstone je vymyšlený hrad z románu Waltera Scotta Ivanhoe (1819), dnes volného díla. V knize hrad obléhají Locksley se zbojníky, Černý rytíř (převlečený král Richard) a Cedric. Černý rytíř vyrazí branku a uvnitř hrad zapálí Ulrika. Front-de-Boeuf zahyne v plamenech a hrad lehne popelem (kapitoly 31 a 32).',
    },
  } as Record<string, BattleText>,
};
