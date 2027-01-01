// The campaign versions: the same three maps told in other worlds, each with its own look and one extra rule
// (src/sim/tactics/twist.ts). In-game text in Czech.
import type { TacKind, TwistName } from '../sim/tactics/types';

export const STORIES = ['obed', 'rukopis', 'vitraz'] as const;
export type StoryId = (typeof STORIES)[number];
type Names = Record<'militia' | 'infantry' | 'spearmen' | 'swords' | 'knights' | 'archers' | 'crossbows', string>;
export interface Story {
  twist: TwistName;
  name: string;
  /** One line for the menu. */
  desc: string;
  /** How the extra rule works: a name and what the player does, for a mouse and for a finger. */
  rule: { name: string; text: string; mouse: string; touch: string; button?: string; hint?: string };
  /** Short word over the map when the rule does its work. */
  label?: string;
  battles: Record<'field' | 'mill' | 'duke', { name: string; place: string; intro: string; events: string[]; win: string }>;
  own: Names;
  foe: Names;
  won: string;
  history: string;
}

export const STORY: Record<StoryId, Story> = {
  obed: {
    twist: 'feast',
    name: 'Nedělní oběd',
    desc: 'Knedlíky proti rajčatům na modrotiskovém ubrusu. Kdo vyhraje, ten protivníka sní.',
    rule: {
      name: 'Dojídání',
      text: 'Padlí zůstávají na ubruse jako jídlo. Kdo se v klidu postaví k padlým nepřátelům, sní je a jeho oddíl se zase doplní. Rajčata to umějí taky.',
      mouse: 'Po šarvátce pošli prořídlý oddíl mezi padlé nepřátele a nech ho tam chvíli stát. Jí jen ten, kdo zrovna nebojuje a neběží.',
      touch: 'Po šarvátce pošli prořídlý oddíl mezi padlé nepřátele a nech ho tam chvíli stát. Jí jen ten, kdo zrovna nebojuje a neběží.',
    },
    label: 'mňam',
    battles: {
      field: {
        name: 'Bitva o řízek', place: 'kuchyňský stůl, půl jedné',
        intro: 'Na řízkovém kopci stojí vlajka knedlíkové říše. Přes omáčkovou řeku se valí rajčata a tvrdí, že k řízku patří salát. Řeka má tři brody, špenát je zdrží. Vojsko si najmi teď, za první vlnou přijdou ještě dvě.',
        events: ['Přes prkénko jde druhá vlna rajčat, mají i jízdu na paprikách.', 'Poslední vlna: plechovky v plné zbroji.'],
        win: 'Řízek je zachráněný a rajčata ustupují přes omáčku.',
      },
      mill: {
        name: 'Obrana chlebové vsi', place: 'druhá strana stolu, jedna hodina',
        intro: 'Rajčata si brousí vidličky na chlebovou ves. Most z prkénka drží hlavní cestu, ale omáčka se dá přebrodit i na severu. Kdo udrží ves, má kůrky na celou zimu.',
        events: ['Od severu jdou brodem další rajčata.', 'Z jihovýchodu se kutálejí plechovky s jízdou.'],
        win: 'Ves stojí, drobky jsou zametené. Teď je řada na tobě.',
      },
      duke: {
        name: 'Útok na ubrouskový tábor', place: 'konec stolu, čas na kávu',
        intro: 'Rajčata se opevnila mezi ubrousky na konci stolu. Dokud tam sedí, nikdo nedostane dezert. Tentokrát útočíš ty: přes omáčku vede most a dva brody a ze severu se k nim vrací posila.',
        events: ['Ze severu se vracejí rajčata, co byla pro sůl.'],
        win: 'Rajčata složila ubrousky.',
      },
    },
    own: { militia: 'Knedlíčci', infantry: 'Ořechová pěchota', spearmen: 'Náprstkoví kopiníci', swords: 'Alobalová garda', knights: 'Jízda na rohlících', archers: 'Lusková střelba', crossbows: 'Žaludoví kušiníci' },
    foe: { militia: 'Cherry domobrana', infantry: 'Česneková pěchota', spearmen: 'Struhadloví kopiníci', swords: 'Plechovky', knights: 'Jízda na paprikách', archers: 'Rajčatoví lučištníci', crossbows: 'Česnekoví kušiníci' },
    won: 'Stůl je tvůj. Rajčata podepsala mír a do omáčky půjdou už jen dobrovolně.',
    history: 'Tohle se samozřejmě nestalo. Ubrus je ale podle skutečného modrotisku: vzor se na látku tiskne dřevěnou formou a hmotou, která nepustí barvu, a po obarvení indigem zůstane bílý. Od roku 2018 je modrotisk na seznamu nehmotného dědictví UNESCO, společně za Česko, Slovensko, Rakousko, Maďarsko a Německo.',
  },
  rukopis: {
    twist: 'ink',
    name: 'Okraj rukopisu',
    desc: 'Zajíci proti rytířům na šnecích na okraji staré knihy. Ty držíš pero a můžeš do bitvy kreslit.',
    rule: {
      name: 'Pero',
      text: 'Za boje můžeš do mapy kreslit inkoustem. Na souši vyroste trní: tvoji jím projdou, nepřítel se musí prosekat. Na vodě vznikne most pro všechny. Inkoust po půl minutě vybledne a kalamář se plní pomalu.',
      mouse: 'Zapni Pero (tlačítko vpravo dole nebo klávesa Q) a táhni myší. Dokud kreslíš, čas běží pomaleji. Q nebo Esc pero odloží.',
      touch: 'Ťukni na Pero vpravo dole a kresli prstem, dvěma prsty dál posouváš mapu. Dokud kreslíš, čas běží pomaleji. Dalším ťuknutím pero odložíš.',
      button: 'Pero',
      hint: 'Táhni po zemi a vyroste trní, táhni po vodě a vznikne most.',
    },
    battles: {
      field: {
        name: 'Zajíci u tří brodů', place: 'folio 12, levý okraj',
        intro: 'Písař usnul a okraje ožily. Přes modrou řeku lezou šnečí rytíři a chtějí sežrat břečťan na kopci, kde mají zajíci vlajku. Brody jsou tři a zajíců málo. Vojsko si najmi teď, za první vlnou přijdou ještě dvě.',
        events: ['Z vedlejší strany lezou další šneci a lišky s nimi.', 'Poslední vlna: největší ulity z celé knihy.'],
        win: 'Šneci jsou zpátky v ulitách a břečťan se zelená.',
      },
      mill: {
        name: 'Bitva u iniciály', place: 'folio 13, dole',
        intro: 'Šneci obrátili list. Teď míří na vesnici pod velkou iniciálou. Most mají z jedné strany, brod z druhé a umějí přijít i odspodu.',
        events: ['Od severu lezou brodem další šneci.', 'Zprava dole přijíždějí lišky na obrovských šnecích.'],
        win: 'Iniciála se ani nerozmazala. Teď půjdeš ty za nimi.',
      },
      duke: {
        name: 'Útok na šnečí tábor', place: 'folio 14, pravý okraj',
        intro: 'Šneci postavili tábor až na kraji stránky. Ráno se vzbudí písař a co bude nakreslené, to zůstane. Útočíš ty: most je jeden, brody dva, ale s perem si můžeš nakreslit vlastní.',
        events: ['Ze severu se do tábora vracejí šneci s plnými břichy.'],
        win: 'Šneci opustili stránku.',
      },
    },
    own: { militia: 'Zajíci s vidlemi', infantry: 'Zaječí pěchota', spearmen: 'Zaječí kopiníci', swords: 'Zajíci v plné zbroji', knights: 'Zajíci na chrtech', archers: 'Zaječí lučištníci', crossbows: 'Zaječí kušiníci' },
    foe: { militia: 'Hladoví šneci', infantry: 'Šnečí pěchota', spearmen: 'Šnečí kopiníci', swords: 'Šneci v železe', knights: 'Lišky na šnecích', archers: 'Šnečí lučištníci', crossbows: 'Šnečí kušiníci' },
    won: 'Okraje patří zajícům. Písař se ráno probudí, zamžourá a řekne si, že to takhle asi nakreslil sám.',
    history: 'Příběh je vymyšlený, ale zajíci a šneci ne. V okrajích středověkých knih se opravdu objevují rytíři, kteří bojují se šnekem, i ozbrojení zajíci. Proč je tam malíři kreslili, se historici dodnes dohadují.',
  },
  vitraz: {
    twist: 'light',
    name: 'Vitráž',
    desc: 'Noční bitva v kostelním okně. Dovnitř padá jediný paprsek a ty rozhoduješ, na koho posvítí.',
    rule: {
      name: 'Světlo',
      text: 'Oknem padá jeden paprsek a ty s ním hýbeš. Kdo z tvých stojí ve světle, bije víc a neztrácí odvahu. Nepřítel ve světle odvahu ztrácí, až uteče.',
      mouse: 'Zapni Světlo (tlačítko vpravo dole nebo klávesa Q) a klikni, kam má dopadnout. Paprsek se posouvá postupně, tak s ním počítej dopředu.',
      touch: 'Ťukni na Světlo vpravo dole a pak na místo, kam má dopadnout. Paprsek se posouvá postupně, tak s ním počítej dopředu.',
      button: 'Světlo',
      hint: 'Ukaž, kam má paprsek dopadnout.',
    },
    battles: {
      field: {
        name: 'Modré sklo u brodu', place: 'severní okno, první pole',
        intro: 'V noci, když v chrámu nikdo není, se sklo hýbe. Rudí přecházejí přes řeku a chtějí celé okno pro sebe. Modří drží kopec s vlajkou. Brody jsou tři. Vojsko si najmi teď, za první vlnou přijdou ještě dvě.',
        events: ['Přes most jde druhá rudá vlna s jízdou.', 'Poslední vlna: rudá garda v plné zbroji.'],
        win: 'První pole okna svítí modře.',
      },
      mill: {
        name: 'Ves ze skla', place: 'severní okno, druhé pole',
        intro: 'Rudí táhnou na skleněnou ves. Hlavní cesta vede přes most, ale řeka se dá přejít i brodem na severu a z jihu to taky není jisté. Světlo máš jen jedno, tak si vyber.',
        events: ['Od severu jde brodem druhý rudý oddíl.', 'Z jihovýchodu se blíží rudá garda s jízdou.'],
        win: 'Ve vsi se zase svítí. Teď útočíš ty.',
      },
      duke: {
        name: 'Rudý tábor', place: 'severní okno, poslední pole',
        intro: 'Do úsvitu zbývá chvíle a rudí drží poslední pole. Jakmile vyjde slunce, sklo ztuhne tak, jak zrovna stojí. Útočíš ty: přes řeku vede most a dva brody, ze severu jde rudým posila.',
        events: ['Ze severu se do tábora vrací rudá posila.'],
        win: 'Poslední pole zmodralo.',
      },
    },
    own: { militia: 'Modří sedláci', infantry: 'Modrá pěchota', spearmen: 'Modří kopiníci', swords: 'Modrá garda', knights: 'Modří rytíři', archers: 'Modří lučištníci', crossbows: 'Modří kušiníci' },
    foe: { militia: 'Rudí sedláci', infantry: 'Rudá pěchota', spearmen: 'Rudí kopiníci', swords: 'Rudá garda', knights: 'Rudí rytíři', archers: 'Rudí lučištníci', crossbows: 'Rudí kušiníci' },
    won: 'Vyšlo slunce a sklo ztuhlo. Ráno si nikdo ničeho nevšimne, jen to okno je nějak víc modré.',
    history: 'Bitva je vymyšlená, řemeslo ne. Středověká okna se skládala z kousků barevného skla spojených olověnými proužky, těm patří ty tlusté černé linky. Obličeje a záhyby se na sklo malovaly tmavou barvou a vypalovaly v peci.',
  },
};

export const SX = {
  menu: { name: 'Tažení v jiných světech', depth: '3 verze po 3 bitvách', desc: 'Stejné tři mapy, pokaždé jiný svět a jedno pravidlo navíc.', rule: 'Navíc', meta: 'asi 25 min' },
  eats: 'dojídá',
};
export const storyKind = (s: Story, kind: TacKind, own: boolean): string | undefined => (own ? s.own : s.foe)[kind as keyof Names];
