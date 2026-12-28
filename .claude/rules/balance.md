# Balance: checking the economy by simulation

`npm run balance` in `game/` plays whole campaigns by the game's own rules and says whether the economy is as Michal wants it, and which fighters and missions are out of line. Why it is as it is: `docs/design/balance.md`.

- **Run it after any change to prices, wages, prizes, buildings, stats, weapons, guards or battle rules**, and say in your answer what it changed. `npm run balance -- --help` lists what it takes; all of a warband takes a few minutes.
- **Try a change before you suggest it**: `--set archer.cost=85` plays the game as it is and as it would be, with the same dice, and writes nothing. Several `--set` go together; `*` stands for every id or field, `x1.2` for so many times what it is.
- **Never change a price, a wage, a prize or a stat without Michal's yes** (2026-12-28). Suggest it, with what the simulator says of it.
- **How to judge.** First whether the player won about as often as they expected; if not, nothing else counts. Then the two lines held against what is wanted. Then the fighters: "cheap" and "dear" are beside the others of the same band, so making all of them dearer changes nothing there. Ranges hold the true number nine times in ten: with "can't tell yet", ask for more `--campaigns` or `--fights`. Look at `--styles all` before calling the economy too hard or too easy.
- **When it warns that the player never does something the game allows**, give them a habit for it (`game/balance/player/habits.ts`) before you trust its gold.
- **It holds no rules.** When a rule or the battle engine changes, nothing in `game/balance/` should need to, but `lootingHellWorld.ts` for another engine. A number of the game typed in there is a mistake: ask the game's queries, or have it learned from the fights.
- **The Balance page** beside the editor (`game/admin/balance/`) shows the same findings, played by threads of the browser: it is for Michal, who looks at it now and then. What is found out or judged belongs in `game/balance/`, so that the command and the page say the same; the page only draws it. A price typed in there is tried in memory and written nowhere: a price is changed in the editor.
