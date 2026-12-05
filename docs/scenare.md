# Scénáře: krize a bitvy (design poznámka)

Zadání Kuba 4. 12. 2026: vedle kampaně rychlé samostatné módy, každý s jinou hloubkou mechaniky. Krize velkého města hraná jen vyhláškami a zprávami starosty; bitvy uprostřed obléhání s hotovou armádou, podle zjednodušených historických obléhání nebo knih a filmů. Ruší staré „Nedělat: boj“.

## Menu
Úvodní obrazovka se třemi dlaždicemi: **Kampaň** (dnešní hra beze změny), **Krize** (seznam krizí), **Bitvy** (seznam obléhání). Přímý odkaz `?play=campaign`, `?play=crisis:plague`, `?play=battle:brno`. Zpět do menu tlačítkem v rohu.

## Tři hloubky mechaniky
| Mód | Ovládání | Čas | Co hráč dělá |
|---|---|---|---|
| Kampaň | stavění, logistika | reálný | staví město (beze změny) |
| Krize | jen vyhlášky a rozhodnutí | tahy po týdnech | čte zprávu starosty, vyhlašuje a ruší vyhlášky, řeší prosby; z hradu nevyleze |
| Bitva | oddíly na mapě | reálný čas s pauzou, nebo tahy | vybere oddíl, pošle ho, kam má jít nebo na koho útočit |

## Krize (jen rozhodování)
- **Stav města:** obyvatelé, nemocní, mrtví, uprchlí; obilí (týdny zásob), palivo, pokladna; **klid ve městě** 0 až 100 (na nule vzpoura a konec).
- **Týden:** zpráva starosty (čísla + jedna věta podle stavu), občas prosba nebo událost se 2 až 3 volbami, hráč zapne nebo zruší vyhlášky, klikne „Další týden“.
- **Vyhlášky:** jednorázová cena, týdenní cena, účinky (šíření nemoci, úmrtnost, spotřeba, příjmy, klid). Nejvýš 3 najednou (víc rychtář a konšelé neuhlídají), takže se musí vybírat. Některé se vylučují (zavřené brány × dovoz obilí).
- **Konec:** přežít daný počet týdnů s klidem nad nulou. Hodnocení hvězdami podle podílu přeživších. Na konci kartička s tím, co se stalo doopravdy.
- **Simulace:** čistá funkce týdne v `src/sim/crisis/`, seedovaná náhoda, stav JSON, testy.

### Seznam krizí
| id | Krize | Rok, místo | Zjednodušení | Stav |
|---|---|---|---|---|
| `plague` | Mor | fiktivní královské město, kolem 1380 | město vymyšlené; opatření podle skutečných (karanténa podle Dubrovníku 1377, pohřby za hradbami, zavřené brány, procesí šíří nákazu) | hra |
| `frost` | Velký mráz | fiktivní město, zima 1709 | město vymyšlené; mráz, zamrzlé mlýny a drahota podle skutečné zimy 1709 | hra |
| `famine` | Velký hlad | fiktivní město Týnec, jaro 1316 | deštivé roky a neúroda podle skutečnosti; dilema osivo sníst, nebo zasít (žně v 16. týdnu) | hra |
| `fire` | Požár | Malá Strana a Hradčany, 2. 6. 1541 | tahy po hodinách (12); počet domů, vyhlášky a prosby domyšlené; desky zemské jde zachránit za cenu domů | hra |
| `siege` | Obležené Brno | Brno, 3. 5. až 23. 8. 1645 | obléhání zevnitř po týdnech: hradby, prach, obilí, výpady, dva generální útoky; noční opravy a čísla domyšlené, události podle dat obléhání | hra |

## Bitvy (reálný čas nebo tahy)
- **Mapa:** mřížka zhruba 36 × 24 dlaždic: tráva, cesta, příkop s vodou, hradba, věž, brána, sutiny, stromy, budovy. Hradba a brána mají životy; zbořená hradba = sutiny, kudy se dá projít.
- **Oddíly** (ne jednotliví vojáci, kvůli ovládání na mobilu): pěšáci, lučištníci (kuše, později pušky), rytíři, měšťanská domobrana, beranidlo, žebříky, prak (trebuchet), dělo. Každý oddíl má počet mužů, morálku a rozkaz (jdi, útoč, drž). Při velkých ztrátách se oddíl dá na útěk.
- **Hradby:** obránci chodí po ochozu a dostávají menší zásahy; útočník projde jen bránou (rozbitou beranidlem), průlomem (prak, dělo) nebo po žebřících. Lučištníci na věži dostřelí dál.
- **Ovládání:** ťuknout na oddíl (nebo jeho kartu dole), pak na zem (jdi) nebo na nepřítele (útoč). Druhou stranu řídí jednoduché AI podle scénáře (beranidlo k bráně, žebříky k hradbě, střelci do dostřelu).
- **Reálný čas, nebo tahy:** stejná simulace. V tahovém režimu běží každé kolo 4 sekundy a pak se hra zastaví na rozkazy (tzv. we-go). Přepínač nahoře; na mobilu výchozí tahy.
- **Zvláštnosti:** tajná cesta na hradbě (jen útočníci), otevření brány zevnitř (oddíl uvnitř hradeb, ťuknout na bránu), noční útok (obránci spí do poplachu), posily, požár, skok morálky a změna mapy jako události; vůdce s aurou (Johanka, de Souches) drží blízké oddíly v boji.
- **Vítězství:** útočník obsadí nádvoří (vlajku) nebo rozpráší obránce; obránce vydrží do konce limitu nebo rozpráší útočníky. Některé scénáře mají zvláštnost (tajná cesta, požár).
- **Simulace:** `src/sim/battle/`, 10 Hz, seedovaná, stav JSON, bez Phaseru, testy. Vykreslení canvasem v G5 pixel stylu (procedurální, žádné soubory).

### Seznam bitev
Fakta a zdroje: [scenare-fakta.md](scenare-fakta.md). Počty jsou v rozsazích, kde se zdroje liší. Všechny jsou zjednodušené: menší mapa, menší počty, zkrácený čas.

| id | Bitva | Hráč | Typ | Zjednodušení | Stav |
|---|---|---|---|---|---|
| `karlstejn` | Karlštejn 1422 | brání | historická | husité ostřelují hrad praky a děly; házení mrtvol jen jako pověst | hra |
| `brno` | Brno 1645 | brání | historická | Švédové proti malé posádce a měšťanům, děla, zkrácený limit | hra |
| `gaillard` | Château Gaillard 1204 | útočí | historická | podle tradice latrínovým žlabem, podle jiného podání oknem kaple; zevnitř otevřou bránu (tmavý otvor na vnitřní hradbě) | hra |
| `orleans` | Orléans 1429, Les Tourelles | útočí | historická | bulvár a pevnost na mostě; Johanka jako vůdkyně (aura morálky), zranění a návrat, posily přes most, hořící člun | hra |
| `torquilstone` | Torquilstone | útočí | kniha (Ivanhoe, W. Scott 1819, volné dílo) | lapkové a Černý rytíř proti hradu, uvnitř požár | hra |
| `troja` | Trója | útočí | mýtus (Odyssea, Aeneis) | noc, Trójané spí; Odysseus z koně otevře bránu zevnitř | hra |
| `vitkov` | Vítkov 1420 | brání | historická | srub na hřebeni (26 mužů a 3 ženy podle kroniky), sráz na severu, posila z Prahy přes vinice; Žižkova účast je tradice | hra |
| `alesia` | Alesie 52 př. n. l. | brání | historická | Římané mezi dvěma valy, Galové útočí zvenku i z města ve třech vlnách; Caesar s aurou, Labienus jako posila | hra |
| `konstantinopol` | Konstantinopol 1453 | brání | historická | poslední noční útok ve třech vlnách (bašibozuci, Anatolci, janičáři), dvě zdi, Urbanovo dělo; Kerkoporta jen jako sporná pověst; výhra mění dějiny | hra |

## Pravidla
- Žádná jména, grafika ani texty z chráněných filmů a her. Knihy a mýty jen volná díla (Scott, Homér, Vergilius); filmové scénáře jen jako „volně podle typu situace“, bez jmen.
- Každý scénář má štítek: **historické (zjednodušené)**, **podle knihy**, nebo **mýtus**, a kartičku „Jak to bylo doopravdy“.
- Čísla do `src/config/balance.ts` (sekce `crisis`, `battle`), texty do `src/config/*.cs.ts`.
