# Plán: Kubova zpětná vazba 8. 12. 2026

Brief pro sobotní (nebo libovolnou pozdější) session. Nejdřív `CLAUDE.md`, `LOG.md` (Stav teď), `docs/scenare.md`. Každá změna herního designu jde přes Kubu: body označené **[Kuba]** mu předlož jako otázku s možnostmi a doporučením, než je stavíš.

## Zpětná vazba (doslova)

> inspo reigns · obecně dobré · bitvy víc promakat, větší detail jednotek i terénu, víc jako stronghold, verze po tazích jako teď (akorát když porazíš vlnu nepřátel, tak ti to rovnou nabídne přeskočit na další útok) vs realtime bitva kde jsou všichni na místě a útočí ne nutně najednou ale v zásadě nepřetržitě · to jen rozhodování v pohledu vládce je super, je to i skvěle edukativní, možná bys neměl vybírat 3 dekrety, ale mít jakože on/off těch 5 + ti jednou za čas přijde nějaký custom/nenadálý · propracuj ještě tu hlavní kartu té hry, ať je hezčí a ještě zajímavější a edukativnější, mapka, seznam hlavních postav s proklikem atd. · nezpracovávej (všechno) hned, jen quick wins, ale sepiš do poznámek/plánu pro případnou sobotní session na spotřebování usage, nebo někdy až se tomu budu chtít věnovat

## Hotovo 8. 12. (quick win)
- **Přeskočit k dalšímu útoku:** když na poli nezbude žádný nepřátelský oddíl schopný boje a další vlna teprve přijde, nad kartami se ukáže „Vlna odražena · Přeskočit k dalšímu útoku (za m:ss)“. Funguje v tazích i v reálném čase; simulace proběhne normálně, jen naráz (`nextEnemyWave`, `skipToNextWave` v `src/sim/battle/battle.ts`, test v `tests/battle/battle.test.ts`). Týká se bitev, kde nepřítel dostává posily: Brno, Trója, Alesie, Konstantinopol, Vítkov.

Effort: S = do 1 h, M = 1 až 3 h, L = půl dne a víc.

## 1. Krize: Reigns jako inspirace (jen mechanika)
Co si vzít: jedno rozhodnutí naráz, dvě jasné volby, okamžitě vidět, které ukazatele se pohnou (bez přesných čísel předem), postavy, které se vracejí a pamatují si tvoje rozhodnutí, a smrt nebo pád vlády jako normální konec s novým pokusem.
Co nebrat: vzhled karet, swipe jako jediné ovládání, čtyři ukazatele s ikonami, humor a postavy Reigns, nekonečný běh bez historického rámce. U nás zůstává historie a „Jak to bylo doopravdy“.

| Krok | Effort | Quick win? |
|---|---|---|
| 1a Prosby jako karty po jedné (velká karta s postavou, dvě až tři volby, šipky nahoru a dolů u dotčených ukazatelů) místo seznamu | M | ne |
| 1b Swipe vlevo a vpravo na mobilu jako zkratka pro dvě volby (tlačítka zůstávají) | S po 1a | ano po 1a |
| 1c Opakující se postavy (purkmistr, farář, velitel stráže, kupec), které na rozhodnutí reagují v dalších týdnech | M | ne |

**[Kuba]** Ukazovat přesná čísla dopadů (dnes ano, je to edukativní), nebo jen směr jako v Reigns? Doporučení: směr na kartě, čísla po rozkliknutí.

## 2. Krize: vyhlášky jako přepínače místo výběru 3
Dnes: každá krize má 7 až 9 vyhlášek, nejvýš 3 najednou (`CRISIS.slots` v `balance.ts`, kontrola v `src/sim/crisis/crisis.ts`), plus prosby jako náhodné události.
Kubův návrh: 5 vyhlášek, každá zapnout / vypnout, a občas přijde nenadálá událost (vlastní volba).

| Krok | Effort | Quick win? |
|---|---|---|
| 2a Vybrat v každé krizi 5 nejdůležitějších vyhlášek, ostatní převést na prosby nebo události | M (texty, 5 krizí) | ne |
| 2b Zrušit limit 3, místo něj omezit cenou: týdenní náklady a únava klidu z každé zapnuté vyhlášky | S kód, M balanc | ne |
| 2c Přebalancovat: skript projde všech 32 kombinací vyhlášek × seedy, cíl je, aby žádná kombinace nevyhrávala vždy a „všechno zapnuto“ nebylo nejlepší | M | ne |
| 2d Nenadálé události: už existují jako prosby; přidat 2 až 3 „velké“ na krizi (vlastní obrázek, trvalý dopad) | M | ne |

Proč to není quick win: limit 3 nese celý balanc 5 krizí; bez něj se testy balancu („hlad nejde vyhrát jednou vyhláškou“) musí přepočítat.
**[Kuba]** Čím brzdit zapnutí všech pěti: penězi, klidem, nebo vzájemným vylučováním? Doporučení: penězi a klidem dohromady, vylučování jen tam, kde dává smysl (zavřené brány × dovoz).

## 3. Krize: hlavní karta hezčí a edukativnější
Hlavní karta = obrazovka krize (zpráva purkmistra, panorama, vyhlášky).

| Krok | Effort | Quick win? |
|---|---|---|
| 3a Mapka města (procedurální G5, ne obrázek z internetu): čtvrti, brány, kde je nákaza nebo oheň, mění se po týdnech | L | ne |
| 3b Seznam hlavních postav s proklikem: portrét (generovaný pixel), kdo to je, co chce, skutečná historická role, jak se k tobě má | M | ne |
| 3c Rámeček „Věděli jste?“ u každé vyhlášky a prosby: jedna věta reálie se zdrojem z `docs/scenare-fakta.md` | S až M | ano, po kouscích |
| 3d Kronika: na konci týdne jeden řádek do kroniky města, na konci krize čitelný příběh tvé vlády vedle „Jak to bylo doopravdy“ | M | ne |

**[Kuba]** Mapka jako hlavní obraz místo panoramatu, nebo vedle něj? Doporučení: přepínač Panorama / Mapa, na mobilu pod sebou.

## 4. Bitvy: víc detailu a víc jako Stronghold (jen mechanika a hustota, ne vzhled)
Co si vzít z žánru: víc mužů na poli (jednotlivé figurky v oddílu), terén, který mění boj (výška hradeb, příkop, bažina, kopec dává dostřel), stavění a opravy během obléhání (vroucí olej, palisády), vlny útočníků.
Co nebrat: vzhled, jednotky, mapy, hlasy ani texty konkrétní hry.

| Krok | Effort | Quick win? |
|---|---|---|
| 4a Oddíl kreslený jako skupinka 5 až 9 figurek místo jedné postavy (počet podle mužů); simulace se nemění | M | ne |
| 4b Terén s účinkem: kopec (dostřel +), bažina a brod (pomalu), les (kryje před šípy); data v `battles.ts`, pravidla v `battle.ts`, testy | L | ne |
| 4c Obranná výbava za body: vroucí olej nad branou, oprava hradby, palisáda v průlomu | L | ne |
| 4d Podrobnější dlaždice (cesta, tráva, hradby s variantami), drobné dekorace (sudy, stany, ohně) | M | ne |

## 5. Bitvy: dva režimy
- **Tahy (jako teď) + přeskočit na další útok:** hotové 8. 12.
- **Reálný čas „nepřetržitě“:** všichni nepřátelé jsou na mapě od začátku, ale neútočí naráz: AI posílá skupiny po sobě v kratších rozestupech (útočné vlny z tábora), takže tlak nepřestává.

| Krok | Effort | Quick win? |
|---|---|---|
| 5a Tábor útočníků na mapě: oddíly čekající na odchod jsou vidět, AI je pouští po skupinách (`events` typu `release` místo `spawn`) | M | ne |
| 5b Volba režimu v úvodu bitvy: „Po vlnách (tahy)“ / „Nepřetržitý útok (reálný čas)“; ve druhém kratší rozestupy a víc menších skupin | M | ne |
| 5c Balanc obou režimů AI proti AI přes víc seedů (pozor, morálka je na hraně, viz paměť „battle balance is knife-edge“) | M | ne |

**[Kuba]** Má být nepřetržitý režim jen jiné tempo stejné bitvy, nebo samostatné scénáře? Doporučení: stejné bitvy, jiné tempo (méně práce, víc znovuhratelnosti).

## Hotovo 19. 12.
1a až 1c (prosby jako karty, swipe, postavy se ozývají), 2a až 2d (5 vyhlášek jako přepínače, únava konšelů, sweep 32 kombinací, vyřazené vyhlášky jako prosby), 3a až 3d (mapka města, postavy s proklikem, „Věděli jste?“, kronika), 4a a 4b (figurky, kopec), 5a až 5c (nepřetržitý útok). Zbývá: 4c obranná výbava, 4d dlaždice, bažina, „velké“ události s obrázkem. Otázky [Kuba] v Ke schválení, stavěno podle tipů. Detail v `LOG.md`.

## Hotovo 25. 12.
4c obranná výbava (kotel, palisáda, vlčí jámy, oprava), zbytek 4b (bažina, brod), 4d dlaždice a drobnosti. Zbývá jen 2d „velké“ události s obrázkem.

## Pořadí pro sobotu (návrh)
1. Kubovi předložit otázky [Kuba] najednou (jedna stránka, doporučení předvybraná).
2. 2a až 2c vyhlášky jako přepínače (největší změna dojmu z krizí, Kubův hlavní požadavek u krizí).
3. 3b postavy s proklikem + 3c „Věděli jste?“ (edukativní, malé riziko).
4. 5a a 5b nepřetržitý režim bitev.
5. Kdyby zbylo: 4a figurky v oddílu, 1a prosby jako karty.

Každý krok: testy (`npm test`), prohlížeč desktop + mobil 375 px, záznam do `LOG.md`, commit a push.
