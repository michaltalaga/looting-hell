# Balance: checking the economy by simulation

`npm run balance` in `game/` plays whole campaigns by the game's own rules and says whether the economy is as Michal wants it, and which fighters and missions are out of line (`--help`). Why it is as it is: `docs/design/balance.md`.

- **Don't run it to judge balance unless Michal asks** (2026-12-29: "don't worry about balance yet, it hasn't even been started"), then with `--band mad-megs-mob` alone.
- **Never change a price, a wage, a prize or a stat without Michal's yes** (2026-12-28). Suggest it, with what the simulator says of it: `--set archer.cost=85` plays the game as it is and as it would be, with the same dice, and writes nothing.
- **It leaves half of the computer's cores free** (Michal, 2026-12-29). In a cloud session, where nobody else works, `--threads 4` takes all.
- **How to judge.** First whether the player won about as often as they expected; if not, nothing else counts. Then the economy against what is wanted, looking at `--styles all`. Then the fighters: "cheap" and "dear" are beside the others of the same band, so making all of them dearer changes nothing there. With "can't tell yet", ask for more `--campaigns` or `--fights`.
- **After a change to stats or weapons, play without each of them** (`--without all --campaigns 16`): nobody should be "a must", and whoever is "not missed" and hardly ever goes needs other stats or a lower price.
- **Stats first, then prices and wages, prizes last**: each depends on those before it.
- **It holds no rules.** A number of the game typed into `game/balance/` is a mistake: ask the game's queries, or have it learned from the fights. Findings belong there and not in the Balance page, which only draws them. When it warns that the player never does something the game allows, give them a habit for it before you trust its gold.
- **After a change to the simulator itself, plant a fault it must find**, in a copy of the content: a fighter far too good for the price, and one of no use. Play the same with a few `--seed`s too: what differs must fit the ranges it gives.
