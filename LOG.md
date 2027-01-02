# Log: Hradní hra

Paměť projektu pro Clauda, když dojde kontext. Zásady: skill `running-projects`. Interní, nesdílet. Bez cen, hesel a osobních údajů.

## Stav teď
- **26. 12. odpoledne: nový směr bitev od Kuby** („vrátil k tomu klasickému principu, mám různé jednotky, mapu a řeším taktku, rozmístění, plán útoku … fungují hradby … základní dobývací i bránící stroje“, „předělej do toho všechny ty mapy z původní verze“). Hotovo jako `?play=boj:<id>` na všech 12 mapách, v menu nahoře; tři bitvy v poli doladěné 26. 12. večer, každá má doloženou výhru i prohru. Nasazené na Pages 26. 12. v noci po jeho ano na kartě (PR 6). Zkušební A, B, C zůstávají hratelné, staré jádro (`?play=battle:`) už není v menu, tažení od 1. 1. 2027 jede na novém.
- **27. 12.: tři směry jako hratelné zkušební bitvy D, E, F** (Kuba: „udělej všechny 3 jako jednotlivé zkušební bitvy“). PR 7, náhled https://claude.ai/artifact/MBRdWDXxRHqbmtCFGTPMjv (soukromý). Kuba 27. 12. večer: „ty hradní hry mi přidej do toho původního seznamu“, sloučeno do main, v menu jako sekce „Zkušební bitvy D, E, F“. Který vzhled zůstane, zatím nevybral.
- **27. 12. pozdě večer: tři vzhledy se střídají na dvanácti bitvách** (robot, papír, sen, po čtyřech; tabulka `LOOK_OF` v `looks.ts`), roboti barevnější, sen detailnější. PR 8, náhled https://claude.ai/artifact/9CyEGnmsgSq7tJuAGQyw4M (soukromý). Kuba 27. 12. ve 23:01 na kartě vybral „Nasadit hned“, sloučeno do main. Čeká se na jeho dojmy z hraní.
- **1. 1. 2027: tažení převedené na nový princip** (`?play=tazeni`), PR 9. Kuba 1. 1. ve 23:08: „Nasad to“, sloučeno a nasazené ve 23:09. Hratelný soukromý náhled https://claude.ai/artifact/9CyEGnmsgSq7tJuAGQyw4M. Co ze starého jádra může pryč: `docs/stare-jadro.md`, nic zatím smazané není.
- **1. 1. 2027 noc: tři verze tažení ve vlastních světech** (Nedělní oběd, Okraj rukopisu, Vitráž), každá s jedním pravidlem navíc. PR 10. Kuba 2. 1. v 0:03 na kartě vybral „Nasadit všechna tři“, sloučeno a nasazené. Čeká se na jeho dojmy z hraní. Náhled https://claude.ai/artifact/JYLYRiDcDWz8QmZp9ZWbaN (soukromý).
- **2. 1. 2027: lepší tažení** (rady v první bitvě, doporučené vojsko, volba mezi bitvami, medaile, snesitelnější obtížnost, kratší menu). PR 11. Kuba 2. 1. ve 12:26 na kartě vybral „Nasadit“, sloučeno a nasazené. Náhled https://claude.ai/artifact/RPuyH7XQT7sE6sVQYC8q6S (soukromý). Čeká se na jeho dojmy z hraní.
- Dál u bitev: Kubovo hraní, pak smazat staré jádro.
- Děláme: bojový režim podle Kuby (19. 12.: „detailnější velké bitvy, ovládání jako Stronghold, různé jednotky a jejich vlastnosti“; večer „udělej to 20x lepší“).
- Hotové 19. 12. (vše na `main` a Pages): 12 druhů jednotek se zbrojí, cenou, výcvikem a protitypy; ovládání myší (rámeček, pravý klik, skupiny, rozestavení, postoje); polní bitva u Dubového brodu s najímáním a verbováním; v polních bitvách boky a týl, náraz jízdy, kopí proti nárazu, panika, veteráni; vévoda-AI v linii s jízdou na boku; minimapa, kartička jednotky pod myší, hvězdy veteránů. Krize: 5 vyhlášek jako přepínače, postavy, karty proseb, kronika. Testy 149/149.
- Hotové 19. 12. noc: tažení `?play=tazeni` (Dubový brod, Lipový mlýn, útok na vévodův tábor), přeživší se zkušenostmi a zlato se přenáší, jen v paměti stránky.
- Hotové 19. 12. pozdě večer: v krizích mapka města se čtvrtěmi (přepínač Pohled / Mapa, na mobilu pod sebou) a swipe u proseb se dvěma volbami. Testy 163/163.
- Čeká na Kubu: 6 otázek v Ke schválení (deck Denní 19. 12., `hra-1219-*`), stavěno podle tipů.
- Hotové 25. 12. (nasazeno na Pages po Kubově ano, PR 2): obranná výbava, bažina a brod, podrobnější mapy a hustší oddíly. Testy 173/173.
- Z plánu 8. 12. zbývá jen 2d „velké“ události krizí s vlastním obrázkem.
- Dluh: boky, náraz, panika a veteráni jen v polních bitvách (obléhací bitvy jsou vyladěné na hraně a každá z mechanik je překlopí); balanc polní bitvy měřený AI proti AI, pro člověka neověřený.
- Nedělat: izometrický renderer, ukládání (proto tažení jen v rámci jedné otevřené stránky).

## Záznamy

### 2027-01-02, lepší hra z toho, co už máme
- **Zadání (Kuba):** „co ještě nějak pushnout střílečku nebo hradní hru?“ Koordinátor k tomu: žádné další světy, projít hru jako nový hráč, nenasazovat, bez kreditů ve Figmě.
- **Co drhlo:** kdo nakoupil naslepo a nevydal rozkaz, 40 vteřin koukal na prázdno a pak se mu vojsko za 15 vteřin rozsypalo. Obchod neradil, úvod byla stěna textu, menu na telefonu mělo 9000 px.
- **První minuty:** tlačítko Poradit vojsko (`src/sim/tactics/advice.ts`), kratší úvod se soupisem nepřítele, rady krok po kroku v první bitvě tažení. Když na sebe nikdo nevidí, čas běží třikrát rychleji (značka ▸▸), vypne ho tlačítko rychlosti.
- **Rozhodování:** mezi bitvami jedna věc ze tří (`K.boons`): po první felčar, žoldnéři, stržený most, po druhé výcvik, žoldnéři, noční přepad.
- **Odezva:** oddíl před útěkem „kolísá“ (nápis, zvuk, blikající karta), nápisy u nájezdu a rány do zad.
- **Důvod vrátit se:** zlaté, stříbrné a bronzové vítězství podle ztrát (35 a 60 %). V prohlížeči se ukládá jen nejlepší medaile a to, že hráč rady viděl (`src/view/best.ts`), rozehraná hra ne.
- **Obtížnost** (skript, jeden běh na nastavení, malý vzorek): nepřítel v tažení 0,85 / 1,1 / 1,2 místo 1 / 1,1 / 1,35, po každé prohře +120 zlatých, nejvýš třikrát. Bez jediného rozkazu projde první bitva, mlýn už ne. Prostřední velitel dá tábor ve všech čtyřech taženích napoprvé až napodruhé. Hodně pomalý velitel (jeden rozkaz za osm vteřin) v táboře při měření skoro vždy prohrál, i s lehčím nepřítelem.
- **Ověřeno:** 205 testů, tažení od začátku do konce v prohlížeči na počítači i telefonu (výhry s uměle oslabeným nepřítelem), menu, tři bitvy a krize bez chyb. **Neověřeno:** skutečný telefon, zvuk poslechem, živý nováček. Výběr věcí k opravě je Claudův.

### 2027-01-01 noc, tři verze tažení ve vlastních světech
- **Zadání (Kuba):** „Nasad to, udelej i 3 verue ve vlastnich AD, prekvap me, bud kreativni. Zkus i nejakou zajimavou herni mechaniku kovou alespon v jendom z jich“. Čteno jako: nasadit tažení a k němu tři vlastní verze s novým vzhledem. Mapy jsou stejné, ať se dá porovnat vzhled a pravidlo.
- **Nedělní oběd** (knedlíky proti rajčatům na modrotisku): padlí zůstávají jako jídlo, oddíl v klidu sní padlé nepřátele a doplní se, tři snědení za jednoho muže. Umí to obě strany.
- **Okraj rukopisu** (zajíci proti rytířům na šnecích): pero. Na souši trní, kterým projdou jen vlastní, na vodě most pro všechny. Kalamář 20 polí, inkoust vydrží 32 vteřin, při kreslení běží čas na 40 %.
- **Vitráž** (noc v kostelním okně): jeden paprsek, vlastní v něm bijí o 30 % víc a drží odvahu, nepřítel ji ztrácí.
- **Obtížnost** měřená skriptem, který velí podle jednoduchého plánu (jeden běh na plán, tři plány): smíšené vojsko a lučištníci projdou všechna tři tažení, u rukopisu lučištníci tábor až na druhý pokus. Samí těžkooděnci u oběda skončili ve mlýně, jinde prošli s opakováním. Oběd měl napřed dva snědené za muže a byl moc lehký, proto tři a silnější nepřítel.
- **Ověřeno:** 202 testů, všechna tři tažení v prohlížeči od začátku do konce (výhry s uměle oslabeným nepřítelem), pero a světlo dotykem v emulovaném telefonu, 45 až 57 snímků za sekundu bez grafické karty. **Neověřeno:** skutečný telefon, celé tažení hrané člověkem.
- **Obrázky:** 14 archů z Figmy (kredity na AI obrázky), zdroje `design/looks/src/`, skládá `design/looks/build_verze.py`.

### 2027-01-01 noc, tažení na novém principu
- **Zadání (Kuba 1. 1.: „Its time to zerg again, naplanuj na cem vsem muzes pracovat sam dnes a zitra“, tažení vybral koordinátor):** převést tažení, nic nenasazovat, staré jádro nemazat, jen sepsat.
- **Co se přenáší:** oddíly s počty, půlka chybějících mužů se uzdraví, zkušenosti (15, 40 a 80 přemožených je jedna, dvě a tři hvězdy, každá +8 % k ranám, střelbě a odvaze) a zlato + 400 za výhru. Kdo vyhraje s troskami, dostane tolik, aby vojsko a zlato daly dohromady aspoň 1000. Padlý nebo utíkající oddíl, který se vrátí k mužům, jde dál s tím, co z něj zbylo.
- **Po prohře** se bitva opakuje se stejným vojskem i zlatem.
- **Síla nepřítele** v tažení 1 / 1,1 / 1,35 násobek samostatné bitvy (`TACTICS.campaign.foe`), jinak přeživší druhou a třetí bitvu převálcují. Zkoušeno i 1,15 / 1,6: pomalejší velitel už tábor nedal nikdy.
- **Změřeno** (skript velí podle jednoduchého plánu, 2 seedy na plán, malý vzorek): smíšené vojsko s rychlými rozkazy projde celé tažení, samí těžkooděnci většinou padnou u mlýna, pomalé rozkazy jednou z pokusů projdou a jinak končí u tábora. Živý člověk to ještě nehrál.
- **Vypuštěno proti starému tažení:** verbování a příjem zlata za boje (nové bitvy je nemají).
- **Ověřeno:** tažení v prohlížeči od první bitvy po „Tažení vyhráno“ na počítači i telefonu včetně prohry a opakování (výhry v tomhle průchodu s uměle oslabeným nepřítelem); všech 12 bitev má výhru i prohru; testy 196/196.

### 2026-12-27 pozdě večer, tři vzhledy na dvanácti bitvách
- **Zadání (Kuba):** „ještě trochu pushni ty roboty, asi trochu víc barev a snový ještě víc snový/propracov aný/detailní / aplikuj to na tybitvy co máme nastřídačku“, vzápětí „i papírovou prostřídej“.
- **Rozdělení:** v pořadí menu robot, papír, sen. Vyšlo tak, že noční Konstantinopol je papírový, zimní tábor a skalnatý Vítkov snové, dřevěná Alesie robotí. Starý vzhled jde pořád pustit přes `&look=classic`.
- **Roboti:** inkoust a ploché barvy, červená patří jen nepříteli a pár střechám a stromům (tulipány jsou proto bílé). Rozkaz je modrá linka, výběr modrý.
- **Sen:** louky, trsy květin, sakury, vrby, břečťan, praporce, lucerny, třpyt vody, světlušky. Tři nové archy (Figma, `sen-d`, `sen-u`, `robot-d`).
- **Dluh z rána splacený:** kopce, skály, bažina, brod, mosty, zima, stany, dřevěné hradby a noc ve všech vzhledech, které je potřebují. Papír nemá vlastní zimu ani dřevo, žádná jeho mapa je nechce.
- **Ověřeno:** 191 testů, všech 12 bitev odehraných počítačem do konce, tři mapy v mobilní velikosti. Bez grafické karty 29 až 61 snímků za sekundu (nejpomalejší Konstantinopol). **Neověřeno:** skutečný telefon.

### 2026-12-27, zkušební bitvy D, E, F
- **Čtení zadání (Claude):** tři bitvy jsou třikrát obrana Karlštejna se stejnými pravidly, liší se jen vzhledem, aby šlo směry porovnat.
- **Jak:** vojáci, stroje, stromy, domy a povrchy jsou namalované archy (Figma, 11 obrázků, zdroje `design/looks/src/`), hradby, brány, schody, žebříky a vlajky kreslí kód ze stejných povrchů. `design/looks/build.py` skládá atlasy, `src/view/tactics/looks.ts` kreslí. Současný vzhled je v tom samém rozhraní jako `classic`.
- **Dav:** při plném počtu se muži slévali do skvrny, proto ve všech třech jeden voják zastupuje dva muže. Padlých se kreslí třetina. Počty na kartách platí beze změny.
- **Ověřeno:** 191 testů, každý vzhled odehraný počítačem do konce (1:22, stejný výsledek ve všech třech), 40 s boje v mobilní velikosti, dnešní vzhled porovnaný se současnou hrou na dvou mapách (rozdíl jen u vlajky a jejího kruhu, které se hýbou). **Neověřeno:** skutečný telefon, celá bitva hraná člověkem.
- **Výkon bez grafické karty:** dnešní 61 snímků za sekundu, robotí 61, snový 51, papírový 36.
- **Dluh:** nové vzhledy znají jen terén Karlštejna (louka, dvůr, hlína, voda, les, domy), pro ostatní mapy chybí kopce, skály, zima, stany, dřevěné hradby a noc. Vojáci mají jen pohled z boku.

### 2026-12-26 noc, tři výtvarné směry
- **Zadání (Kuba):** „ukaž mi pár artdirection víc detailní hradní hry … jen jdi víc do detailu a udělej to výraznější, buď takové snové jak ty počáteční X inspo, nebo někam klidně právě k tomu co máme v pohodkách, třeba ten robot“. Bez smyčky 30 verzí.
- **Kde:** https://claude.ai/artifact/CCs66hr74iUdfofwuzLHtt (soukromé), obrázky ve Figmě https://www.figma.com/design/9235UNHxJPU0nPST48cNm0. Každý směr má celek a průlom zblízka, dole dnešní hra.
- **1 Snový pixel:** navazuje na G4 (posunuté odstíny, šikmé světlo, růžová mlha, dlouhé tyrkysové stíny). **2 Robotí svět:** 1bit pixel z pohádky, bílí roboti s modrou proti černým, růžová linka je rozkaz hráče. **3 Papírová noc:** kyanotypie z pohádky, bílý papír proti korálovému.
- **Vyřazeno:** tmavý soumrak (působil jako běžná fantasy) a papírové postavy ve špičatých kápích (bílá kápě bez tváře připomíná Ku Klux Klan), místo nich kulaté přilby.
- **Předlohy:** příspěvky z X se z cloudu otevřít nedaly, snový směr vychází z vlastní explorace G4.
- **Pozor při stavbě:** jsou to generované obrázky, ne render hry. Mají nižší úhel pohledu než hra a méně mužů, nejsou to hotové sprity. Heraldické lilie na praporcích u 3 nahradit vlastním znakem.
- **Doporučení:** robotí svět.

### 2026-12-26 pozdě odpoledne, balanc tří bitev v poli
- **Proč:** Dubový brod ani vévodův tábor nikdo nevyhrál, nevědělo se, jestli vyhrát jdou.
- **Měření:** skript hrál jako rozumný velitel, jen přes stejné rozkazy jako hráč (kopí na hraně kopce, luky za nimi, mečníci v záloze, jízda na střelce; v útoku luky z dálky na krajní oddíl a řada před nimi). Rychlý velitel (rozhlédne se každé 2 s, nejvýš tři rozkazy) uměl vyhrát už předtím, pomalejší (každých 5 s, nejvýš dva rozkazy) prohrál 56 z 60 bitev.
- **Změna:** velikost nepřátelských oddílů v `EXTRA`: brod 0,76 na 0,66, mlýn 0,76 na 0,60, tábor 0,78 na 0,62.
- **Po změně (pomalejší velitel, 5 bitev na sestavu):** smíšené vojsko 15 z 15, brod a tábor vyhraje i víc lučištníků nebo pěchota, samá domobrana prohraje všech 15. Kdo pošle v táboře všechny naráz na vlajku, prohraje (16 z 16). Kdo v brodě a u mlýna jen stojí, většinou prohraje (vyhrál 6 z 32).
- **Hráno přes obrazovku (Claude, s pauzou na rozkazy):** Dubový brod stejné vojsko jednou prohra o 36 mužů, podruhé výhra (ztráty 152 z 318); rozdíl udělala jízda do zad střelců a mečníci v protiútoku. Vévodův tábor výhra (224 z 342), pokus čelem se rozpadl a nebyl dohraný. Mlýn po změně přes obrazovku nehraný.
- **Texty:** úvod Dubového brodu sliboval peníze a nováčky za boje, které nové bitvy nemají, opraveno. Po prohře v útoku nová rada.
- **Převod tažení, odhad:** přenést přeživší, zkušenosti a zlato do `createTactics`, napojit mezibitevní obrazovku (`campaignView.ts`) na nový pohled, znovu doladit tři bitvy s přeneseným vojskem, přesunout testy a smazat staré jádro (kolem 3 700 řádků). Peníze a verbování za boje rozhodne Kuba, výchozí návrh je vynechat.

### 2026-12-26 odpoledne, taktické bitvy na všech 12 mapách
- **Pravidla:** hradba je druhé patro. Nahoru vedou schody zevnitř, žebříky a obléhací věž, dovnitř vyražená nebo zevnitř otevřená brána a díra po praku či dělu. Oddíl poslaný za zavřenou hradbu počká a vyrazí, jakmile se cesta otevře. Muži jsou jednotlivci (100 až 400 na bitvu), bojují, stojí si v cestě, utíkají a zase se řadí. Útočník vyhraje, když u vlajky udrží přesilu 20 s (v poli 35 s), obránce časem, obě strany rozprášením druhé.
- **Příprava:** rozestavení ve světlém poli, první rozkazy předem, nákup oddílů a strojů, kůly a vlčí jámy. „Znovu“ vrátí stejnou armádu.
- **Kde:** `src/sim/tactics/` (pravidla, cesty, AI), `src/view/tactics/`, `src/config/tacticsMaps.ts` (odvozené z `BATTLES`), texty `tactics.cs.ts`, čísla `TACTICS`, testy `tests/sim/tactics.test.ts`. Grafika z A, B, C převedená do TypeScriptu.
- **Balanc (AI proti AI, 2 až 3 seedy na mapu):** kdo nedělá nic, prohraje na všech 12. Hrady a města AI za hráče s nákupem vyhraje; tři bitvy v poli AI za hráče prohrává, tester Lipový mlýn jednou prohrál a jednou vyhrál. Dubový brod a vévodův tábor člověk nehrál.
- **Testeři (8 subagentů, dvě kola, každý 1 až 2 bitvy):** nejlepší momenty jsou, když plán vyjde (díra stáhne obránce, jízda projede bránou k vlajce; jízda přes brod do zad). Opraveno po nich: věž nevysypala muže, děla šla s armádou do útoku, beranidlo projelo zdí, rychlý kolaps v poli, konec uprostřed boje, neohlášené posily, vlaječky přes bojující.
- **Dluh:** karty stejných oddílů se nedají rozlišit jinak než najetím myši; vlny posil chodí pokaždé ve stejný čas; kopec v poli je daleko od vlajky; Konstantinopol byla v testu lehká, posílená o 18 %, znovu člověkem nehraná.
- **Neověřeno:** skutečný telefon, přiblížení dvěma prsty, zvuk nikdo neslyšel.

### 2026-12-26 dopoledne, pravidla repa podle skutečné hry (revize nastavení)
- **Proč:** `CLAUDE.md` popisoval hru bez bojů a starý styl a neříkal, že push na `main` zveřejňuje. Nálezy: `kuba-claude/reviews/2026-12-25-podklady-revize/kodova-repa.md`, body 3 až 6.
- **Uděláno:** `CLAUDE.md` přepsaný (módy, zveřejnění, testy, G5). `STYLE_GUIDE.md` označený jako starší styl, `PLAN.md` jako historie MVP. Nový skill `.claude/skills/verify`: adresy, tlačítka a co je správně.
- **CI:** na PR běží testy a build bez nasazení, zápis jen do `*.md` nebo `runs/` nenasazuje, PR nezruší běžící nasazení.
- **Zjištěno při ověření:** polní bitva bez najatých oddílů skončí porážkou na ticku 1, vypadá to jako zamrzlá hra. Je to záměr (hra na to v textu upozorňuje), zapsané ve skillu.
- **Ověřeno:** testy 173/173, build, Chromium 1440 a 390 px: menu, kampaň, krize, bitvy, tažení a zkušební A, B, C bez chyb v konzoli. **Neověřeno:** nasazení z `main` s novým `ci.yml` (uvidí se až po merge).

### 2026-12-26 noc, bitvy od začátku: zkušební A, B, C
- **Kuba:** „hra je slabá, furt, na ty bitv začni možná od začátku nevim“; „udělej třeb 30 VERZÍ, zadej to různě nastaveným subagentům … hodnoŤ subagenty, zapracuj, kombinuj“.
- **Diagnóza staré verze:** pár oddílů leze po prázdné mapě, hráč jen vybírá a posílá, výsledek rozhodují neviditelné násobky, nic se neláme, panel zabírá čtvrtinu obrazovky. Přidávání funkcí to dvakrát nespravilo.
- **Postup:** 6 různě zaměřených subagentů, 30 jader bitvy; 3 kritici (hráč, Kubův vkus, systémy). Shoda na třech, postavené jako samostatné jednostránkové hry.
- **A Vpusť je dál:** 500 nájezdníků teče hradem, ťuknutím otevíráš a zavíráš brány, podržením a tahem shodíš jednu ze tří věží, tahem rozestavíš tři své skupiny (kopí, luky, těžkooděnci). Zavření nepřátelé se vzdají a zabírají místo.
- **B Shoďte na ně kapli:** pohled z boku, trháš kusy vlastního hradu a házíš je přes hradbu; každá stavba do té doby něco dělá.
- **C Korouhev:** 600 mužů v poli, jezdíš s korouhví; kde jsi, tam drží, držením na místě se nadechnou, puštěním vyrazí.
- **Kde:** zdroj `prototypes/bitvy/<jméno>/src`, stránky `public/bitvy/<jméno>/` skládá `node scripts/build-bitvy.mjs`. Bez Phaseru a bez vazby na `src/sim`; vybraná se přepíše do pravidel repa (TypeScript, `balance.ts`, `*.cs.ts`).
- **Boti (výhry, rozumný hráč / nejlepší hloupá strategie):** A na výšku 69 % / 0 %, na šířku podle rychlosti reakce 21 až 100 % / 0 %; B 68 % / 15 % (měřil subagent); C 58 % / 21 %. Nedělat nic vždy prohraje.
- **Dluh:** A na šířku má skok v obtížnosti (bot s reakcí 0,55 s vyhraje jen 21 %, pomalejší i rychlejší víc), příčina nezjištěná. B skoro vždy skončí s hradem skoro celým rozebraným.
- **Ověřeno:** A a C odehrané skriptem myší (1440 px) i dotykem (390 px) od titulu do konce, B totéž subagent; menu, vstup a návrat; konzole bez chyb. **Neověřeno:** člověk, skutečný telefon, zvuk nikdo neslyšel.

### 2026-12-25 večer, bitvy: obranná výbava, terén, detail (Zerg it, položka 4c)
- **Kuba:** „bitvy podle plánu, sekce 4 a 5 (detail jednotek a terénu, mechanika a hustota jako v budovatelských strategiích, vlastní, nic nekopírovat)“; „hcme dělat použitelné věci“. 4a, 4b (kopec) a celá 5 byly hotové 19. 12., dodělané zbylé 4b, 4c, 4d.
- **Uděláno 4c, obranná výbava** (`BATTLE.works`, příkaz `work`, `canBuild`, `runWorks`): kotel na hradbě nebo bráně (4 dávky, musí u něj být lidé), palisáda (zdrží útočníky, zhorší jim boj, raní koně, časem ji rozsekají; i do průlomu), vlčí jámy (dva oddíly přijdou o 14 % a na 3 s uvíznou), oprava hradby (300 z 600). V obléhání za body (100 na začátku, 20 za minutu), v polních bitvách za zlato vojska, tam jen palisáda a jámy. Staví jen hráč, který brání. Před bitvou je pauza na přípravu s tlačítkem „Začít bitvu“ (stavba hned), za boje stavba trvá a chce vlastní lidi do 7 polí.
- **Uděláno 4b:** bažina (`m`) a brod (`%`): pomalu, údery za 80 %, jízda nenabere rozběh. Tři brody u Dubového brodu, severní brod u mlýna, dva u vévodova tábora, bažiny u řek.
- **Uděláno 4d a detail:** nepravidelné břehy s rákosím, měkké okraje rozryté země a kopců, trsy, kameny, květiny, bloky domů rozdělené na jednotlivé domy s okny a dveřmi, sudy a dřevo u zdí, stany ve vévodově táboře. Oddíl má až 15 figurek (dřív 10), nestojí v mřížce a při úderu vykročí.
- **Balanc (AI za hráče, 8 seedů):** pomalý brod shlukl nepřítele a shodil Dubový brod z 8/8 na 2/8 výher; vyrovnané záměnou Vévodovy pěchoty `foot5` za 16 kopiníků (zase 8/8, nepřetržitě 7/8, samá jízda dál prohraje). Obléhání s rozumným stavitelem: v Brně, Konstantinopoli a na Vítkově přežije víc mužů, Karlštejn 8/8 místo 7/8. Hráč, který v poli jen drží linii, prohraje i s kůly, ale nepříteli zbude zhruba o čtvrtinu až polovinu méně mužů.
- **Dluh balancu:** AI jako obránce vybíhá ze své linie, takže jí palisáda často škodí (Dubový brod s kůly 0 až 1/8, Alesie po vlnách 5/8 místo 8/8). Zdržení nepřítele shlukne a zaútočí najednou. Jak to vychází člověku, ukáže hraní.
- **Rozhodnuto (Claude):** AI výbavu nestaví ani nepoužívá, když brání proti hráči (útočné bitvy jsou vyladěné bez ní).
- **Router:** ve vloženém náhledu (iframe) odkazy menu přepínají obrazovku na místě, mimo rám beze změny.
- **Ověřeno:** testy 173/173, build, Chromium 1440 px a emulace iPhone 13 (stavba klikem i ťuknutím, začátek bitvy, tah, tažení, útočná bitva bez výbavy), snímky 8 bitev, konzole bez chyb.
- **Neověřeno:** hraní člověkem od začátku do konce, skutečný telefon.

### 2026-12-19 pozdě večer, 3a mapka města a 1b swipe (Kuba z mobilu: „A hradní hra, aspoň jedno Fable, jeď!“)
- **Vybráno:** z plánu 8. 12. zbývaly bez Kubova rozhodnutí 3a (mapka) a 1b (swipe). Otázka mapky je v Ke schválení bez odpovědi, stavěno podle doporučení: přepínač Pohled / Mapa, na mobilu obojí pod sebou.
- **Uděláno 3a:** každá krize má mapku shora (G5 pixel, kreslená v kódu, `src/view/procgen/citymap.ts`): hradby s branami a věžemi, 5 až 7 čtvrtí domů, kostel se hřbitovem, hrad, řeka. Mění se každé kolo: mor značí domy nemocných křížem a šíří se od kupecké brány, mráz ukazuje domy bez topení (od chudiny) a zamrzlé mlýny, hlad hladové domy a pole (po žních zezlátnou), požár hořící domy a spáleniště od středu Malé Strany k Hradu, obležení průlomy v hradbách po úsecích a švédský tábor, který řídne. Hroby u kostela přibývají s mrtvými, při vzpouře dav s pochodněmi na náměstí. Vyhlášky se propisují (boudy za řekou, jámy za hradbami, pařezy v lese, saně na ledu, řetěz s vědry). Ťuknutí na čtvrť: jméno, stav v číslech nebo slovech, jedna věta.
- **Model:** simulace dál počítá jen město celé; `src/sim/crisis/districts.ts` čistě rozlévá celková čísla do čtvrtí podle pořadí (`rank` v `src/config/citymap.ts`), součet čtvrtí vždy sedí na číslo města. Texty `src/config/citymap.cs.ts`. Balanc se nezměnil (jen pohled), sweep nebylo třeba pouštět.
- **Fakta:** vymyšlená města mají vymyšlené čtvrti. Praha 1541 a Brno 1645 jen obecné popisy a místa z `docs/scenare-fakta.md` (Hradčany 42 domů, desky zemské, Špilberk a miny, Petrov, Židovská brána, jezuitská kolej). Mapky jsou schematické a je to na nich napsané; rozložení Brna (Špilberk na západě, Petrov na jihozápadě, kolej na severovýchodě) je z obecné znalosti, ne z rešerše.
- **Uděláno 1b:** prosbu se dvěma volbami jde na dotyku odtáhnout: doleva první volba, doprava druhá (90 px), karta jede s prstem, pod volbami nápověda se šipkami. Tlačítka zůstala.
- **Oprava:** `testTimeout` 30 s (test Alesie v nepřetržitém režimu trvá na pomalém stroji přes výchozích 5 s a padal).
- **Rozhodnuto (Claude):** výchozí je Pohled, volba se pamatuje (localStorage `crisisView`). Čísla `rankPull` a `household` jsou u mapky v `citymap.ts`, ne v `balance.ts`: neovlivňují hru, jen kresbu.
- **Ověřeno:** testy 163/163 (součty čtvrtí celou krizí, pořadí šíření, čistota pohledu, jména), build, Chromium desktop 1440 px (všech 5 krizí, týdny 5 až 9, přepínač, klik na čtvrť, konec krize) a mobil 390 px s dotykem (obojí pod sebou, ťuknutí na čtvrť, swipe doprava zvolil druhou volbu, žádný vodorovný posun), konzole bez chyb.
- **Neověřeno:** jak mapka působí na Kubu (styl, čitelnost značek); swipe na skutečném telefonu (jen emulace dotyku); na mobilu je před zprávou purkmistra o jednu obrazovku víc obrázků.

### 2026-12-19 noc, tažení: tři polní bitvy za sebou
- **Uděláno:** v menu u bitev karta „Tažení proti vévodovi“ (`?play=tazeni`): 1. Bitva u Dubového brodu (bráníš), 2. nová Bitva u Lipového mlýna (bráníš mlýn u náhonu, nepřítel přijde z východu přes most, pak od severu brodem a z jihovýchodu), 3. nový Útok na vévodův tábor (útočíš v zimě přes potok s mostem a dvěma brody na tábor na návrší za příkopem, vévodovi se vrací píce ze severu). Mezi bitvami obrazovka: kdo přežil (muži, hvězdy veteránů), padlé oddíly, zlato, co přijde dál, „Pokračovat v tažení“. Po prohře „Zkusit bitvu znovu“ se stejným vojskem a zlatem. Konec: „Tažení vyhráno“ a kdo se vrací domů. Bitvy 2 a 3 jsou hratelné i samostatně.
- **Pravidla tažení (Claude):** přeživší jdou dál s muži a zabitými (veteránství), mezi bitvami se vrátí polovina raněných (`BATTLE.campaignHeal`), zbylé zlato plus odměna 500 (`campaignReward`) je rozpočet další bitvy; přenesené oddíly nejde propustit za peníze (jinak by šlo prodat zraněné za plnou cenu). Jen v paměti, reload začne znovu (ukládání je na seznamu Nedělat).
- **Sim:** `createBattle(..., carry)`, `survivors`, `nextCarry`; v polních bitvách AI obránce vždy hlídá korouhev a útočník postupuje (dřív podle toho, za koho hraje hráč); AI nepřítele u vlastní korouhve se od ní nevzdálí víc než 5 polí (`keeperReach`), jinak se dala vzít jedním obchvatem. Mapy generuje `scripts/campaign-maps.py`.
- **Balanc (AI za hráče):** mlýn 800 zl., tábor 800 zl. samostatně; smíšené vojsko vyhraje, samá jízda u tábora a malé vojsko prohraje; celé tažení s rozumným nákupem (nejdřív pěchota) vyhrané 6 z 6 seedů, se střelci navíc mlýn padá. Dluh: u tábora vyhraje i masa domobrany nebo kopiníků, z tažení přijdeš s velkým vojskem a tábor padne asi za 2 minuty; doladit hraním.
- **Ověřeno:** testy 158/158 (přenos, nejde propustit, vévoda drží korouhev, složení vojska, celé tažení), build, prohlížeč: celé tažení proklikané (najímání s přenesenými, mezihra, prohra a znovu, vítězství, závěr), karta v menu.

### 2026-12-19 noc, krok 3: přehlednost bitvy
- **Uděláno:** minimapa vlevo dole (když je mapa větší než obrazovka): terén, tvoje oddíly modře (vybrané zlatě), nepřítel červeně, tábor průsvitně, korouhev, rámeček výřezu; klik na ni přesune pohled. Najetí myší na kterýkoli oddíl ukáže kartičku: jméno, čí, druh, muži, morálka, postoj, veteráni, silní a slabí proti komu. Veteráni mají hvězdy u pruhu síly. Dlouhá nápověda schovaná za „?“, dole jen jedna věta. Nováček za boje naskočí na nejbližší volné místo u korouhve, kde není boj (dřív se objevil v první linii).
- **Ověřeno:** testy 149/149, build, prohlížeč (polní bitva: minimapa, kartička vévodovy pěchoty, nápověda).

### 2026-12-19 noc, krok 2: vévoda bojuje jako vojevůdce
- **Uděláno:** útočník v polní bitvě má vlastní AI: pěchota postupuje v linii k tvé korouhvi (kdo předběhne, počká), střelci jdou za ní a střílí zpoza ní, jízda objíždí bokem (7 polí před korouhví, 9 do strany) a padne na tvé střelce, každý oddíl se pustí do nepřítele do 6 polí a přednostně do druhu, který porazí.
- **Balanc polí:** střelba v polních bitvách ×2 (proti pěchotě na otevřeném poli; bez toho vyhrávala masa levné pěchoty), domobrana zdražena na 25, jízda ×1,6 na domobranu, vévodovi ubral jeden oddíl pěchoty. Měřeno AI proti AI na 3 seedech: smíšené vojsko, kopiníci, mečníci, domobrana i lučištníci vyhrají, samá jízda prohraje. Pro člověka spíš střední obtížnost; doladit hraním.
- **Ověřeno:** testy 149/149, build.

### 2026-12-19 noc, Kuba: „ještě to pushn, udělej to 20x lepší“; krok 1 hloubka boje
- **Push:** vše bylo na `main`, poslední deploy zelený.
- **Moje hraní polní bitvy (bez AI):** chumel, oddíly bojují po kouskách, není vidět kdo s kým, jízda nemá náraz, nováček se objevil v první linii, spodní lišta zabírá čtvrtinu obrazovky. Z toho plán: hloubka boje, chytřejší vévoda, přehlednost (minimapa, čáry rozkazů, info), tažení.
- **Uděláno:** v polních bitvách rána do boku ×1,35, do týlu ×1,7 (podle toho, kam oddíl hledí); jízda po rozběhu 3 polí udeří nárazem (×2,2 a k tomu kus síly cíle, morálka −12), kopiníci zepředu náraz odrazí a jezdci ztratí 12 %; útěk oddílu sebere přátelům do 4 polí 7 morálky (může strhnout další); veteráni po 10, 30, 60 zabitých o 10 % silnější za úroveň.
- **Rozhodnuto (Claude):** nové mechaniky jen v polních bitvách. Každá z nich zvlášť překlopila některou obléhací bitvu (Orléans, Karlštejn, Gaillard, Vítkov), ty jsou vyladěné na hraně. Dluh: sjednotit, až se obléhání přeladí.
- **Ověřeno:** testy 149/149 (boky, náraz do lučištníků, kopí proti nárazu, veteráni), build.

### 2026-12-19 večer, krok 3: velká polní bitva s vlastním vojskem
- **Uděláno:** nová bitva „Bitva u Dubového brodu“ (vymyšlená, štítek „vymyšlená bitva, skutečné zbraně“): mapa 48 × 28 s řekou, třemi brody a mosty, lesy, vesnicí, tvůj tábor s korouhví na kopci. Vévoda má 14 oddílů a dvě vlny (5 a 6 oddílů). Před bitvou si za 900 zlatých najmeš vojsko ze 7 druhů (karta každého druhu: muži, výdrž, rychlost, dostřel, zbroj, silní a slabí proti komu, cena), za boje přichází 60 zlatých za minutu a nováčci se cvičí podle druhu 4 až 15 s, pak stojí v táboře. Nováčci mají jména „Kopiníci 3“.
- **Sim:** `muster` u scénáře, příkazy `recruit` a `dismiss`, `gold`, `training`; polní AI pro stranu s korouhví (střelci drží místo, pěší jdou na nejbližší hrozbu do 12 polí od korouhve a přednostně na druh, který porážejí, a za příjem verbuje protitypy). Ladění: smíšené vojsko vyhraje, jen lučištníci nebo jen jízda prohrají; kopiníci zdraženi na 40 a slabší, pěchota ×1,3 na kopiníky. Pozor: AI se samými kopiníky nebo samými mečníky taky vyhraje (díky verbování protitypů), ověřit hraním.
- **Ověřeno:** testy 146/146, build, prohlížeč: najímání v úvodu (plus, minus, pokladna), start, lišta verbování, nováček ve výcviku.

### 2026-12-19 večer, krok 2: ovládání myší jako v žánru
- **Uděláno:** levé tlačítko vybírá oddíl, tažení levým kreslí rámeček a vybere všechny vlastní oddíly v něm, Shift přidává a ubírá; pravý klik je vždy rozkaz (jdi, útoč), pravé nebo prostřední tlačítko posouvá mapu; Ctrl/Cmd + číslo uloží skupinu, číslo ji vybere, Esc zruší výběr. Víc oddílů najednou drží rozestavení kolem cíle (stažené na 3 pole, `BATTLE.formationSpan`). Postoje: Drž místo (nehne se, bojuje s tím, kdo přijde), Braň (výchozí, do 3 polí), Útoč (sám vyráží do 8 polí), simulace `stance`. Dotyk beze změny (ťuknutí).
- **Ověřeno:** testy 141/141 (postoje), build, prohlížeč Alesie: rámeček vybral 6 oddílů, pravý klik je poslal v rozestavení, postoj Útoč na všech 6, skupina 1 uložená a vyvolaná.

### 2026-12-19 večer, nová priorita od Kuby: velké bitvy, ovládání jako v žánru, jednotky s vlastnostmi
- **Kuba (přes rozcestník):** „chtěl jsem detailnější ty velké bitvy, ovládání jako Stronghold, různé jednotky a jejich vlastnosti“. Žánr jen jako reference ovládání, jména, grafika a mapy vlastní.
- **Krok 1, jednotky:** nové druhy kopiníci (levní, pomalí, ×2,5 proti jízdě), mečníci (pancíř: v boji projde 70 % ran, šípů 55 %; ×1,3 až 1,5 proti pěchotě, domobraně, kopiníkům), kušiníci (dostřel 6, pomalé nabíjení, šipka prorazí pancíř: zůstane jen 30 % jeho ochrany). Každý druh má `armor`, `cost` a `train` (sekundy výcviku), protitypy v jedné tabulce `BATTLE.vs` (jízda ×1,5 na střelce a stroje, ×1,7 na mečníky). Staré bitvy beze změny. Kresba všech tří ve všech výstrojích, ikony, přehled `?play=units`.
- **Ověřeno:** testy 140/140 (souboje 1 na 1 na 3 seedech: kopí porazí jízdu, jízda střelce a kušiníky i mečníky, mečníci kopiníky a pěchotu), build, přehled jednotek v prohlížeči.

### 2026-12-19 večer, 4b kopec v bitvách
- **Stav terénu:** les už kryl před šípy a zpomaloval, hrubý terén zpomaloval, hradby a věže přidávaly dostřel. Nově dlaždice kopec (`h`): střelci na něm dostřelí o pole dál (`BATTLE.hillRange`), do kopce se jde pomaleji (0,75). Kreslí se jako světlejší plošina se stínem na jižním a východním svahu.
- **Mapa:** jen Vítkov (srub na hřebeni, kolem něj kopec); jiné mapy beze změny, ať se nehne balanc. Test dostřelu z kopce, bitvy dál projdou „kdo jedná, vyhraje“ (testy 135/135).
- **Neověřeno:** jestli je kopec na první pohled čitelný (vrstevnice jsou jemné); bažina a brod nejsou (chtělo by nové mapy).

### 2026-12-19 večer, 2d nenadálé události z vyřazených vyhlášek
- **Uděláno:** 9 vyřazených vyhlášek se vrací jako prosby v prázdných týdnech: mor chléb pro chudé (7.) a pálení domů (9.), mráz cenový strop (4.) a zákaz kořalky (8.), hlad výlov rybníků (3.) a hrách na úhoru (6.), požár strhat šindele (2. hodina), obležení šindele a voda na půdy (5., doložené) a kázání na hradbách (9., kaplan, ne Středa: u skutečné osoby nic nevymýšlím). Tři postavy na ně reagují.
- **Balanc:** sweep beze změny pořadí („všechno zapnout“ nikde nejlepší), testy 134/134.
- **Ověřeno:** build, prohlížeč (obležení 5. týden: nová prosba s „Věděli jste?“ a šipkami).

### 2026-12-19 večer, 1c postavy se ozývají
- **Uděláno:** týden po zodpovězené prosbě se ve zprávě purkmistra ozvou postavy, které o ni stály (portrét + jedna věta, zelená spokojenost, červená zlost); postoj v kartě postavy se počítá z týchž odpovědí. Zatím jen hlas, bez herního dopadu (Reigns-like dopad by chtěl Kubovo slovo).
- **Ověřeno:** testy 134/134, build, prohlížeč (mor, 4. týden: purkmistr reptá, stráže chválí odmítnuté kupce).

### 2026-12-19 večer, 3d kronika vlády
- **Uděláno:** každé kolo si pamatuje vyhlášky v platnosti a zodpovězenou prosbu (`WeekLog.on`, `answer`); na konci krize „Kronika tvé vlády“ nad „Jak to bylo doopravdy“: řádek za každý týden nebo hodinu, kdy se něco rozhodlo, zemřeli lidé nebo přišel útok. Test zápisu kroniky.
- **Ověřeno:** testy 134/134, build, prohlížeč (mor dohraný do konce, 3 hvězdy, kronika čitelná).

### 2026-12-19 večer, 1a prosby jako karta (podle tipu „směr, čísla po rozkliknutí“)
- **Uděláno:** prosba má portrét prosebníka (postava, která o ni stojí), u voleb šipky ▲ až ▲▲▲ podle velikosti dopadu místo čísel, závorky s čísly v textu voleb schované; odkaz „Ukázat přesná čísla“ přepne na čísla a hra si volbu pamatuje (localStorage). Kdyby Kuba v dotazníku chtěl čísla vždy, stačí výchozí `showNumbers` na true.
- **4a:** figurky v oddílu už ve hře jsou (bitvy 5. 12., až 10 mužů v sestavě), nic nového.
- **Ověřeno:** testy 133/133, build, prohlížeč (mor, kupci u brány: šipky i čísla).

### 2026-12-19 večer, 5a až 5c nepřetržitý útok v bitvách
- **Uděláno:** v bitvách s nepřátelskými posilami (Brno, Trója, Alesie, Konstantinopol, Vítkov) úvod nabízí „Po vlnách“ / „Nepřetržitý útok“ (tip z dotazníku: stejné bitvy, jiné tempo). Nepřetržitě: celé vojsko stojí od začátku průsvitně v táboře na mapě a odchází po jednom oddílu, vlna z času T začíná v 0,8 T a další oddíl jde každých 6 s (`BATTLE.continuous`). Tábor AI ani automatická palba neberou za cíl; kdo do něj hráč vlastním rozkazem střelí, ten oddíl hned vyrazí. Hláška vlny se ukáže, když vyrazí první oddíl. Režim volí i reálný čas.
- **Balanc (5c):** test „kdo jedná, vyhraje; kdo nic nedělá, prohraje“ i pro nepřetržitý režim, 3 seedy. 0,6 a 0,9 nevycházely (Alesie, Vítkov, Konstantinopol), 0,8 / 60 ticků projde všech 5. Dřív se tábor dal ostřelovat, AI obránci ho rozbudili a celé vojsko útočilo naráz.
- **Ověřeno:** testy 133/133, build, prohlížeč (Alesie: volba v úvodu, tábor na celé mapě). **Neověřeno:** hraní člověkem v nepřetržitém režimu, mobil.

### 2026-12-19 podvečer, 3b hlavní postavy s proklikem
- **Uděláno:** v každé krizi pod zprávou purkmistra „Hlavní postavy“ (3 až 4): generovaný pixelový portrét (`src/view/procgen/portrait.ts`), po kliknutí karta: co chce, jak to bylo (u vymyšlených měst skutečný úřad, u Brna skutečné osoby: de Souches, Středa, Ogilvy, Torstensson; jen z rešerše) a postoj k tobě podle toho, jak jsi odpověděl na jejich prosby (`src/config/people.cs.ts`, pole `likes`). Test hlídá, že `likes` míří na existující prosby a volby.
- **Ověřeno:** testy 127/127, build, prohlížeč 375 px (mor) a desktop (obležené Brno, postoj se po odpovědi změnil). **Neověřeno:** jak portréty působí na Kubu; postavy zatím nemají vlastní prosby navíc (1c).

### 2026-12-19 odpoledne, 3c „Věděli jste?“
- **Uděláno:** u 15 vyhlášek a 11 proseb ve všech 5 krizích rámeček „Věděli jste?“ s jednou větou reálie, jen z `docs/scenare-fakta.md` (`src/config/facts.cs.ts`; co rešerše nemá, nemá ani větu). Na mobilu se hlavička Vyhlášky zalamuje.
- **Ověřeno:** testy 126/126, build, prohlížeč desktop a 375 px (obležené Brno).

### 2026-12-19 odpoledne, sobotní plán: vyhlášky jako přepínače (boční session z víkendové hlavní)
- **Stav:** `projekty.md` byl zastaralý (29. 11., výběr grafiky); platí tenhle LOG (G5 vybraná 30. 11.). Řádek opraven. Design artefakt nemá žádné komentáře.
- **Otázky Kubovi:** 4 otázky v Ke schválení, deck Denní 19. 12. (`hra-1219-*`): brzda vyhlášek, čísla vs směr dopadů, mapka, nepřetržitý režim. Stavím podle tipů, dokud neodpoví.
- **Uděláno (2a až 2c):** každá krize má 5 vyhlášek, každá jde zapnout a vypnout, limit 3 zrušen. Brzda (tip „peníze + klid“): poplatky zůstávají, k tomu únava konšelů: 3 vyhlášky zdarma, čtvrtá −2,5 klidu týdně, pátá −7 (`CRISIS.fatigue`). Vyřazené: mor brány, chleba, pálení domů, stráže; mráz cenový strop, ruční mlýnky, palivo chudým, zákaz kořalky; hlad cenový strop, rybníky, hrách; požár šindele, hlídky; obležení šetřit prachem, kázání, střechy, kryté cesty (texty zůstaly ve `scenarios.cs.ts`, kdyby se vracely jako prosby, 2d).
- **Balanc:** `tests/crisis/sweep.test.ts` (`SWEEP=1`) projde 32 kombinací × 5 seedů × 3 způsoby odpovědí. Všech 5 zapnutých: mor 18./32 (40 % výher), mráz, hlad a obležení poslední, požár 4. Kombinací se 3 hvězdami průměrně: mor 2, mráz 4, hlad 5, požár 2, obležení 0 (obležení chce střídat vyhlášky podle týdnů, statická sada max 1,9).
- **Rozhodnuto (Claude):** fatigue [0,0,0,0,2.5,7] místo mírnějších variant: tři vyhlášky drží starý balanc všech krizí (testy beze změny), mor s 6 byl pořád nejlepší „všechno zapnout“.
- **Ověřeno:** testy 126/126, build, prohlížeč (mor: 5 zapnutých, „konšelé nestíhají: −7 klidu týdně“). **Neověřeno:** mobil 375 px, hraní člověkem.

### 2026-12-08, Kubova zpětná vazba: quick win + plán na sobotu (boční session)
- **Kuba:** inspirace Reigns, bitvy víc promakat (detail, víc jako Stronghold), tahy s nabídkou přeskočit na další útok vs nepřetržitý reálný čas, vyhlášky jako 5 přepínačů + nenadálé události místo výběru 3, hezčí a edukativnější hlavní karta krize (mapka, postavy s proklikem). „Jen quick wins, zbytek sepiš.“
- **Uděláno:** v bitvách, když na poli nezbude nepřítel schopný boje a další vlna teprve jde, tlačítko „Vlna odražena · Přeskočit k dalšímu útoku (za m:ss)“ (tahy i reálný čas; simulace proběhne naráz). Bitvy Brno, Trója, Alesie, Konstantinopol, Vítkov.
- **Plán:** `docs/plan-zpetna-vazba-2026-12-08.md` (kroky S/M/L, otázky pro Kubu, pořadí pro sobotu).
- **Rozhodnuto (Claude):** vyhlášky jako přepínače nejsou quick win (limit 3 nese balanc všech krizí), jdou do plánu.
- **Ověřeno:** testy 126/126 (nový test: nabídka jen při prázdném poli, skok přesně na tick vlny), prohlížeč desktop (Alesie) a mobil 375 px (Konstantinopol). **Neověřeno:** na živé hře po nasazení Pages.

### 2026-12-06 00:50, z dotazníku (Ke schválení #vysledky a #zapadle)
- **Kuba v dotazníku:** co dál = „Přidat zvuky“. Další krok: zvuky do bitev a krizí (jemné, s vypínačem).

### 2026-12-05 odpoledne a večer, smyčka hratelnosti (4 kola, 5 čerstvých kritiků, žádný PASS)
- **Zadání (Kuba přes hlavní session):** do 21:00 vylepšovat po kolech, hloubka a hratelnost před novými scénáři.
- **Kolo 1:** kritik v prohlížeči (srozumitelnost 6, zpětná vazba 5, mobil 5) a kritik se skripty (balanc krizí 4, bitev 6). Opraveno: bitvy mají ticker událostí, karty padlých zůstávají, kamera začíná na vlastním vojsku, noční mapy jsou čitelné, vybraný oddíl má jméno a výrazný kroužek, u oddílů ikona druhu, na mobilu velké tlačítko kola. Krize: cíl a prohra v úvodu, čistý příjem pokladny, zásoby podle skutečné spotřeby, řádek „proč se změnil klid“, štítky účinků u vyhlášek. Balanc: mor a obležení jdou vyhrát víc způsoby (77 % a 82 % proher přes všechny sady vyhlášek místo 98 %), požár mírnější a klid ovlivňuje hašení, hlad nejde vyhrát jednou vyhláškou a snědené osivo bolí, bitva nekončí čekáním na děla, vlajka se obsazuje 30 s, zaseknuté oddíly dostanou „stůj“, střelci neslézají z hradeb, Konstantinopol kratší.
- **Kolo 2:** přeladěné prosby, Trója má druhou fázi (Aeneás se zálohou), čitelnější mušketa. Kritik (srozumitelnost 7, zpětná vazba 6, mobil 4): na mobilu byla mapa vycentrovaná prohlížečem a nešla posunout k vlastní pevnosti (opraveno, ověřeno na 375 px), prosby chyběly v rozpisu klidu (opraveno), pokladna v obležení bez příjmu (opraveno), ikony druhů malé (zvětšeny), zadání Tróje vedlo k prohře (přepsáno: nejdřív vojsko k bráně).
- **Po kole 2:** Trója: obránci se po nočním poplachu budí 15 s a je jich o něco míň, takže i hráč, který jen splní zadání, vyhraje asi za 97 s (měřeno skriptem na 3 seedech; předtím prohrával). Obležené Brno má dvě nové prosby v prázdných týdnech (zběh, schované obilí; v kartě označené jako domyšlené).
- **Kolo 3 (kritik: nikdo se nezasekne, ale hráče mate rozpis klidu, skryté ceny proseb a zadání Tróje; FIX):** rozpis klidu se vždy sečte, tlačítka proseb ukazují každý dopad, tlačítko dalšího kola je na mobilu pořád dole, velká oznámení o průlomu a ztrátě oddílu.
- **Kolo 4 (kritik: požár ANO, mobil ANO, Trója NE; FIX):** v Tróji hráč podle zadání prohrál, protože oddíly na pochodu se nebránily. Opraveno: útočící hráčovy oddíly se na pochodu brání a vlajku bere oddíl do 2 polí od ní (dřív 1,6, oddíly při boji odjely). Skript „otevři bránu, pak jeden rozkaz k vlajce“ vyhraje na 3 seedech za 81 až 88 s. Tohle už čerstvý kritik nehrál.
- **Dluh:** pravidlo „na pochodu se braň“ platí jen v bitvách, kde hráč útočí; zapnuté pro obránce nebo AI překlopilo Karlštejn, Alesii a Konstantinopol. Chce vyvážit a sjednotit.
- **Chyba procesu:** před limitem jsem pushnul stav s jedním padajícím testem (řetěz příkazů test nehlídal), nasazení se zastavilo; opraveno hned po obnovení.
- **Ověřeno:** testy 124/124, mobil Vítkov po opravě kamery. **Neověřeno:** žádné kolo neskončilo PASS; opravy po posledním kritikovi už nikdo čerstvý nehrál; délka Tróje s druhou fází; obtížnost pro člověka.
- **Kde pokračovat:** `runs/2026-12-05-hratelnost/stav.md` (Trója, prosby v mrazu, hromadění zlata, prázdné týdny v krizích).

### 2026-12-05, bitvy: podrobnější grafika (Kuba: „ty bitvy chci podrobnější, detailnější design těch jednotek atd“)
- **Rozhodnuto (Claude):** směr G5 zůstává (je vybraný), mění se rozlišení a míra detailu, nové směry nenavrhuju. Bitvy jedou v rozlišení kampaně (32 px na dlaždici místo 16) a berou z kampaně terén a stromy podle ročního období.
- **Uděláno:** jednotky 18 × 26 px místo 5 × 8: výstroj podle strany a doby (`look`: Římané, Galové, Achájci, Trójané, středověk, Sasové, husité, Byzantinci, Osmané, třicetiletá válka), štíty, přilby, zbraně, krok a útok, natočení k nepříteli, jízda s čabrakami, korouhev u každého oddílu (velitelská se zlatým lemem), padlí zůstávají ležet. Stroje: beranidlo s kývajícím trámem, trebuchet s ramenem, dělo se zákluzem. Mapa: hradby s ochozem, cimbuřím a přední stěnou, kulaté věže, brány s kováním, palisády, šindelové střechy s komíny, vržené stíny, břehy, sráz, každá bitva má roční období (Gaillard v zimě). Efekty: salvy šípů, dým z mušket, dopady koulí.
- **Kamera:** bitva se už nemusí vejít celá: přiblížení 1× a 2× v celých pixelech, posun tažením, šipkami nebo WASD, kolečko mění přiblížení, tlačítko Celá mapa. Výchozí je nejbližší přiblížení, při kterém je vidět slušný kus pole.
- **Přehled jednotek:** `?play=units` (odkaz v menu pod bitvami): všechny výstroje a druhy zvětšené 4×, aby šly komentovat bez hraní.
- **Ověřeno:** testy 124/124 (simulace se neměnila), prohlížeč desktop (Brno, Alesie v 1× a 2×), mobil 375 px (Konstantinopol), přehled jednotek. V náhledu 39 snímků za sekundu.
- **Neověřeno:** jak detail působí na velkém monitoru a na skutečném telefonu; výkon na slabším stroji.
- **Další krok:** Kubovy komentáře k jednotkám (nejlíp nad přehledem jednotek): co zvětšit, zjednodušit, která doba se nepovedla.

### 2026-12-05, scénáře kolo 5 (Kuba: „jeď dál“)
- **Uděláno:** krize Obležené Brno (obléhání 1645 zevnitř po týdnech: hradby, prach, obilí, výpady, posily, dva velké útoky, nový konec „město padlo“). Bitva Vítkov 1420 (srub s 26 muži a 3 ženami, sráz jako neprůchodná dlaždice, posila přes vinice). Na mobilu přepínač Celá mapa / Přiblížit. Sruby a valy se kreslí dřevěné (Vítkov, Alesie).
- **Rozhodnuto (Claude):** zvuky nedělám, v „Nedělat“ pořád jsou a je to Kubovo rozhodnutí. První velký útok v 11. týdnu obležení je domyšlený (skutečný generální útok byl jeden, 15. 8.) a karta to říká. Žižka na Vítkově jen jako tradice.
- **Nezávislá kontrola kol 4 a 5, opraveno:** požár končil skoro vždy „vzpourou“ místo spáleništěm (teď rozhoduje jen to, co stojí); oheň nešel uhasit před 12. hodinou; padlí z proseb se nepočítali mezi mrtvé; hvězdy obležení se počítaly z posádky bez posil; chybějící prach neměl mimo útok žádný účinek; texty: „krále Zikmunda“ (císař až 1433), Torstensson bez hodnosti, Vercingetoriga, se žebříky, vlastní hlášky pro požár a obležení místo morových, „3 ženy“ místo „3 muži“.
- **Ověřeno:** testy 124/124, prohlížeč desktop, mobil 375 px (požár, Alesie, Vítkov). Simulace bitvy stojí pod 0,3 ms na tick; pomalý běh v náhledu byl přiškrcený panel.
- **Neověřeno:** obtížnost pro člověka; část faktů u Alesie a Konstantinopole je z obecné znalosti, ne z rešerše (označeno [K] v `docs/scenare-fakta.md`).
- **Další krok:** Kubovo hraní. Otevřené rozhodnutí pro Kubu: zvuky ano, nebo ne.

### 2026-12-05, scénáře kolo 4 (Kuba: „go again“)
- **Uděláno:** krize Požár 1541 (Malá Strana a Hradčany, tahy po hodinách, vítr, strhávání domů, vozy se sudy; prosba o desky zemské: zachránit je stojí domy; hořící panorama). Bitvy Alesie (bráníš dva valy proti útoku zvenku i z města, tři vlny, Caesar s aurou, Labienus přijde s posilou) a Konstantinopol 1453 (noční poslední útok ve třech vlnách, dvě zdi, Kerkoporta jako sporná pověst).
- **Rozhodnuto (Claude):** čas dne požáru rešerše nemá, proto v textech není; počet domů ve hře (240) je domyšlený a karta to říká. Výhra v Konstantinopoli je označená jako změna dějin.
- **Ověřeno:** testy 117/117 (požár: nečinnost zničí skoro vše, vědra + zvony + sudy dají 3 hvězdy, desky stojí domy; obě nové bitvy v testu „kdo jedná, vyhraje; kdo nic nedělá, prohraje“), prohlížeč desktop. Konstantinopol je těžký: AI obrana vydrží ve 2 ze 3 seedů.
- **Neověřeno:** obtížnost pro člověka pořád jen odhad z AI; mobil u nových scénářů jsem nezkoušel (stejné obrazovky jako dřív).
- **Další krok:** Kubovo hraní a dojmy; pak zvuky a výběr víc oddílů tažením, případně krize + bitva dohromady (obležené město zevnitř).

### 2026-12-04 večer, scénáře: krize a bitvy (boční session)
- **Kuba:** „seš vládce nějak velkýho města a přichází mor, nebo zima… nebo seš uprostřed obléhání a máš ready armádu“; „quickplay bitvy (ideálně zjednodušené historické, nebo z filmů/knih, klidně z různých období)“; módy s různou hloubkou „od realtime/tahového ovládání po jen rozhodování (vyhlášky a zprávy od starosty…)“. Ruší „Nedělat: boj“.
- **Rozhodnuto (Claude):** menu Kampaň / Krize / Bitvy; krize = týdenní tahy, max 3 vyhlášky, klid ve městě; bitvy = oddíly místo vojáků, stejná simulace pro reálný čas i tahy (kolo 4 s); knihy jen volná díla (Ivanhoe, Homér), filmy jen jako typ situace bez jmen. Návrh `docs/scenare.md`.
- **Uděláno (kolo 1):** menu Kampaň / Krize / Bitvy (`?play=…`). Krize Mor (Kostelec, 16 týdnů, 9 vyhlášek, 6 proseb) a Velký mráz (Brod 1709, 12 týdnů, zamrzlé mlýny, dříví); procedurální panorama města se mění podle stavu (křížky na dveřích, jámy s vápnem, zavřená brána, dav s pochodněmi, sníh). Bitvy Obrana Brna 1645 (bráníš do poledne, děla, žebříky) a Torquilstone (útočíš, beranidlo, požár Ulriky); oddíly, morálka, útěk, průlomy, AI obou stran, reálný čas nebo tahy po 4 s, na mobilu mapa na výšku s posunem do stran.
- **Ověřeno:** testy 95/95 (krize: pravidla, determinismus, balanc politik; bitvy: průlom, beranidlo, žebříky, vlajka, čas, AI proti AI), build, prohlížeč desktop i mobil 375 px. Balanc z AI proti AI: Brno aktivní obrana vydrží, nečinná padne; Torquilstone těsný.
- **Uděláno (kolo 2):** krize Velký hlad (Týnec 1316, osivo sníst nebo zasít, žně v 16. týdnu, deštivé panorama). Bitvy Karlštejn 1422 (bráníš), Château Gaillard 1204 (tajný otvor ve vnitřní hradbě, brána se otevírá zevnitř), Trója (noc, Trójané spí do poplachu, Odysseus otevře bránu), Orléans 1429 (Johanka s aurou morálky, zranění a návrat, posily přes most). Nové mechaniky: rozkaz otevřít bránu zevnitř, skrytá cesta, vůdce s aurou, události posily, morálka, změna mapy, noční útok; oddíl, který nemá cestu, dojde tak daleko, jak hradby pustí.
- **Balanc:** morálka padá pomaleji (boje nejsou lavina). Test pro každou bitvu: AI na straně hráče vyhraje, nečinný hráč prohraje (aspoň ve 2 ze 3 seedů). Brno bylo na hraně: ubrána jedna švédská pěchota, přidán de Souches s aurou. Testy 104/104.
- **Neověřeno:** bitvy jsem hrál rukou jen krátce (Torquilstone, Trója první kola); obtížnost pro člověka je odhad z AI, potřebuje Kubovo hraní.
- **Uděláno (kolo 3):** Brno ve třech vlnách (útok trvá celých 6 minut), tlačítko Všichni (rozkaz celému vojsku), ťuknutí na nepřítele ukáže, kdo to je, noc v Tróji, závěr krize zmiňuje náladu města, na mobilu se po dalším týdnu vrátí zpráva nahoru.
- **Chyba nalezená hraním:** oddíl s rozkazem na nedosažitelný cíl došel k hradbě a pak šel rovně skrz zavřenou bránu (konec částečné cesty mířil přímo na cíl). Opraveno (`pathEnd`), regresní test. Orléans na té chybě stál, proto nové vyvážení.
- **Pravidlo doplněno:** oddíl uvnitř hradeb může bojovat s muži na ochozu (schody zevnitř); výhoda hradby platí jen proti útoku zvenku. Bez toho nešla obsadit vlajka pod hradbou se střelci.
- **Test balance teď:** obrana = AI brání a vydrží; útok = AI obsluhuje stroje, žebříky a střelce a po průlomu jdou všichni na vlajku (hromadný útok) a vyhrají aspoň ve 2 ze 3 seedů; nečinný hráč prohraje aspoň ve 2 ze 3. Testy 106/106.
- **Nezávislá kontrola (subagent, kód a čeština):** opraveno: oddíl s rozkazem na nedosažitelný cíl se nebránil; stroje po přesunu přestaly střílet; prosby šly zaplatit z prázdné pokladny; osivo šlo rozdat dvakrát; střelci dostali rozkaz otevřít bránu, který neuměli; žebříky měnily počet mužů; AI beranidlo mířilo na nedosažitelnou bránu; na mobilu posun mapy dával rozkazy (teď až po puštění prstu bez pohybu); žebřík na obsazenou hradbu; dva toasty najednou; restart a tahové tlačítko; neznámé id v adrese vrací menu. Čeština: skloňování počtů (1 muž, 3 muži, 5 mužů), překlepy, Podskalí pryč, Cedric v úvodu, Korybutovič litevský kníže, Brno „přes tři měsíce“. Testy 111/111.
- **Necháno být (z kontroly):** rozkazy pro cizí stranu filtruje jen view; karty jednotek se překreslují 5× za sekundu (výběr je teď na stisk, takže nevadí).
- **Pozor:** autosync v 16:31 a 16:34 pushnul rozdělanou práci, jeden běh CI spadl na typech (opraveno v 664f995).
- **Pravidlo upraveno:** texty scénářů v `src/config/scenarios.cs.ts` místo jednoho obřího `strings.cs.ts` (pravidlo zní teď „texty v `src/config/*.cs.ts`“).

### 2026-11-30, kapitola 3: Tvrz
- **Uděláno:** 5 úkolů: Ponocný (kasárna, strážný, 2 studny), Hoří! (cvičný požár u budovy nejblíž studně, úkol = uhasit), Vlci u lesa (vynucená událost v zimě, 20 zvěřiny), Lapkové na cestě (3 vojáci, kamenolom, 20 kamene), Kobylky (nová událost 1338 s volbou plašit, kouřit, procesí; 100 jídla v sýpce). Vojáci teď hlídkují kolem svých kasáren a každý snižuje riziko požáru o 10 % (max 50 %). Požáry zhruba o polovinu vzácnější.
- **Ověřeno:** testy 74/74; skript dohrál kampaň 1 až 3 na mapě 1234 za zhruba 51 min. Na mapě 77 skript uvízl, protože nestavěl znovu vyhořelé budovy (chyba skriptu, ne hry).
- **Další krok:** fáze 3 (zákony, trh, pivo, kamenné budovy) a kapitola 4.

### 2026-11-30, fáze 2 a ladění po první hře
- **Kuba:** fázi 1 dohrál, „docela dobré“; vadí opakování událostí (pekař a mlynář pořád šidí, pán chce stejné věci) a skok mezi obdobími.
- **Uděláno:** události mají varianty textů (pán chce sokola, portrét, med; robota na most, rybník, cestu; berně na svatbu, válku, díru v kase…) a stejná náhodná událost se vrátí nejdřív za rok. Přechod období ve 3 ditherovaných krocích v posledních 15 % období (asi 6 ms na krok, pixely se načtou na pozadí po startu).
- **Fáze 2:** studna (voda pro chatrče do 10 dlaždic, hašení) a lázně (méně nemocí, rychlejší uzdravení); nemoc podle vody, přelidnění a lázní, nemocní leží u ohniště; požáry dřevěných budov (pekárna častěji, v létě víc), šíří se na sousedy, s blízkou studnou hasí volní lidé, jinak budova lehne popelem; lapkové okrádají nosiče daleko od tvrze bez vojáků. Vliv Zdraví a voda, oznámení v HUD. Testy 71/71, skriptem dohráno i s nebezpečími.
- **Další krok:** úkoly kapitoly 3 (Tvrz) postavené na fázi 2.

### 2026-11-30, grafika G5 ve hře
- **Kuba:** „G5, klidně si zjednoduš ty období… nemusíme na tom pálit moc výkonu, je to nice to have“.
- **Uděláno:** procedurální pixel art v TypeScriptu podle designérových pravidel (OKLCH rampy, Bayer dithering, rekurzivní stromy, stavebnice budov, zapečené dlouhé stíny). Období zjednodušená: vše se vygeneruje jednou při startu (62 ms) a při změně období se jen přepíšou textury (2 ms). Cestičky z provozu a částice počasí jako levné vrstvy. Výchozí styl, Kronika 2 přes `?style=kronika2`.
- **Plyne z toho:** v zimě splývá pole, kámen a louka pod sněhem; doladit, pokud bude vadit.

### 2026-11-30, fáze 1: roční období a události
- **Uděláno:** rok = 4 období po 3 min; pole a sad v zimě nepracují, na podzim dávají víc; v zimě se topí dřevem (bez dřeva vliv Zima -4); tónování mapy podle období. 8 událostí s volbou (koza ve studni, deštivé léto, kramář s ostatky, dopis od pána, krutá zima, úroda jablek, mlynář šidí, vlci), karta pozastaví hru, výsledek s kartičkou Věděl jsi?. Testy 56/56, nasazeno na Pages.
- **Grafika:** Kuba: papír s vyváženými akcenty (C) i procedurální pixel art jsou dobré; poslal referenci Peter Dedene (procedurální scéna shora, dlouhé stíny, stopy). Designér dělá G5 Živá mapa (stromy rostou algoritmem a mění se s obdobím, stíny od nízkého slunce, cestičky z provozu, částice počasí).
- **Doplněno (30. 11.):** trojpolí (úrodnost pole klesá sklizní, úhor ji vrací, tlačítko v panelu pole) a dávky: desátek na konci podzimu (platit/neplatit v pevnosti, vliv fary +2/−3), robota každé jaro od roku 2 a královská berně každé léto jako pevné události. Testy 62/62.
- **Kapitoly 1 a 2 (30. 11.):** 10 úkolů místo 22 misí: Osada (střechy, les, zvěř, zásoby, první zima) a Pole (tři pole s úhorem, mlýn, malé bochníky, desátek, deštivý rok). Nové typy cílů (období, úhor, desátek, vyřešená událost, jídlo v sýpce), úkol umí vyvolat svou událost. Skriptem dohráno za zhruba 28 min (1 až 8 min na úkol). Vynecháno proti dokumentu: zóna povoleného kácení, lovná kvóta a studna (přijdou ve fázi 2).
- **Další krok:** fáze 2 (voda a nemoc, požár, bezpečí na cestách) nebo grafika podle Kubova výběru.

### 2026-11-30, příběh a úkoly
- **Kuba:** „nechci jen kopírovat stronghold, bavilo by mě, aby to bylo i trochu vzdělávací a trochu vtipné… skrz úkoly ukazovat situace a problémy, kterým středověká tvrz/městečko čelilo, a uzpůsobit tomu mechaniky, budovy i postavy“.
- **Uděláno:** Claude Doc https://claude.ai/artifact/VA53U4Me8X1vd29HTWvCjW: 5 kapitol (Osada, Pole, Tvrz, Městečko, Mor), 26 úkolů, postavy, 12 změn mechanik s prioritou a odhadem, 9 budov, 5 rolí, fakta k ověření.
- **Kuba (30. 11.):** „jako výkop dobré“, sezóny, události, obchod a pivo pustit; 9 nových budov je moc → zúženo na 5 (studna, kaple, lázně s bylinkářkou, tržiště, pivovar), zbytek jako zákon, role nebo plodina.
- **Grafika:** Kubovi se nejvíc líbí papír v paletě Dvě rodiny, chce k ní 1 až 2 akcenty; pixel art ještě jednou, snovější (G4). Kreslí designér.

### 2026-11-30, nové grafické explorace
- **Kuba:** po chvíli hraní je Kronika 2 „lame“; chce posunout design, „nějakou axonometrii možná, nebo něco z té knihovny stylů“, 2 rozdílné explorace do Claude Design. Kamarád navrhoval generativní pixel art.
- **Rozhodnuto:** E Axonometrie (`smery/izometrie-pribehova.md`, izometrický renderer by byl větší zásah) a F Papírový řez (`smery/papirovy-rez.md`, jde do současného enginu). Generativní pixel art zůstává jako možný třetí směr.
- **Stav:** kreslí designér do Design artefaktu, nové artboardy.

### 2026-11-29 23:45, veřejné repo a Pages
- **Kuba:** „tak já to repo dám veřejný klidně“.
- **Uděláno:** historie prověřená (žádné klíče ani osobní údaje, commity s noreply e-mailem), repo veřejné, GitHub Pages přes Actions: https://kuba-rndm.github.io/game-basic_castles/. Artefakt s buildem zůstává jako záloha.

### 2026-11-29 23:30, hratelný odkaz
- **Kuba:** „zveřejni“ (GitHub Pages).
- **Rozhodnuto:** Pages pro soukromé repo tarif neumožňuje (HTTP 422); repo nezveřejňuji (LOG a poznámky jsou interní). Build je soukromý Claude artefakt https://claude.ai/artifact/B6V6ogMjKozHWBvZHcnhzK, sdílí se přes Share. CI workflow testuje a builduje každý push.

### 2026-11-29 10:00, audit, voják, 22 misí, grafika v2
- **Kuba:** „udělej tomu audit“, „přidej varianty terénu“, „přidej 20 misí, přidej 1 vojenskou jednotku“, „posuň grafiku ještě kousek ke strongholdu“.
- **Rozhodnuto (návrh, Kuba může změnit):** voják bez boje: kasárna verbují volné lidi za 20 zlata, vojáci hlídkují u pevnosti, +1 bezpečí za 3 vojáky (max +3), žold 0,5 zlata za vojáka na 10 s, při nezaplacení jeden odejde.
- **Uděláno:** audit (sim 0,012 ms/tick při 150 lidech, determinismus ověřen) a opravy: zaseknutí pracovníci, zatarasené vchody, lidé uvnitř budov, poslední úplatek, ztracené odměny a zboží, přetékání mlýna, cílené přeplánování cest, zoom ke kurzoru, terén jako jedna tilemap vrstva. 3 varianty terénu. 22 misí (8 typů cílů). Testy 48/48.
- **Plyne z toho:** Kronika 2 (zemitější, přirozenější proporce) dělá subagent do `design/kronika2/`, přepnutí `node scripts/use-sprites.mjs kronika2`.

### 2026-11-29 02:00, lovec do hry
- **Kontext:** Kuba při prohlížení explorace chtěl lovce a jednu vojenskou jednotku.
- **Rozhodnuto:** Kuba: lovce i do hry. Voják jen v designu, boj zůstává mimo MVP.
- **Uděláno:** `hunter_lodge` (1×1 u lesa, les neubývá), surovina `meat` jako třetí jídlo, sprite `hunter`. Rozmanitost teď počítá druhy jídla v sýpce. Testy 30/30.

### 2026-11-29 01:30, MVP
- **Rozhodnuto:** plán v `PLAN.md` schválen beze změn (stavba okamžitě po zaplacení, doručení rovnou do navazující budovy, přelidnění -1 za 2 lidi nad kapacitu).
- **Uděláno:** Phaser 4.2.1, Vite 8.4, TS 7 strict, Vitest 5.1. Simulace bez Phaseru, A* s cachí, HTML HUD. Vzdálenost reálně brzdí výkon (dřevorubec 112 / 64 / 40 dřeva za 10 min při 3 / 12 / 24 dlaždicích od skladu).
- **Plyne z toho:** hra je zatím lehká a zlato nemá moc využití; napětí přijde s daněmi. Ladit po výběru grafiky.
