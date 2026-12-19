// Main characters of each crisis (Czech), shown as a clickable list next to the mayor's report.
// `likes` maps the petitions this person cares about to the answers they want; the view turns your answers into
// their attitude. `real` is the true historical role: for invented towns the office, for Brno 1645 the person
// (only facts from docs/scenare-fakta.md). `look` picks the generated portrait.

export type PersonLook = 'burgher' | 'priest' | 'guard' | 'soldier' | 'noble' | 'peasant' | 'scholar';

export interface Person {
  id: string;
  name: string;
  role: string;
  wants: string;
  real: string;
  look: PersonLook;
  likes: Record<string, string[]>;
}

export const PEOPLE: Record<string, Person[]> = {
  plague: [
    { id: 'mayor', name: 'Ondřej Kolář', role: 'purkmistr', look: 'burgher', wants: 'Aby město přežilo a nezchudlo. Bojí se, že bez obchodu Kostelec zanikne i bez moru.', real: 'Vymyšlená postava. Purkmistr byl první z konšelů a vedl městskou radu.', likes: { merchants: ['isolate'], councillors: ['forbid'], gravediggers: ['pay'] } },
    { id: 'priest', name: 'farář od svatého Jakuba', role: 'duchovní správce farnosti', look: 'priest', wants: 'Modlitby, procesí a pokání. Mor je pro něj Boží trest, ne nákaza.', real: 'Vymyšlená postava. Procesí a průvody flagelantů táhly Evropou hlavně v letech 1348 až 1349.', likes: { preacher: ['allow'], flagellants: ['admit'] } },
    { id: 'judge', name: 'rychtář', role: 'soudce a strážce pořádku', look: 'guard', wants: 'Pořádek v ulicích a zaplacené lidi. Nesnáší, když se lidé nutí k práci silou.', real: 'Vymyšlená postava. Rychtář v královském městě zastupoval panovníka, soudil a dohlížel na pořádek.', likes: { gravediggers: ['pay'], quack: ['banish'], burnhouses: ['burn'] } },
    { id: 'gate', name: 'strážní u bran', role: 'hlídka na hradbách', look: 'soldier', wants: 'Nikoho cizího dovnitř. Vidí první, co přichází zvenku.', real: 'Vymyšlené postavy. Zavřené brány a stráže patřily k běžným opatřením morových měst.', likes: { merchants: ['refuse', 'isolate'], flagellants: ['refuse'] } },
  ],
  frost: [
    { id: 'mayor', name: 'Matyáš Hlaváček', role: 'purkmistr', look: 'burgher', wants: 'Teplo a chléb pro všechny do jara, a přitom neztratit pokladnu.', real: 'Vymyšlená postava. Purkmistr byl první z konšelů a vedl městskou radu.', likes: { peat: ['buy', 'haggle'], thaw: ['dykes'] } },
    { id: 'bakers', name: 'cechmistr pekařů', role: 'mluvčí pekařského cechu', look: 'burgher', wants: 'Vyšší cenu chleba. Mouka je drahá a pekaři nechtějí péct se ztrátou.', real: 'Vymyšlená postava. Obilí ve Francii v roce 1709 zdražilo až šestkrát.', likes: { bakers: ['raise'], pricecap: ['free'] } },
    { id: 'judge', name: 'rychtář z předměstí', role: 'soudce předměstí', look: 'guard', wants: 'Aby lidé z předměstí přežili, i kdyby káceli sady.', real: 'Vymyšlená postava. Mráz 1709 zničil sady, vinice i ozimé obilí.', likes: { orchards: ['allow'] } },
    { id: 'watch', name: 'ponocný', role: 'noční hlídka', look: 'peasant', wants: 'Bezpečné ulice v noci, bez vlků a zlodějů dříví.', real: 'Vymyšlená postava. Ponocný v noci obcházel město a hlásil hodiny.', likes: { wolves: ['hunt'] } },
  ],
  famine: [
    { id: 'mayor', name: 'Jan Řezníček', role: 'purkmistr', look: 'burgher', wants: 'Dožít sklizně a nepřijít o osivo. Bez něj bude hlad i příští rok.', real: 'Vymyšlená postava. Za velkého hladu 1315 až 1317 zemřelo 5 až 15 % obyvatel severní Evropy.', likes: { seedbeg: ['refuse'], rain: ['drain'] } },
    { id: 'prior', name: 'převor od svatého Prokopa', role: 'představený kláštera', look: 'priest', wants: 'Aby klášter dal z dobré vůle, ne z donucení. Zásoby má, ale nerad se o ně dělí.', real: 'Vymyšlená postava. Kláštery měly vlastní sýpky a dávaly almužny chudým.', likes: { monastery: ['ask'], rain: ['procession'] } },
    { id: 'market', name: 'tržní dozorce', role: 'dozor nad trhem a cenami', look: 'burgher', wants: 'Obilí na trhu za ceny, které lidé unesou. Překupníky nesnáší.', real: 'Vymyšlená postava. Anglie za velkého hladu zkusila pevné ceny potravin a nefungovaly.', likes: { speculator: ['jail'] } },
    { id: 'villages', name: 'rychtář za všechny vsi', role: 'mluvčí venkova', look: 'peasant', wants: 'Osivo a chléb pro vesnice. Venkov má hlad dřív než město.', real: 'Vymyšlená postava. Od jara 1315 tři roky pršelo a bylo chladno, k tomu přišel mor dobytka.', likes: { seedbeg: ['give'], raiders: ['feed'], pease: ['sow'] } },
  ],
  fire: [
    { id: 'mayor', name: 'purkmistr Menšího Města', role: 'hlava Malé Strany', look: 'burgher', wants: 'Zachránit co nejvíc domů měšťanů, ne jen paláce.', real: 'Malá Strana se tehdy jmenovala Menší Město pražské. Shořelo asi 155 jejích domů.', likes: { palaces: ['streets'], looters: ['hang'] } },
    { id: 'clerk', name: 'písař z Hradu', role: 'úředník zemských desek', look: 'scholar', wants: 'Zachránit desky zemské, knihy, kde jsou zapsané statky a práva celé země.', real: 'Desky zemské v roce 1541 opravdu shořely; sněm nařídil obnovit je podle svědectví.', likes: { tables: ['save'] } },
    { id: 'burgrave', name: 'nejvyšší purkrabí', role: 'nejvyšší zemský úředník', look: 'noble', wants: 'Hasit šlechtické paláce, i kdyby kvůli tomu hořely měšťanské domy.', real: 'Nejvyšší purkrabí byl nejvyšší zemský úředník Českého království. Konkrétní osoba ve hře nevystupuje.', likes: { palaces: ['nobles'] } },
  ],
  siege: [
    { id: 'souches', name: 'Jean-Louis Raduit de Souches', role: 'velitel obrany města (ty)', look: 'soldier', wants: 'Udržet Brno, dokud Švédové neodtáhnou.', real: 'Skutečný velitel obrany Brna v roce 1645. 30. července vedl výpad a spálil švédské střílny.', likes: {} },
    { id: 'streda', name: 'Martin Středa', role: 'rektor jezuitské koleje', look: 'priest', wants: 'Bránit město se studenty a dodávat lidem odvahu.', real: 'Skutečná postava. Vedl studentskou setninu z jezuitské koleje.', likes: { surrender: ['refuse'], bigsortie: ['lead'] } },
    { id: 'ogilvy', name: 'Ogilvy', role: 'velitel Špilberku', look: 'soldier', wants: 'Udržet hrad nad městem. Bez Špilberku Brno nevydrží.', real: 'Skutečný velitel Špilberku. Do hradu vedla z města krytá cesta.', likes: { mines: ['barrier'] } },
    { id: 'torstensson', name: 'Lennart Torstensson', role: 'švédský vojevůdce (nepřítel)', look: 'noble', wants: 'Vzít Brno rychle, dřív než mu vojsko pobijí nemoci a dezerce.', real: 'Skutečný velitel švédské armády. Prý se chlubil, že město vezme za tři dny a hrad za týden; obléhal 112 dní.', likes: { surrender: ['stall'] } },
  ],
};
