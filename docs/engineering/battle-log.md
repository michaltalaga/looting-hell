# Battle log

What really happened in battles, so that the game is judged by that and not by what somebody remembers (Michal, 2026-12-31). `npm run battles` in `game/` reads it: sums over many battles, or one told move by move; `--help` lists what it takes. In a cloud session on the looting-hell environment it needs no key of its own.

- **What is logged.** Every battle of a campaign, the first one before the gate included, from its opening, also one that is lost and begun again or left in the middle: that is where something went wrong for the player. Not `/trial`, nor battles rolled out at once, as nobody plays those.
- **A log is the battle's own events**, the ones it is rewound by, with when each came. So it holds everything, a new rule or action needs nothing said about it here, and any battle can be played again from it. What the player asked for and was refused stands between them, as that shows where the game isn't understood.
- **Nobody is named in it.** It is sent without cookies and goes by the game's random number, so several battles of one game can be told together and nothing says whose it is. Whether an admin fought it is noted, to leave our own tests out (`--players`).
- **It is sent while the battle goes on**, some seconds' worth at a time and the rest as the page is left. The game never waits for it, and does without it where the site can't be reached.
- **Anybody could send a made-up log**, as the browser plays the game. So logs are for looking at, never for anything a player gains by.
- **They are deleted after 400 days** (`infra/battleLogs/`), as games without an account are. The privacy page says all of this: change it with whatever is logged.
