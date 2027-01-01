# Co může pryč, až Kuba kývne (stav 1. 1. 2027)

Tažení už stojí na novém jádru (`src/sim/tactics/`), z menu na staré vede už jen odkaz na přehled jednotek. Smazání je asi 4 500 řádků. Nic z toho zatím není smazané.

## Celé soubory
| Soubor | Řádky | Poznámka |
|---|---|---|
| `src/sim/battle/battle.ts` | 1554 | staré jádro |
| `src/view/battle/battleView.ts` | 927 | stará obrazovka bitvy |
| `src/view/battle/battleArt.ts` | 1192 | staré kreslení |
| `src/view/battle/campaignView.ts` | 65 | staré tažení (`?play=stare-tazeni`) |
| `src/view/battle/unitSheet.ts` | 72 | přehled jednotek `?play=units`, menu na něj odkazuje |
| `tests/battle/*` | 675 | testují jen staré jádro |

## Části souborů
- `src/view/main.ts`: cesty `battle:`, `units`, `stare-tazeni`.
- `src/config/balance.ts`: `BATTLE`.
- `src/config/battles.ts`: pole `BATTLES` a `battleById`. Zůstávají typy (`Side`, `Look`, `UnitKind`, `BattleEvent`) a pořadí `CAMPAIGN`.
- `src/config/battles.cs.ts`: většina `ui`, `sheet` a `kindPl`. Zůstává `battles` (názvy, historie, konce), `ui.youAttack`, `ui.youDefend` a `ui.campaign.name`; typ `WorkKind` se bere ze starého jádra.
- Skill `verify` a README: řádky o `?play=battle:`.

## O co se přijde
- Přehled jednotek `?play=units` nemá v novém jádru náhradu (jednotky popisuje jen obchod před bitvou).
- Verbování domobrany a příjem zlata za boje, sprinty a postoje oddílů. Nové bitvy je nemají záměrně.
