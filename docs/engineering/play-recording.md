# Recording how players play

What players do step by step and where they give up (Michal, 31 December 2026: real data, "one after another"). Whoever agrees to it is recorded at PostHog. What goes on inside a battle is in our own [battle log](battle-log.md), kept of everybody.

- **Where to look.** The game's project is 427890 on `eu.posthog.com`. Use the PostHog connector only once `project-get` shows that number: another project isn't the game's, so leave it alone. Ask first what the steps say over everybody (a funnel from `campaign begun` to `battle over`, `order refused` by `why`), then watch those who stopped there.
- **A battle seen in a recording** can be read move by move in the battle log, by the same `gameId` and `number`. `byAdmin` says that an admin plays: leave those out.
- **Nothing is recorded or fetched before a yes, and nobody is named**: no name, e-mail, account, internet address or place goes there, nor may any. The privacy page promises it, so change that page with whatever is sent.
- **The free plan** keeps recordings for 30 days and all else for a year. The 3D picture is kept coarse, as the first recording sent 10 MB a minute.
