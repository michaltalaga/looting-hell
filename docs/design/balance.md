# Balance: the simulator of the economy

How to run it and judge what it says: `.claude/rules/balance.md`. The code is `game/balance/`.

## What it is for

Michal asked (2026-12-28) for the economy to be checked by itself: how often battles are won, who dies and how many, whether missions pay, and whether fighters with such numbers at such a price are worth it. Not one exact answer but a range: with these prices a band is so rich that it has nothing to do with its gold, or it is a beggar after the third mission.

- **What the economy is to be like** (agreed with him): somebody who plays sensibly goes broke in about one campaign of five, and there is always something the band can't afford yet. `targets.ts` holds it. The game lets a band go on that can't pay its people, only without hiring or building, so broke means here that it keeps owing them, or has nobody left to send (Claude's call).
- **For an agent first.** He looks at it now and then; Claude is to run it, judge it and suggest what to change. So it is a command that prints text or JSON.
- **It outlives the rules.** How battles are fought isn't settled, and he wants neither a new battle engine nor new rules to mean a new simulator. This decides how it is built.

## How it stays apart from the rules

It plays the game as the game is, and holds no rule and no number of it. A campaign goes by the game's own commands and queries. A battle is whatever `BattleReportSource` the game fights with, picked in `lootingHellWorld.ts`: the turn-based battle today, led by a commander who asks the battle's rules for every chance (`BandCommander`). `tests/unit/balance/` plays the same campaigns with another engine.

What a player has to know, such as how strong an archer is or how many it takes for a mission, is therefore **learned**: bands thrown together at random fight every mission, and from who won with whom comes how much each type does for a team (a logistic fit: the chance to win goes by the team's strength against what the mission takes). With changed rules, the same fights teach something else. That strength is also the measure of what a fighter is worth, as no formula over their numbers would notice what a bow is good for on the map.

What does tie it to the game is what a player may do. Each thing done at home is a `Habit`, and the simulator warns when the game has a command that no habit gives.

## Battles are fought once

Michal expected ten or a hundred times as many campaigns in the same time, and suggested keeping what is worked out again and again (2026-12-28). No battle knows what anything costs, so every battle is remembered by all that it came of, the dice among it, and the next price tried fights only those that come out otherwise: about half of them where one price has changed. Nothing is guessed, so what is found out is the same to the last digit. Other code or other content forgets all of them, as nobody could say which of them still hold.

A first look gains nothing by it: in one study no battle comes up twice, as fighters learn and are hurt. Taking the outcome of another battle by the same kinds of fighters on the same mission would spare hardly half of them in a usual study, and take what fighters learn for nothing. A model that has learned how battles end was put off by him the same day.

## The sensible player

Between two missions they buy whatever promises more gold than it costs, by what the next mission is worth with it and without it: healing, hiring. What is left goes into buildings, the cheapest first, but for the pay of the next mission. A mission for a relic pays nothing, so what counts there is where it leads: they go for it, and build what it needs, once the raids behind the way it opens bring enough more than those they know, over all the missions they think ahead. They take the mission and the team that promise the most once everybody is paid and the fallen are made up for. The careful and the bold player weigh risk and savings otherwise: what comes of a campaign lies somewhere between them.

Every campaign has a player of its own, who learned from other fights than the next one, and some play a few campaigns first, from which all learn what missions really bring. With one player for all of them, what that one had wrong, all campaigns had wrong: whoever goes by a few fights alone picks the very mission they think too much of. By which fights had taught them, 6% to 69% of the same campaigns went broke, each time with a range that said otherwise, and a fighter far too good for the price seemed to do the band harm (found 2026-12-28 by planting one).

They don't know what a building is good for, nor, but for relics, do they plan more than a mission ahead, so a person may do better. How often they win beside how often they expected to is in every report: far apart, the player misjudges the game, and the rest of the report means little.

## Playing without somebody

What a fighter does for a team says little of whether the band could do as well with others for the same gold. So the same campaigns are played again, with the same dice, by a band that never has that type and starts with the gold those would have cost ("restricted play": Jaffe and others, "Evaluating Competitive Game Balance with Restricted Play", 2012). Whoever is a must, as bands go broke only without them or go short of a good part of their gold, leaves the player no choice. Whoever isn't missed and hardly ever goes is of no use at their price or with their stats; one who often goes and still isn't missed does only what others do as well. What share of its gold a band has to go short of for that is Claude's call.

## In what order things are settled

Michal (2026-12-28): there are no players yet whose games could be counted, as the makers of Slay the Spire do, so a workable baseline comes from simulation, and players may settle the details one day. Stats are chosen by eye, as what somebody is differs from an ordinary human (whoever is big is stronger), and the simulator takes them as given: it says what such a fighter is worth, never what they should be like. So stats come first, then prices and wages, and prizes last, as each depends on those before it.

## The Balance page

For Michal, who looks now and then: a page beside the editor plays the campaigns on his own computer and shows the few numbers that count first (who goes broke, whether there is something left to want, how many missions are won), then the gold mission by mission, and each fighter's price beside what they do for the band. A price can be typed in there and tried: what comes of it is set beside the game as it is. It is not saved, as a price tried is a question, not a decision.
