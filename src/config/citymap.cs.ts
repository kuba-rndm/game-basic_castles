// City map texts (Czech): names of the quarters and what the map says about them.
// Invented towns (Kostelec, Brod, Týnec) have invented quarters. Prague 1541 and Brno 1645 use only general
// descriptions and the places named in docs/scenare-fakta.md (Hradčany, Hrad, Špilberk, Petrov, Židovská brána,
// jezuitská kolej); nothing else is claimed about them.

/** "a few houses", "about a third"... for shares the simulation only knows roughly. */
const part = (v: number): string =>
  v < 0.04 ? 'pár domů' : v < 0.18 ? 'asi desetina domů' : v < 0.29 ? 'asi čtvrtina domů' : v < 0.42 ? 'asi třetina domů' : v < 0.6 ? 'asi polovina domů' : v < 0.85 ? 'většina domů' : 'skoro všechny domy';

export const CM = {
  tabs: { pano: 'Pohled', map: 'Mapa' },
  viewLabel: 'Pohled na město',
  schematic: 'Schematická mapka: čísla města rozdělená do čtvrtí podle toho, odkud pohroma přišla.',
  pick: 'Ťukni na čtvrť a uvidíš, jak je na tom.',
  legend: {
    plague: [['sick', 'dům s nemocnými'], ['grave', 'hroby']],
    frost: [['cold', 'dům bez topení'], ['smoke', 'topí se']],
    famine: [['hungry', 'hladový dům'], ['field', 'pole']],
    fire: [['burning', 'hoří'], ['burned', 'spáleniště']],
    siege: [['breach', 'průlom v hradbě'], ['camp', 'švédský tábor']],
  } as Record<string, [string, string][]>,
  status: {
    plague: (sick: number) => (sick < 1 ? 'Zatím bez nákazy.' : `Nemocných asi ${sick.toLocaleString('cs-CZ')}.`),
    frost: (v: number) => (v < 0.01 ? 'Topí se ve všech domech.' : `Bez dříví: ${part(v)}.`),
    famine: (v: number) => (v < 0.01 ? 'Chleba je dost pro všechny.' : `Hladoví: ${part(v)}.`),
    fire: (burning: number, burned: number, all: number) =>
      burning + burned === 0 ? `Oheň sem zatím nedošel (${all} domů).` : `Hoří ${burning}, shořelo ${burned} z ${all} domů.`,
    siege: (v: number) => (v < 0.03 ? 'Hradby tu drží.' : v < 0.25 ? 'Hradby tu drží, děla do nich ale už vykousla díry.' : v < 0.55 ? 'Hradby jsou tu pobořené, průlomy se ještě dají zazdít.' : v < 0.85 ? 'Půlka hradby v tomhle úseku leží v příkopu.' : 'Z hradeb tu zbyly trosky.'),
  },
  districts: {
    plague: {
      castle: { name: 'Podhradí', note: 'Úředníci a služebnictvo pod tvým hradem. Sem nemoc dojde poslední.' },
      market: { name: 'Rynek', note: 'Radnice, krámy a fara u svatého Jakuba.' },
      craft: { name: 'Řemeslníci', note: 'Dílny soukeníků, ševců a kovářů.' },
      poor: { name: 'Chudina', note: 'Nájemníci a nádeníci namačkaní u hradeb.' },
      merchants: { name: 'Kupecká čtvrť', note: 'Hostince a sklady u jižní brány. Kudy přijíždí zboží, přijde i mor.' },
      river: { name: 'Rybáři', note: 'Domky u vody, přívoz a lázně.' },
    },
    frost: {
      poor: { name: 'Chudina', note: 'Dřevěné domky bez zásob dříví. Zima sem přijde první.' },
      market: { name: 'Rynek', note: 'Radnice a chlebné krámy.' },
      merchants: { name: 'Kupecké domy', note: 'Kamenné domy s plnými sklepy a dřevníky.' },
      craft: { name: 'Řemeslníci', note: 'Dílny, kde se topí jen u práce.' },
      brewers: { name: 'Sladovníci', note: 'Pivovary, palírny a jejich sýpky.' },
      mills: { name: 'Mlýnská strana', note: 'Mlynáři a pekaři u řeky. Když zamrznou kola, nemele se.' },
    },
    famine: {
      monastery: { name: 'Klášter', note: 'Svatý Prokop a jeho sýpky.' },
      market: { name: 'Rynek', note: 'Obilný trh a chlebné krámy.' },
      bishop: { name: 'Biskupský dvůr', note: 'Tvůj dvůr. Tady se hladovět začne až nakonec.' },
      tanners: { name: 'Koželuzi', note: 'Dílny u potoka, hodně tovaryšů bez zásob.' },
      poor: { name: 'Chudina', note: 'Kdo žije z denní mzdy, nemá doma mouku ani na týden.' },
      craft: { name: 'Řemeslníci', note: 'Mistři s rodinami a čeledí.' },
    },
    fire: {
      hradcany: { name: 'Hradčany', note: 'Město před Hradem. V roce 1541 tu shořelo 42 domů.' },
      hrad: { name: 'Pražský hrad', note: 'Na Hradě shořely i desky zemské.' },
      upper: { name: 'Pod Hradem', note: 'Horní ulice Malé Strany. Vítr sem žene oheň do kopce.' },
      middle: { name: 'Střed města', note: 'Střed Malé Strany. Tady chytl první dům.' },
      south: { name: 'Jižní ulice', note: 'Stranou od větru.' },
      riverside: { name: 'U Vltavy', note: 'Odtud se podávají vědra.' },
    },
    siege: {
      spilberk: { name: 'Špilberk', note: 'Hrad nad městem. Švédové pod jeho bastiony kopou miny.' },
      west: { name: 'Západ', note: 'Hradby pod Špilberkem, nejblíž švédským dělům.' },
      north: { name: 'Sever', note: 'Hradby a příkop na severu.' },
      college: { name: 'Jezuitská kolej', note: 'Odtud je studentská setnina Martina Středy.' },
      petrov: { name: 'Petrov', note: 'Kostel na skále nad městem.' },
      jewgate: { name: 'Židovská brána', note: 'Brána na jihu města.' },
      east: { name: 'Východ', note: 'Hradby nejdál od švédských baterií.' },
    },
  } as Record<string, Record<string, { name: string; note: string }>>,
};
