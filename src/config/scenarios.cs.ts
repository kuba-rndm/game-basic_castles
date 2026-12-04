// In-game text (Czech) for the scenario menu, crisis mode and battle mode. Code refers to keys only.

export type ScenarioTag = 'history' | 'book' | 'myth' | 'fiction';

export interface CrisisText {
  name: string;
  place: string;
  tag: ScenarioTag;
  intro: string;
  mayor: string;
  decrees: Record<string, { name: string; desc: string }>;
  petitions: Record<string, { title: string; who: string; body: string; choices: Record<string, string>; results: Record<string, string> }>;
  /** What really happened (shown at the end and in the menu). */
  history: string;
}

export const SC = {
  menu: {
    title: 'Hradní hra',
    subtitle: 'Vyber si, jak dlouho a jak zblízka chceš vládnout.',
    campaign: { name: 'Kampaň', desc: 'Postav tvrz od ohniště po městečko. Úkoly, roční období, poddaní nosí zboží.', depth: 'stavění v reálném čase' },
    crisis: { name: 'Krize', desc: 'Vládneš velkému městu a přichází pohroma. Z hradu nevyjdeš: jen zprávy purkmistra a vyhlášky.', depth: 'jen rozhodování, tahy po týdnech' },
    battle: { name: 'Bitvy', desc: 'Uprostřed obléhání s hotovým vojskem. Dobýváš, nebo bráníš hradby.', depth: 'reálný čas s pauzou, nebo tahy' },
    back: 'Zpět',
    menu: 'Menu',
    play: 'Hrát',
    weeks: (n: number) => `${n} týdnů`,
    minutes: (n: number) => `asi ${n} min`,
    tag: { history: 'historické, zjednodušené', book: 'podle knihy', myth: 'mýtus', fiction: 'vymyšlené' } as Record<ScenarioTag, string>,
    soon: 'připravuje se',
  },

  crisis: {
    week: (n: number, total: number) => `Týden ${n} z ${total}`,
    stats: {
      pop: 'Obyvatel',
      sick: 'Nemocných',
      dead: 'Mrtvých',
      fled: 'Uprchlo',
      food: 'Obilí',
      fuel: 'Dříví',
      gold: 'Pokladna',
      order: 'Klid ve městě',
      temp: 'Mráz',
    },
    units: { food: 'vozů', fuel: 'sáhů', gold: 'kop' },
    foodWeeks: (w: number) => (w >= 20 ? 'na dlouho' : w < 1 ? 'došlo' : `na ${Math.floor(w)} týd.`),
    decreesTitle: 'Vyhlášky',
    slots: (n: number, max: number) => `v platnosti ${n} z ${max}`,
    enact: 'Vyhlásit',
    repeal: 'Zrušit',
    inForce: 'platí',
    cost: (c: number) => `${c} kop hned`,
    upkeep: (u: number) => `${u} kop týdně`,
    free: 'zdarma',
    why: {
      slots: 'Víc než tři vyhlášky konšelé neuhlídají. Nejdřív nějakou zruš.',
      gold: 'Na to v pokladně nemáš.',
      excluded: 'Odporuje jiné platné vyhlášce.',
      over: 'Krize skončila.',
    } as Record<string, string>,
    nextWeek: 'Další týden',
    answerFirst: 'Nejdřív rozhodni prosbu.',
    reportTitle: 'Zpráva purkmistra',
    letterOpen: 'Vaše Milosti,',
    petition: 'Prosba',
    chart: 'Vývoj',
    outcome: {
      won: 'Přežili jsme',
      revolt: 'Vzpoura',
      empty: 'Město vymřelo',
      wonBody: (pct: number) => `Ve městě zůstalo ${pct} % původních obyvatel.`,
      revoltBody: 'Lid vtrhl na radnici a konšelé tě vydali. Klid ve městě klesl na nulu.',
      emptyBody: 'Ulice zely prázdnotou. Kdo nezemřel, utekl.',
      stars: ['Těžké vítězství', 'Dobrá vláda', 'Moudrá vláda', 'Kronikáři tě budou chválit'],
      really: 'Jak to bylo doopravdy',
      again: 'Hrát znovu',
    },
    report: {
      calm: ['Ve městě je klid, lidé chodí na trh a do kostela.', 'Měšťané věří, že to zvládneme.'],
      uneasy: ['Na náměstí se šeptá. Lidé se bojí, co přijde.', 'Cechmistři si stěžují, ale zatím poslouchají.'],
      angry: ['Před radnicí se srocuje dav. Někdo hodil kámen do okna.', 'Biřici už do Podskalí nechodí ve dvou, jen v pěti.'],
      sickNone: 'O nemoci ve městě zatím nevíme.',
      sickFew: (n: number) => `V městě je ${n} nemocných. Lazebníci říkají, že jde o mor.`,
      sickMany: (n: number) => `Nemocných je už ${n}. V některých ulicích není dům bez křížku na dveřích.`,
      died: (n: number) => `Tento týden zemřelo ${n} lidí.`,
      noneDied: 'Tento týden nikdo nezemřel.',
      fled: (n: number) => `${n} měšťanů naložilo vozy a odjelo na venkov.`,
      hunger: 'Obilí nestačí, pekaři pečou z otrub a ze žaludů. Lidé hladoví.',
      foodLow: 'Sýpky se vyprazdňují rychleji, než přivezeme nové obilí.',
      cold: 'Dříví došlo. Lidé pálí nábytek a staré lidi ráno nacházíme zmrzlé.',
      mills: 'Řeka zamrzla, mlýnská kola stojí. Obilí máme, ale nemáme z čeho mlít.',
      unpaid: 'Pokladna je prázdná. Hrobníci, strážní ani ranhojiči nedostali mzdu.',
      temp: (t: number) => (t < 0 ? `Ráno bylo ${-t} stupňů pod nulou.` : `Taje, ráno bylo ${t} stupňů nad nulou.`),
      sign: (mayor: string) => `Váš věrný ${mayor}`,
    },
  },

  crises: {
    plague: {
      name: 'Mor',
      place: 'Královské město Kostelec, kolem roku 1380',
      tag: 'fiction',
      intro: 'Kupci z jihu mluví o nemoci, která vylidňuje celá města. Kostelec má dvanáct tisíc duší, plné sýpky a obchod, který ho živí. Máš šestnáct týdnů, než nemoc odejde. Z hradu nevyjdeš: vládneš vyhláškami.',
      mayor: 'purkmistr Ondřej Kolář',
      decrees: {
        gates: { name: 'Zavřít brány', desc: 'Nikdo dovnitř ani ven. Nákaza zvenku skoro ustane, ale zastaví se obchod i dovoz obilí.' },
        quarantine: { name: 'Třicet dní za řekou', desc: 'Příchozí a nemocní čekají 30 dní v boudách za řekou, jak to v roce 1377 nařídil Dubrovník. Obchod jede dál, stojí to stráže.' },
        burials: { name: 'Pohřby za hradbami', desc: 'Mrtví do jam za městem a zasypat vápnem. Méně nákazy, hrobníci chtějí plat.' },
        physicians: { name: 'Najmout ranhojiče', desc: 'Lazebníci a ranhojiči ošetřují nemocné. Zemře o něco méně lidí, uklidní to město.' },
        taverns: { name: 'Zavřít krčmy a lázně', desc: 'Žádné hospody, lázně ani trhy. Nákaza se šíří pomaleji, lidé zuří a město méně vydělá.' },
        procession: { name: 'Velké procesí', desc: 'Celé město se modlí v ulicích. Lidi to uklidní, ale v davu se nemoc šíří rychleji.' },
        bread: { name: 'Chléb pro chudé', desc: 'Rada rozdává chléb. Lidé jsou klidnější, sýpky se vyprazdňují rychleji.' },
        burnhouses: { name: 'Pálit domy nemocných', desc: 'Domy s nemocnými zazdít a vypálit i s věcmi. Nákazu to brzdí, město tě bude nenávidět.' },
        guards: { name: 'Zdvojit stráže', desc: 'Víc biřiců v ulicích a u bran. Klid ve městě, méně útěků, stojí to peníze.' },
      },
      petitions: {
        merchants: {
          title: 'Kupci u brány',
          who: 'hlásí strážný od Pražské brány',
          body: 'U brány stojí karavana s kořením a suknem. Přijíždějí z přístavu, kde prý umírají celé ulice. Nabízejí clo navíc, když je pustíme.',
          choices: { admit: 'Pustit je a vybrat clo (+160 kop)', isolate: 'Pustit je, ale nejdřív 30 dní za řeku (+90 kop)', refuse: 'Poslat je pryč' },
          results: { admit: 'Kupci zaplatili a rozložili zboží na trhu. Za týden kašlal první krčmář.', isolate: 'Kupci reptali, ale čekali. Dva z nich za řekou zemřeli.', refuse: 'Kupci odtáhli a trh zeje prázdnotou. Obchodníci reptají.' },
        },
        preacher: {
          title: 'Kazatel chce procesí',
          who: 'píše farář od svatého Jakuba',
          body: 'Mor je trest za hříchy, káže kazatel na náměstí. Chce vést procesí celým městem, aby se Bůh smiloval. Lidé ho poslouchají.',
          choices: { allow: 'Povolit procesí', forbid: 'Zakázat shromažďování' },
          results: { allow: 'Tisíce lidí šly ulicemi ruku v ruce. Uklidnilo je to. Za týden se nemoc rozlezla do dalších ulic.', forbid: 'Kazatel tě z kazatelny nazval Herodem. Lidé se rozešli, ale reptají.' },
        },
        councillors: {
          title: 'Konšelé chtějí na venkov',
          who: 'hlásí městský písař',
          body: 'Bohatí konšelé a kupci balí. Mají statky na venkově a v nakaženém městě zůstat nechtějí. Bez nich se ale špatně vybírají daně.',
          choices: { letgo: 'Nechat je odjet', forbid: 'Zakázat jim odjezd' },
          results: { letgo: 'Odjeli s rodinami i čeledí. Chudí zůstali a pokladna je tenčí.', forbid: 'Zůstali, ale schovávají se doma a do rady nechodí. Jejich čeleď roznáší nemoc.' },
        },
        flagellants: {
          title: 'Mrskači u brány',
          who: 'hlásí strážný od Horní brány',
          body: 'Před branou stojí průvod mužů, kteří se bičují do krve a zpívají. Prý tím odvracejí mor. Lidé na hradbách jim mávají.',
          choices: { admit: 'Pustit je dovnitř', refuse: 'Zavřít jim bránu' },
          results: { admit: 'Lidé plakali dojetím. Mrskači přespali v kostele a s nimi i nemoc.', refuse: 'Mrskači proklínali město a táhli dál. Někteří měšťané se k nim přidali.' },
        },
        gravediggers: {
          title: 'Hrobníci stávkují',
          who: 'hlásí rychtář',
          body: 'Hrobníci odmítají dál pracovat za starou mzdu. Mrtví leží na ulicích a v horku zapáchají.',
          choices: { pay: 'Zaplatit dvojnásob (−120 kop)', force: 'Donutit je biřici' },
          results: { pay: 'Hrobníci se vrátili k práci. Do večera byly ulice čisté.', force: 'Hrobníci pracují pod dozorem, pomalu a zle. Mrtví leží déle.' },
        },
        quack: {
          title: 'Zázračný lektvar',
          who: 'hlásí tržní dozorce',
          body: 'Na trhu prodává cizí mastičkář lektvar, který prý mor vyléčí. Je to rtuť s octem. Lidé za něj dávají poslední groše.',
          choices: { permit: 'Nechat ho prodávat a vybrat poplatek (+40 kop)', banish: 'Vyhnat ho z města' },
          results: { permit: 'Lidé pili lektvar s nadějí. Někteří po něm umřeli dřív.', banish: 'Mastičkáře vyvedli bránou. Část lidí si myslí, že jsi jim vzal poslední naději.' },
        },
      },
      history: 'Kostelec je vymyšlený, opatření jsou skutečná. Dubrovník roku 1377 nařídil příchozím z nakažených míst 30 dní izolace na ostrůvcích (trentino), později 40 dní (odtud slovo karanténa). Města zavírala brány, pohřbívala za hradbami a bohatí utíkali na venkov. Procesí a průvody mrskačů nemoc spíš roznášely. Morový lékař se zobákem patří až do 17. století. V Praze udeřil mor roku 1380.',
    },
    frost: {
      name: 'Velký mráz',
      place: 'Obchodní město Brod, zima 1709',
      tag: 'fiction',
      intro: 'V noci na Tři krále udeřil mráz, jaký nikdo nepamatuje. Patnáct tisíc lidí, zamrzající řeka a dvanáct týdnů do jara. Potřebuješ dříví, mouku a klid. Na všechno najednou nebudou ruce ani peníze.',
      mayor: 'purkmistr Matyáš Hlaváček',
      decrees: {
        woodcut: { name: 'Kácet městský les', desc: 'Dřevaři kácí obecní les. Víc dříví každý týden, sedláci a myslivci reptají.' },
        warmrooms: { name: 'Ohřívárny v kostelech', desc: 'Kostely a cechovny topí pro všechny. Méně lidí umrzne a dříví se ušetří.' },
        pricecap: { name: 'Pevná cena chleba', desc: 'Chléb za starou cenu. Lidé jsou klidní, ale kupci méně vozí.' },
        register: { name: 'Soupis zásob', desc: 'Biřici sepíšou obilí u kupců a sedláků a zabaví, co kdo schovává. Víc obilí, víc zlé krve.' },
        ice: { name: 'Sekat led u mlýnů', desc: 'Muži dnem i nocí sekají led kolem mlýnských kol. Mlýny melou skoro jako v létě.' },
        handmills: { name: 'Ruční žernovy', desc: 'Rada nakoupí ruční žernovy do domů. Jednou zaplatit a mele se i bez řeky.' },
        sleds: { name: 'Saně s obilím', desc: 'Najmout povozníky, ať po zamrzlé řece vozí obilí a dříví z okolních vsí. Drahé.' },
        fuelpoor: { name: 'Dříví pro chudé', desc: 'Rada rozdává dříví chudým rodinám. Umrzne méně lidí, dříví ubývá rychleji.' },
        nobrandy: { name: 'Zákaz pálení kořalky', desc: 'Obilí patří do chleba, ne do kotle. Víc jídla, pálenkáři a krčmáři zuří.' },
        guards: { name: 'Zdvojit stráže', desc: 'Víc biřiců v ulicích. Klid ve městě, méně útěků, stojí to peníze.' },
      },
      petitions: {
        bakers: {
          title: 'Pekaři chtějí zdražit',
          who: 'píše cechmistr pekařů',
          body: 'Mouka je dvakrát dražší než v listopadu. Pekaři chtějí zvednout cenu chleba, jinak prý přestanou péct.',
          choices: { raise: 'Povolit vyšší cenu', refuse: 'Zakázat zdražení' },
          results: { raise: 'Pekaři pečou, chudí nadávají, chleba je víc.', refuse: 'Pekaři pečou míň a chléb schovávají pro známé.' },
        },
        orchards: {
          title: 'Chudí kácejí sady',
          who: 'hlásí rychtář z předměstí',
          body: 'Chudí z předměstí v noci kácejí ovocné stromy v měšťanských sadech. Bez nich by umrzli, majitelé chtějí tresty.',
          choices: { allow: 'Přimhouřit oko', punish: 'Potrestat je' },
          results: { allow: 'Předměstí má čím topit. Sady jsou pryč a s nimi úroda na pár let.', punish: 'Několik mužů skončilo na pranýři. Předměstí mlčí a mrzne.' },
        },
        peat: {
          title: 'Kupec nabízí rašelinu',
          who: 'hlásí městský písař',
          body: 'Cizí kupec má plné saně sušené rašeliny. Hoří hůř než dřevo, ale hřeje. Cenu si řekl vysokou.',
          choices: { buy: 'Koupit všechno (−140 kop)', haggle: 'Usmlouvat polovinu (−70 kop)', refuse: 'Nekupovat' },
          results: { buy: 'Rašelina páchne, ale hřeje.', haggle: 'Kupec prodal půlku a zbytek odvezl jinam.', refuse: 'Kupec odjel. Snad nebude chybět.' },
        },
        wolves: {
          title: 'Vlci u hradeb',
          who: 'hlásí ponocný',
          body: 'Hladoví vlci se v noci přibližují k hradbám a strhali dobytek v předměstí. Lidé se bojí chodit pro dříví.',
          choices: { hunt: 'Vyslat honce (−40 kop)', ignore: 'Nechat to být' },
          results: { hunt: 'Honci skolili smečku. Kůže prodali, lidé si oddychli.', ignore: 'Vlci strhli další krávy. Předměstí se zavírá na závoru.' },
        },
        thaw: {
          title: 'Přichází tání',
          who: 'hlásí mlynář od jezu',
          body: 'Řeka praská. Když led povolí naráz, kry ucpou most a voda zaleje dolní město i sklepy s obilím.',
          choices: { dykes: 'Postavit hráze z pytlů a trámů (−100 kop)', pray: 'Svěřit to Bohu' },
          results: { dykes: 'Kry se o hráz zastavily. Dolní město zůstalo suché.', pray: 'Voda vtrhla do dolního města. Sklepy s obilím jsou pod vodou.' },
        },
      },
      history: 'Brod je vymyšlený, zima je skutečná. V noci na 6. ledna 1709 začala nejkrutější zima za 500 let. Zamrzly řeky i benátská laguna, umrzly sady, vinice a ozim. Ve Francii obilí zdražilo až šestkrát a do roku 1710 tam zemřelo asi 600 tisíc lidí navíc. Ludvík XIV. nařídil soupis zásob proti keťasům a rozdávání chleba.',
    },
  } as Record<string, CrisisText>,
};
