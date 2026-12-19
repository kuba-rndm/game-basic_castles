// "Věděli jste?" lines for crisis decrees and petitions (Czech). One sentence each, only facts from
// docs/scenare-fakta.md (sources and confidence marks are there). Keyed by crisis id, then decree or petition id.
// Leave an id out rather than invent a fact.

export interface CrisisFacts {
  decrees: Record<string, string>;
  petitions: Record<string, string>;
}

export const FACTS: Record<string, CrisisFacts> = {
  plague: {
    decrees: {
      quarantine: 'Dubrovník v roce 1377 začal s 30 dny izolace (trentino). 40 dní, italsky quarantena, přišlo později a dalo karanténě jméno.',
      burials: 'Pohřby za hradbami patřily k běžným opatřením měst, kam přišel mor.',
      physicians: 'Morový doktor v masce se zobákem se objevil až v 17. století, skoro tři sta let po téhle době.',
      procession: 'Procesí a průvody flagelantů táhly Evropou hlavně v letech 1348 až 1349.',
    },
    petitions: {
      councillors: 'Útěk bohatých na venkov patřil k běžným jevům morových let.',
    },
  },
  frost: {
    decrees: {
      register: 'Ludvík XIV. v roce 1709 nařídil soupis zásob, aby nikdo neschovával obilí.',
      ice: 'V lednu 1709 zamrzly řeky po celé Evropě, dokonce i benátská laguna.',
    },
    petitions: {
      bakers: 'Obilí ve Francii v roce 1709 zdražilo až šestkrát.',
      orchards: 'Mráz z noci 5. na 6. ledna 1709 zničil sady, vinice i ozimé obilí.',
    },
  },
  famine: {
    decrees: {
      nobeer: 'Za velkého hladu 1315 až 1317 vládci omezovali vaření piva, aby zbylo obilí na chléb.',
      export: 'Zákazy vývozu obilí patřily k prvním opatřením velkého hladu.',
    },
    petitions: {
      speculator: 'Anglie za velkého hladu zkusila pevné ceny potravin. Nefungovaly.',
      rain: 'Od jara 1315 tři roky pršelo a bylo chladno, k tomu přišel mor dobytka.',
    },
  },
  fire: {
    decrees: {
      firebreak: 'Po požáru se Malá Strana a Hradčany stavěly znovu, už renesančně.',
    },
    petitions: {
      tables: 'Desky zemské v roce 1541 opravdu shořely; sněm nařídil obnovit je podle svědectví.',
      palaces: 'Shořelo asi 155 domů na Malé Straně, 42 na Hradčanech a hořel i Pražský hrad.',
    },
  },
  siege: {
    decrees: {
      repairs: 'Noční opravy hradeb nejsou doložené: tahle vyhláška je domyšlená.',
      sorties: 'Plukovník de Souches 30. července vedl výpad a spálil švédské střílny.',
      students: 'Studentskou setninu z jezuitské koleje vedl její rektor Martin Středa.',
      oxmill: 'Volský mlýn si Brňané postavili ještě před obléháním.',
      ration: 'Koncem července se v Brně porážely koně a šetřilo se střelivem.',
    },
    petitions: {
      surrender: 'Výzvu ke kapitulaci obránci skutečně odmítli, 4. května 1645.',
      roofs: 'Brňané před obléháním opravdu strhali šindele a na půdy postavili sudy s vodou.',
      mines: '14. června Švédové podkopali minami bastiony Špilberku.',
      relief: 'Kolem 26. června se na Špilberk probil plukovník Pachoy a jezdci přivezli asi 3,5 tuny prachu.',
      sulphur: '8. srpna jezdci přivezli do města síru na výrobu prachu.',
    },
  },
};
