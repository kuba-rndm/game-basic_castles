# Běh: hratelnost scénářů (5. 12. 2026, do 21:00)

- **Cíl (Kuba přes hlavní session):** „keep iterating and improving the castle game today until 21:00 … Prefer depth and playability (balance, mobile, onboarding) over adding many new scenarios.“
- **Režim:** doladit. Kolo = plán, krok, čerstvý kritik, oprava, testy, push, zápis.
- **Zamčené (kritik neotevírá):** styl G5, tři módy (kampaň, krize jen vyhláškami, bitvy), seznam scénářů, modrá = hráč, červená = nepřítel, zvuky nejsou (Kubovo rozhodnutí).
- **Laťka:** nový hráč pochopí krizi i bitvu bez návodu do minuty, na mobilu jde bitva ovládat, žádná bitva není vyhraná nečinností ani neprohratelná.

## Kola
| Kolo | Kritik | Skóre | Verdikt | Co se změnilo |
|---|---|---|---|---|
| 1 | nový hráč v prohlížeči | srozumitelnost 6, zpětná vazba 5, mobil 5, čitelnost bitvy 5, zábava 6 | FIX | bitvy: ticker událostí, karty padlých zůstávají, kamera na vlastní vojsko a na vybraný oddíl, noční mapy čitelné, jméno a ikona druhu u oddílu, velké tlačítko kola na mobilu; krize: cíl a prohra v úvodu, čistý příjem, zásoby podle skutečné spotřeby, řádek „proč se změnil klid“, štítky účinků u vyhlášek, tlačítko dalšího kola pořád na očích |
| 1 | balanc skripty | krize 4, bitvy 6 | FIX | obležení a mor vyhratelné víc způsoby, požár mírnější a klid ovlivňuje hašení, hlad: nákup obilí sám nestačí a snědené osivo bolí, bitva nekončí čekáním na děla, vlajka se obsazuje 30 s, zaseknuté oddíly dostanou „stůj“, střelci neslézají z hradeb, Konstantinopol kratší |
| 2 | nový hráč, krátké přehrání | srozumitelnost 7, zpětná vazba 6, mobil 4, čitelnost bitvy 6 | FIX | opraveno po něm: mobilní kamera (mapa byla vycentrovaná prohlížečem a nešla posunout k vlastní pevnosti), prosby v rozpisu klidu, pokladna v obležení, větší ikony druhů, zadání Tróje (nejdřív vojsko k bráně), text porážky. Před tím v kole: prosby: ceny a dopady přeladěné (měření: mor, požár a obležení mají víc skutečných voleb; mráz zůstává jednostranný); Trója má druhou fázi (Aeneás se zálohou v 42. sekundě); mušketa má čitelnou siluetu |
| 3 | nový hráč, ověření oprav | srozumitelnost 7, zpětná vazba 5, mobil 6, čitelnost bitvy 7 | FIX | rozpis klidu se sečte, prosby ukazují dopady, mobilní lišta dalšího kola, zadání Tróje |
| 4 | kontrola tří bodů | požár ANO, mobil ANO, Trója NE | FIX | hráčovy útočící oddíly se na pochodu brání, vlajka do 2 polí; ověřeno jen skriptem |

## Ověřený postup
- Kolo 1: testy 124/124 po všech změnách; krize přepočítané přes všechny sady 0 až 3 vyhlášek (mor 77 % vzpour místo 98 %, obležení 82 % pádů místo 99 %, požár 49 % bez hvězd místo 77 %, hlad bez výhry jednou vyhláškou).

## Důkazy selhání
- Trója je krátká (asi 70 až 90 s) a čísly to spravit nejde: silnější obránci ji překlopí do prohry. Chce druhou fázi (návrh, ne ladění).
- Prosby: asi 16 z 25 má jednu volbu skoro vždy lepší. Zatím neřešeno.
- Zlato se hromadí (300 až 1000 na konci), placené volby jsou skoro zdarma. Zatím neřešeno.

## Rozhodnutí pro Kubu
- Zvuky ano, nebo ne (v „Nedělat“).

## Kde pokračovat
- Trója: vyřešeno (obránci se budí 15 s, skript „splň zadání“ vyhraje za 96 až 98 s). Čerstvý kritik to ještě nehrál.
- Prosby v mrazu jsou pořád jednostranné (rašelina, sady, vlci).
- Zlato se hromadí, placené volby skoro nebolí.
- Krize: v týdnech bez prosby není co dělat (3 ze 4 kol jen klik na další týden).
- Žádné kolo neskončilo verdiktem PASS; poslední oprava Tróje je ověřená jen skriptem.
- Pravidlo obrany na pochodu sjednotit pro obě strany a znovu vyvážit Karlštejn, Alesii, Konstantinopol.

Další: pokračuj
