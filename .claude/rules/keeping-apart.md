# Nobody and nothing stands in anything else

Michal, 2026-12-26: "a systemic way that things never go through each other". So where people and things are shown together (after a battle, and every scene that is changed or added), nobody's place or way is a number typed in by hand:

- **How much room somebody or something takes is measured on its own model** (`presentation/battle/room/`, `camp/babylon/bandRooms.ts` for people in any pose, `CampModels.roomOf` for things), clothes and what they hold with it, at each height apart: an arm may reach over a chest. A new body, garment, weapon or move needs nothing said about its size.
- **Places and ways come from the shared code** in `presentation/camp/onFoot/`: `placesRound` and `firstFree` for where to stand, `clearSteps` for how to get there, `takingTurns` for when, and `passageFor` for how far apart to stand so that others come through. Extend these; never write a second way to keep people apart.
- **A test looks at every scene as it is drawn**, from its beginning to its end (`tests/unit/composition/nobodyStandsInAnybody.test.ts`, with `support/solids.ts`), and by means of its own, so it doesn't share a mistake with that code. A new scene joins it. Places in the camp are content, so another test (`nobodyStandsInTheCamp.test.ts`) looks at everybody in theirs, at every level of every building: a new villager, place or building needs nothing more, and one put into something fails there.

This is for show and never reaches the rules: those have sizes of their own (`game-architecture.md`). It leaves alone what touches on purpose (hands on a wounded comrade, a hand over the chest) and blows in a battle.
