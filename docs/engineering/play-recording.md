# Recording how players play

What players do step by step and where they give up, so that the game is judged by that and not by what somebody remembers (Michal, 2026-12-31). A player who agrees to it is recorded at PostHog: their screen, where they click, what they do between battles, what the game refused them and what went wrong. What goes on inside a battle is in our own [battle log](battle-log.md), kept of everybody.

- **Where to look.** The game's own project is 427890 on `eu.posthog.com`. A Claude session with the PostHog connector reads it, once `project-get` shows that number: another project is not the game's, so leave it alone. Ask first what the steps say, over everybody (a funnel from `campaign begun` through `battle begun` and `battle over`; `order refused` by `order` and `why`), then watch the recordings of those who stopped there.
- **Whose is it.** Everything carries the game's random number (`gameId`), and a battle its `number`, which are the ones of the battle log, so a battle seen in a recording can be read there move by move. `byAdmin` says that an admin plays: leave those out.
- **Only after a yes.** The game asks once, and the options change it. Until then PostHog's code isn't even fetched. Nor are the makers recorded, nor browsers that a program drives.
- **Nobody is named.** No name, e-mail, account, internet address, time zone or place goes there, nor may any: the privacy page promises it, of the battle log too, which could otherwise be traced back through the game's number. Change that page along with whatever is sent.
- **The 3D picture** is kept coarse: the first real recording, in a window 2560 wide, sent some 10 MB a minute. What it costs on a graphics card isn't measured.
- **A new thing to tell** is a line in `toldSteps.ts`, by the event of the campaign that it follows. PostHog itself is a provider behind `PlayRecording`.
- **How long.** PostHog's free plan keeps recordings for 30 days and all else for a year.
