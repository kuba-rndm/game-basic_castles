// All in-game text (Czech). Code refers to keys only.

import type { BuildingId } from './buildings';
import type { ResourceId } from './resources';
import type { FactorId, Task } from '../sim/state';

/** Event texts. `variants` replace title/body/who/results on later occurrences, so repeats read differently. */
export interface EventText {
  title: string;
  who: string;
  body: string;
  choices: Record<string, string>;
  result: Record<string, string>;
  fact?: string;
  variants?: { title?: string; who?: string; body: string; result?: Record<string, string> }[];
}

/** Text of an event for its n-th occurrence (0 = first): cycles through the base text and its variants. */
export function eventText(id: string, n: number): EventText | undefined {
  const t = S.event[id];
  if (!t) return undefined;
  const all = [t, ...(t.variants ?? [])];
  const v = all[n % all.length];
  return { ...t, ...v, result: { ...t.result, ...(v.result ?? {}) } };
}

export const S = {
  title: 'Hradní hra',
  building: {
    keep: 'Pevnost',
    stockpile: 'Sklad',
    granary: 'Sýpka',
    campfire: 'Ohniště',
    woodcutter: 'Dřevorubec',
    quarry: 'Kamenolom',
    hunter_lodge: 'Lovecká chata',
    orchard: 'Sad',
    wheat_farm: 'Obilné pole',
    mill: 'Mlýn',
    bakery: 'Pekárna',
    hovel: 'Chatrč',
    barracks: 'Kasárna',
    well: 'Studna',
    bathhouse: 'Lázně',
  } satisfies Record<BuildingId, string>,
  buildingInfo: {
    keep: 'Sídlo pána. Tady nastavíš daně a příděly.',
    stockpile: 'Dřevo, kámen, obilí a mouka.',
    granary: 'Jídlo pro poddané: jablka a chléb.',
    campfire: 'Tady čekají poddaní bez práce.',
    woodcutter: 'Kácí stromy v okolí, dřevo nese do skladu.',
    quarry: 'Láme kámen. Musí stát na skále.',
    hunter_lodge: 'Loví zvěř v lese, zvěřinu nese do sýpky. Les neubývá.',
    orchard: 'Jablka do sýpky.',
    wheat_farm: 'Obilí pro mlýn. Jen na úrodné půdě.',
    mill: 'Z obilí mele mouku.',
    bakery: 'Z mouky peče chléb.',
    hovel: 'Bydlení pro 6 lidí.',
    barracks: 'Verbuje vojáky z volných lidí. Vojáci hlídkují kolem kasáren, chrání nosiče a snižují riziko požáru. Chtějí žold.',
    well: 'Čistá voda pro chatrče v okolí a voda na hašení požárů.',
    bathhouse: 'Lazebník a bylinkářka: méně nemocí a rychlejší uzdravení.',
  } satisfies Record<BuildingId, string>,
  resource: {
    wood: 'Dřevo',
    stone: 'Kámen',
    apple: 'Jablka',
    meat: 'Zvěřina',
    wheat: 'Obilí',
    flour: 'Mouka',
    bread: 'Chléb',
    gold: 'Zlato',
  } satisfies Record<ResourceId, string>,
  /** Genitive for counts ("20 dřeva"). */
  resourceGen: {
    wood: 'dřeva', stone: 'kamene', apple: 'jablek', meat: 'zvěřiny', wheat: 'obilí', flour: 'mouky', bread: 'chleba', gold: 'zlata',
  } satisfies Record<ResourceId, string>,
  task: {
    idle: 'čeká u ohniště',
    arriving: 'jde k ohništi',
    leaving: 'odchází z panství',
    toJob: 'jde do práce',
    toResource: 'jde ke stromu',
    harvest: 'kácí strom',
    work: 'pracuje',
    toDeliver: 'nese zboží',
    toFetch: 'jde pro suroviny',
    wait: 'čeká, chybí suroviny nebo cesta',
    patrol: 'hlídkuje',
    robota: 'na robotě u pána',
    sick: 'nemocný, leží',
    firefight: 'hasí požár',
  } satisfies Record<Task, string>,
  factor: {
    food: 'Nedostatek jídla',
    rations: 'Příděly',
    variety: 'Rozmanitost jídla',
    tax: 'Daně',
    overcrowding: 'Přelidnění',
    safety: 'Bezpečí (vojáci)',
    cold: 'Zima bez dřeva',
    events: 'Události',
    church: 'Desátek a fara',
    health: 'Zdraví a voda',
  } satisfies Record<FactorId, string>,
  /** Task text overrides per workplace. */
  taskAt: {
    hunter_lodge: { toResource: 'jde na lov', harvest: 'loví', work: 'porcuje úlovek' },
  } as Partial<Record<BuildingId, Partial<Record<Task, string>>>>,
  chapter: { 1: 'Kapitola 1: Osada', 2: 'Kapitola 2: Pole', 3: 'Kapitola 3: Tvrz' } as Record<number, string>,
  mission: {
    c1_shelter: {
      title: 'Kde přespíme?',
      intro: 'Osadníci jsou tu, střechu nemají. Kronikář: „Spíme pod širým nebem. Kozy spí lépe.“',
      fact: 'Venkovské domy byly dřevěné a často bez komína, kouř odcházel střechou.',
    },
    c1_forest: {
      title: 'Les je pánův',
      intro: 'Dopis od pána: „Stromy u cesty nekácejte, jsou na nich mé erby.“ Dřevorubce postav jinde.',
      fact: 'Lesy patřily vrchnosti, poddaní směli jen sbírat dříví nebo kácet s povolením.',
    },
    c1_game: {
      title: 'Zvěř pro pána',
      intro: 'Lovit smí jen ten, komu to pán dovolí. Rychtář tvrdí, že jelen do hrnce „spadl sám“.',
      fact: 'Lov velké zvěře byl výsadou šlechty, pytláctví se tvrdě trestalo.',
    },
    c1_apples: {
      title: 'Zásoby na zimu',
      intro: 'Zima se blíží. Bez zásob ji nepřežijeme. Sad a lov ať plní sýpku.',
      fact: 'Zima byla nejčastější obdobím hladu; podzimní zásoby rozhodovaly o přežití.',
    },
    c1_winter: {
      title: 'První zima',
      intro: 'Přečkej zimu. Chatrče spálí dřevo a lidi snědí, co je v sýpce. Kronikář počítá polena místo lidí.',
    },
    c2_fields: {
      title: 'Tři pole',
      intro: 'Pole po pár sklizních rodí méně. Mlynář: „Nech pole odpočinout? To já bych taky chtěl.“ Jedno nech ladem.',
      fact: 'Trojpolní hospodářství nechávalo třetinu půdy každý rok ladem, aby si odpočinula.',
    },
    c2_mill: {
      title: 'Pánův mlýn',
      intro: 'Obilí bez mlýna je jen krmení pro slepice. Mlynář už si mne ruce.',
      fact: 'Vrchnost často nařizovala mlít jen ve svém mlýně a mlynáři měli pověst šejdířů.',
    },
    c2_bread: {
      title: 'Bochník podle práva',
      intro: 'Pekárna peče. Jen ty bochníky nějak podezřele zmenšují.',
      fact: 'V německých městech pekaře za malý chléb namáčeli v kleci do vody. Pražská verze je spíš legenda.',
    },
    c2_tithe: {
      title: 'Desátek',
      intro: 'Farář chce desetinu úrody. Zaplať na konci podzimu a udrž lid v dobré náladě.',
      fact: 'Desátek byla církevní dávka, zhruba desetina úrody.',
    },
    c2_rain: {
      title: 'Deštivý rok',
      intro: 'Prší celé léto. Přežij s tím, co máš v sýpce, lovem a sadem, a dočkej podzimu.',
      fact: 'Velký hladomor 1315 až 1317 způsobily extrémně deštivé roky.',
    },
    c3_watch: {
      title: 'Ponocný',
      intro: 'V noci se krade a hrozí oheň. Postav kasárna, najmi prvního strážného a dvě studny na vodu. Ponocný hlásí hodiny tak nahlas, že vstávají všichni.',
      fact: 'Ponocní hlídali vesnice a města v noci, ohlašovali hodiny a varovali před ohněm.',
    },
    c3_fire: {
      title: 'Hoří!',
      intro: 'Dřevěné domy stojí těsně u sebe. Až někde vypukne požár, musí být poblíž studna a volné ruce. Jediný, kdo neuteče, je koza.',
      fact: 'Požáry ničily celá dřevěná města; proto pozdější nařízení o komínech a zděných domech.',
    },
    c3_wolves: {
      title: 'Vlci u lesa',
      intro: 'Dřevorubci se bojí chodit do lesa. Vyřeš vlky a naplň sýpku zvěřinou. Dřevorubec od teď chodí do lesa jen s bubnem.',
      fact: 'Vlci byli ve středověkých Čechách běžní a obce platily za jejich odstřel.',
    },
    c3_bandits: {
      title: 'Lapkové na cestě',
      intro: 'Nosičům daleko od tvrze mizí zboží. Lapka nechal vzkaz: „Díky za chleba, byl malý.“ Postav kasárna u cesty ke kamenolomu, vojáci hlídkují kolem nich.',
      fact: 'Lapkové a loupežní rytíři přepadali cesty hlavně ve 14. a 15. století.',
    },
    c3_locusts: {
      title: 'Kobylky',
      intro: 'Z jihu přilétá roj. Za pár dní sežere pole. Rozhodni, jak se bránit, a měj v sýpce dost jídla, až bude po všem.',
      fact: 'V roce 1338 zasáhl střední Evropu obrovský roj kobylek; Karel IV. ho popsal ve svém životopisu.',
    },
  } as Record<string, { title: string; intro: string; fact?: string }>,
  objective: {
    build: (name: string, n: number) => (n > 1 ? `Postav: ${name} (${n}×)` : `Postav: ${name}`),
    /** res = genitive form from resourceGen. */
    produce: (res: string, n: number) => `Získej ${n} ${res}`,
    population: (n: number) => `Měj ${n} lidí`,
    foodTypes: (n: number) => `Měj v sýpce ${n} druhy jídla`,
    popularity: (n: number) => `Oblíbenost aspoň ${n}`,
    gold: (n: number) => `Měj ${n.toLocaleString('cs-CZ')} zlata`,
    soldiers: (n: number) => (n === 1 ? 'Měj 1 vojáka' : `Měj ${n} vojáků`),
    stock: (res: string, n: number) => `Měj ve skladu ${n} ${res}`,
    foodStock: (n: number) => `Měj v sýpce ${n} jídla`,
    reachSeason: (season: string, year: number) => `Dočkej se: ${season.toLowerCase()}, rok ${year}`,
    fallowFields: (n: number) => (n === 1 ? 'Nech jedno pole ladem' : `Nech ${n} pole ladem`),
    tithePaid: 'Zaplať desátek na konci podzimu',
    eventDone: (title: string) => `Vyřeš: ${title}`,
    firesOut: (n: number) => (n === 1 ? 'Uhas požár' : `Uhas ${n} požáry`),
  },
  rewardLabel: 'Odměna',
  missionLabel: 'Úkol',
  missionDone: 'Úkol splněn',
  missionsAllDone: 'Kapitoly 1 až 3 máš za sebou. Kronikář si brousí brk na další.',
  season: ['Jaro', 'Léto', 'Podzim', 'Zima'],
  year: 'rok',
  eventLabel: 'Kronika',
  eventPaused: 'Hra stojí, dokud se nerozhodneš.',
  /** Event texts; `result` is the chronicler's line after the choice. */
  event: {
    goat_well: {
      title: 'Koza ve studni',
      who: 'Rychtář',
      body: 'Pane správce, koza zase spadla do studny. Voda má teď takovou… zvířecí chuť.',
      choices: { rescue: 'Vytáhnout ji (5 zlata za provaz)', leave: 'Nechat ji tam, vždyť plave' },
      result: { rescue: 'Koza zachráněna. Lid oslavuje, koza ne.', leave: 'Voda chutná po koze. Lid si stěžuje, koza taky.' },
      variants: [
        { who: 'Kronikář', body: 'Koza je zase ve studni. Kronikář navrhuje dát jí jméno, když tam tráví tolik času.', result: { rescue: 'Koza vytažena. Jméno zatím nemá, ale kronikář jí říká Studnice.', leave: 'Koza ve studni podruhé. Lidé začínají věřit, že je to znamení.' } },
        { who: 'Bylinkářka', body: 'Kozu někdo strčil do studny schválně, tvrdí bylinkářka. Prý soused, kvůli zelí.', result: { rescue: 'Koza venku, soused zapírá, zelí chybí.', leave: 'Voda má chuť koziny a sousedských sporů.' } },
      ],
    },
    rainy_summer: {
      title: 'Deštivé léto',
      who: 'Kronikář',
      body: 'Prší už třetí týden. Obilí na polích hnije a sedláci se dívají k nebi.',
      choices: { endure: 'Přečkat to', ditches: 'Kopat odvodňovací strouhy (40 zlata)' },
      result: { endure: 'Úroda obilí letos poloviční. Kronikář zapisuje dny bez deště. Stránka zůstala prázdná.', ditches: 'Strouhy zachránily kus úrody.' },
      fact: 'V letech 1315 až 1317 zasáhly Evropu extrémně deštivé roky a velký hladomor.',
      variants: [
        { body: 'Řeka vystoupila z břehů a pole u vody stojí v bahně. Kronikář si dává pozor, ať nenamočí brk.', result: { endure: 'Obilí v bahně napůl shnilo.', ditches: 'Strouhy odvedly vodu, kus úrody je zachráněn.' } },
      ],
    },
    relic_seller: {
      title: 'Kramář s ostatky',
      who: 'Kramář',
      body: 'Pravé ostatky svatého! Kost z jeho palce, žehná úrodě i kozám. Pro vás jen za 30 zlatých.',
      choices: { buy: 'Koupit (30 zlata)', chase: 'Vyhnat ho', pillory: 'Dát ho na pranýř' },
      result: { buy: 'Lid je nadšený. Kronikář si všiml, že kost je podezřele podobná kuřecí.', chase: 'Kramář odjel prodávat jinam.', pillory: 'Lid se baví. Kramář méně.' },
      fact: 'Obchod s falešnými relikviemi byl ve středověku běžný.',
      variants: [
        { title: 'Kramář s dalším svatým', body: 'Tentokrát zub svatého! Léčí bolení hlavy, zubů i kroupy. Jen 30 zlatých.', result: { buy: 'Zub je podezřele podobný koňskému. Lidé jsou ale šťastní.' } },
      ],
    },
    lord_carp: {
      title: 'Dopis od pána',
      who: 'Pán (dopisem)',
      body: 'Pošli mi 40 kaprů k postní hostině. P. S. Rybník snad máme, ne?',
      choices: { pay: 'Koupit kapry jinde (30 zlata)', excuse: 'Odepsat, že rybník nemáme' },
      result: { pay: 'Pán je spokojen. Rybník pořád nemáme.', excuse: 'Pán je uražen. Ve vsi se šušká, že správce neumí ani kapra.' },
      variants: [
        { title: 'Pán chce sokola', body: 'Na hon přijedou hosté. Pošli mi sokola, nejlépe dva. P. S. A nějaké víno.', result: { pay: 'Sokola sehnal kramář z dalekého kraje. Za 30 zlatých.', excuse: 'Pán prý loví s vránou. Ostuda.' } },
        { title: 'Pán chce portrét', body: 'Chci svůj portrét do síně. Malíř ať je u mě do neděle a ať mě udělá štíhlejšího.', result: { pay: 'Malíř odjel s 30 zlatými a se slibem diskrétnosti.', excuse: 'Pán si portrét namaloval sám. Raději ho nikdo nekomentuje.' } },
        { title: 'Pán chce med', body: 'Kuchař chce na hostinu sud medu. Úly snad máme, ne?', result: { pay: 'Med se koupil v sousedním panství. Úly nemáme ani teď.', excuse: 'Hostina byla bez medu a pán bez nálady.' } },
      ],
    },
    hard_winter: {
      title: 'Krutá zima',
      who: 'Kronikář',
      body: 'Mrzne, až praští v trámech. Chatrče spálí dvakrát tolik dřeva.',
      choices: { chop: 'Topit, co to dá', blankets: 'Rozdat houně (25 zlata)' },
      result: { chop: 'Dřevo mizí rychleji, než ho stačíme nosit.', blankets: 'Pod houněmi je teplo a dřeva se ušetří.' },
      variants: [
        { title: 'Mráz a vánice', body: 'Tři dny sněží a vítr fouká škvírami. Komíny kouří nepřetržitě.', result: { chop: 'Polena mizí jedno za druhým.', blankets: 'Pod houněmi se lidé tulí a dřevo šetří.' } },
      ],
    },
    apple_glut: {
      title: 'Bohatá úroda jablek',
      who: 'Sadař',
      body: 'Stromy se pod jablky lámou. Kam s nimi?',
      choices: { store: 'Uskladnit (+20 jablek)', share: 'Rozdat lidem' },
      result: { store: 'Sýpka voní jablky.', share: 'Celá ves jí jablka. Kronikář taky.' },
      variants: [
        { title: 'Hrušky místo jablek', body: 'Letos se urodily hlavně hrušky. Sadař tvrdí, že je to stejné, jen jinak tvarované.', result: { store: 'Sýpka voní hruškami.', share: 'Celá ves jí hrušky a dohaduje se, jestli to nejsou jablka.' } },
      ],
    },
    miller_cheats: {
      title: 'Mlynář šidí',
      who: 'Rychtář',
      body: 'Lidi říkají, že mlynář si z každého pytle bere víc, než má. A jeho kočka je nejtlustší ve vsi.',
      choices: { punish: 'Potrestat mlynáře', bribe: 'Vzít si od něj podíl a mlčet (+15 zlata)' },
      result: { punish: 'Mlynář uražen a mele pomaleji. Lid jásá.', bribe: 'Kočka tloustne dál. Lid něco tuší.' },
      fact: 'Mlynáři měli ve středověku pověst šejdířů na míře a váze.',
      variants: [
        { body: 'Mlynář prý přimíchává do mouky piliny. Pekař přísahá, že chleba křupe, jako by byl z dřevěného prkna.', result: { punish: 'Mlynář musel prosít celou zásobu. Piliny jdou na podestýlku.', bribe: 'Chleba dál křupe. Lid si zvyká.' } },
        { body: 'Mlynář tvrdí, že mu myši sežraly čtvrtinu obilí. Myši u něj ale nikdo neviděl, jen novou čepici.', result: { punish: 'Mlynář myši „vyhnal“. Obilí se záhadně vrátilo.', bribe: 'Myši u mlynáře mají asi hodně hlad. A on novou čepici.' } },
      ],
    },
    baker_small: {
      title: 'Malé bochníky',
      who: 'Rychtář',
      body: 'Pekař peče bochníky čím dál menší, ale cena stejná. Lidi reptají a koukají na tebe.',
      choices: { dunk: 'Pekaře do koše a do vody!', weigh: 'Zavést vážení chleba (15 zlata za váhy)', ignore: 'Vzít od pekaře podíl a mlčet (+10 zlata)' },
      result: { dunk: 'Pekař plave a cestou předčítá kronikáři svá práva. Lid se baví.', weigh: 'Na trhu visí váhy. Bochníky povyrostly.', ignore: 'Bochníky jsou ještě menší. Lid si to pamatuje.' },
      fact: 'Za malý chléb se pekaři v řadě měst trestali veřejně, třeba namáčením v kleci.',
      variants: [
        { title: 'Spálené bochníky', body: 'Pekař peče černé bochníky a tvrdí, že je to nová móda z města.', result: { dunk: 'Pekař se ve vodě ochladil i s módou.', weigh: 'Váhy ukázaly, že spálený chleba váží míň. Pekař peče znovu.', ignore: 'Celá ves jí uhlí s kůrkou.' } },
        { title: 'Pekař si zvedl ceny', body: 'Bochník stojí najednou o groš víc. Pekař říká, že kvůli drahé mouce. Mlynář říká, že kvůli pekaři.', result: { dunk: 'Pekař a mlynář se teď hádají oba mokří.', weigh: 'Cena chleba visí na tabulce u váhy. Lidi se uklidnili.', ignore: 'Chleba je drahý a pekař spokojený.' } },
      ],
    },
    locusts: {
      title: 'Roj kobylek',
      who: 'Kronikář',
      body: 'Obloha zčernala. Roj kobylek je tak hustý, že zakrývá slunce, a sedá na pole.',
      choices: { drive: 'Všichni na pole, plašit je klapačkami', smoke: 'Zapálit kouřové ohně kolem polí (30 dřeva)', pray: 'Zaplatit faráři procesí (20 zlata)' },
      result: { drive: 'Lidé běhají po polích s hrnci a klapačkami. Kus úrody zachránili, zábavy bylo dost.', smoke: 'Kouř roj odehnal z většiny polí.', pray: 'Farář kobylky káravě exkomunikoval. Nefungovalo to.' },
      fact: 'V roce 1338 zasáhl střední Evropu obrovský roj kobylek; Karel IV. ho popsal ve svém životopisu.',
    },
    wolves: {
      title: 'Vlci u lesa',
      who: 'Dřevorubec',
      body: 'V lese vyjí vlci. Do lesa se mi nechce, ani s bubnem.',
      choices: { hunt: 'Poslat na ně lovce (+6 zvěřiny)', wait: 'Počkat, až odtáhnou' },
      result: { hunt: 'Vlci zahnáni, dřevorubci se vracejí, jen opatrně.', wait: 'V lese je ticho. Dřevorubci taky, sedí doma.' },
      variants: [
        { who: 'Ovčák', body: 'Vlci obcházejí ves a v noci vyjí pod okny. Děti se bojí chodit pro dříví.', result: { hunt: 'Lovec přinesl kožešinu a ves si oddechla.', wait: 'Vlci odtáhli až s oblevou. Dříví se nosilo málo.' } },
      ],
    },
    robota: {
      title: 'Robota',
      who: 'Pán (dopisem)',
      body: 'Stavím novou stáj a potřebuji ruce. Pošli mi tři chlapy na pár týdnů.',
      choices: { send: 'Poslat tři lidi', buyout: 'Vykoupit je (40 zlata)', refuse: 'Odmítnout (pokuta 10 zlata)' },
      result: { send: 'Tři lidé odešli na robotu. Jejich práce stojí.', buyout: 'Pán bere zlato místo lidí. Stáj postaví jiní.', refuse: 'Pán zuří a lidé se bojí, co bude dál.' },
      fact: 'Robota byla povinná práce poddaných pro vrchnost; časem šla často vykoupit penězi.',
      variants: [
        { body: 'Stavím nový most přes řeku. Potřebuju tři silné chlapy, ať se nenadřu já.', result: { send: 'Tři lidé tahají kameny pro pánův most. Doma práce stojí.' } },
        { body: 'Chci nový rybník. Pošli tři muže s lopatami, kapři čekají.', result: { send: 'Tři lidé kopou pánovi rybník. Kapři zatím nikde.' } },
        { body: 'Cesta do mého hradu je samá díra. Tři muži ať ji vysypou štěrkem.', result: { send: 'Tři lidé sypou štěrk. Pán jezdí pohodlněji, my chodíme pěšky.' } },
      ],
    },
    royal_tax: {
      title: 'Královská berně',
      who: 'Výběrčí',
      body: 'Jménem krále: mimořádná berně na korunovační slavnosti. Šedesát zlatých, prosím.',
      choices: { pay: 'Zaplatit (60 zlata)', grain: 'Zaplatit zčásti obilím (20 obilí a 20 zlata)', delay: 'Vymlouvat se a odkládat' },
      result: { pay: 'Výběrčí odjíždí spokojený. Pokladna lehčí.', grain: 'Výběrčí brblá, ale bere.', delay: 'Výběrčí slibuje, že se vrátí. Lid je nervózní.' },
      fact: 'Berně byla královská daň, často vybíraná mimořádně, například na korunovaci nebo válku.',
      variants: [
        { body: 'Jménem krále: berně na svatbu princezny. Šedesát zlatých, a s úsměvem prosím.' },
        { body: 'Jménem krále: válka s cizím knížetem. Berně šedesát zlatých, prapor a dobrá slova.' },
        { body: 'Jménem krále: královská kasa má díru. Říkáme tomu mimořádná berně. Šedesát zlatých.' },
      ],
    },
  } as Record<string, EventText>,
  fields: {
    fertility: 'Úrodnost',
    fallow: 'Nechat ladem',
    sow: 'Znovu osévat',
    fallowNote: 'Pole leží ladem a odpočívá.',
    hint: 'Pole se každou sklizní vyčerpá. Úhor mu vrátí sílu (trojpolní hospodářství).',
  },
  dues: {
    title: 'Dávky',
    tithe: 'Desátek faře',
    pay: 'Platit',
    refuse: 'Neplatit',
    titheNote: 'Konec podzimu: fara si vezme desetinu obilí, mouky a jídla ze skladu.',
  },
  notice: {
    fire: (b: string) => `Hoří ${b}! Lidé běží se džbery, pokud je poblíž studna.`,
    fireOut: (b: string) => `Požár (${b}) je uhašen.`,
    burned: (b: string) => `${b} lehl popelem.`,
    sick: 'Ve vsi se šíří nemoc. Studna a lázně by pomohly.',
    theft: 'Lapkové okradli nosiče daleko od tvrze. Pomohou hlídky.',
  },
  health: {
    title: 'Zdraví',
    water: 'Chatrče s vodou ze studny',
    sick: 'Nemocní',
    burning: 'Hoří!',
    noWell: 'Bez studny poblíž nikdo nehasí.',
  },
  rations: ['Žádné', 'Poloviční', 'Normální', 'Dvojité'],
  /** Index = tax level - BALANCE.tax.min. */
  tax: ['Štědré úplatky', 'Úplatky', 'Drobné úplatky', 'Bez daní', 'Nízké daně', 'Mírné daně', 'Vyšší daně', 'Vysoké daně', 'Krutá daň'],
  error: {
    bounds: 'Mimo mapu',
    terrain: 'Na tomhle terénu stavět nejde',
    occupied: 'Místo je obsazené',
    door: 'Vchod musí zůstat volný',
    needsTerrain: 'Chybí potřebný terén',
    cost: 'Nemáš dost surovin',
    barracksFull: 'Kasárna jsou plná',
    noPeasant: 'Nikdo volný u ohniště',
    blocksPath: 'Tahle stavba by zatarasila cestu nebo vchod',
    notBuildable: 'Tohle se stavět nedá',
    protected: 'Tuhle budovu zbourat nejde',
    missing: 'Budova už neexistuje',
  } as Record<string, string>,
  needsTerrain: {
    woodcutter: 'Dřevorubec potřebuje les poblíž',
    hunter_lodge: 'Lovec potřebuje les poblíž',
    quarry: 'Kamenolom musí stát aspoň na 2 políčkách skály',
  } as Partial<Record<BuildingId, string>>,
  ui: {
    gold: 'Zlato',
    population: 'Lidé',
    popularity: 'Oblíbenost',
    pause: 'Pauza',
    demolish: 'Zbourat',
    demolishHint: 'Klikni na budovu. Vrátí se polovina materiálu.',
    worker: 'Pracovník',
    noWorker: 'Nikdo tu nepracuje, chybí volní lidé',
    stored: 'Uskladněno',
    input: 'Na vstupu',
    progress: 'Práce',
    capacity: 'Místo',
    taxes: 'Daně',
    rations: 'Příděly',
    breakdown: 'Co ovlivňuje oblíbenost',
    housing: 'Bydlení',
    foodLeft: 'Jídla na',
    periods: 'jídel',
    trendUp: 'roste',
    trendDown: 'klesá',
    arrive: 'Nad 50 lidé přicházejí, pod 50 odcházejí.',
    seed: 'Mapa',
    free: 'zdarma',
    empty: 'prázdno',
    recruit: 'Naverbovat vojáka',
    soldiers: 'Vojáci',
    upkeep: 'Žold',
    hint: 'WASD nebo tažení: posun · kolečko: zoom · pravé tlačítko nebo Esc: zrušit',
  },
};
