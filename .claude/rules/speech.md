# People who say something

Whoever says something in the game, in the camp, before the gate of Hell or in a battle, has it written over their head in bare words, with no box, no voice and no sound of speech (Michal, 2026-12-30). One mechanism does all of it, `game/src/presentation/speech/`; never make a second.

- **To have somebody say something**: `speech.say([{ by, words }, …], over)`, `by` being their id in that scene. Several lines are one talk, each said once the line before is over, so an answer is the next line. `over` is called at the end of it, for whoever has to know; `secondsOf(words)` says beforehand how long a line stays. Where that is too slow, as in a quick question and answer, `say` each when it is due: both stay up for as long as they are read, and of two who stand close the one who spoke first has their words go up out of the way (`oneOverAnother`).
- **Where**: a `CampStage` and a `GateStage` have a `speech`, and a camp's screen reaches it through its scene (`CampScene.speech`). A battle has nobody who speaks yet: there it takes a `Speech` that passes with the battle's time and a `WordsOver` on the view's layer, given the heads the board's stage finds (`screenSpots`).
- **When** (Claude's calls, open to Michal): only as something happens or at a click, never idle chatter. Nothing waits for it, and it is never something the player has to know, as they may be looking elsewhere: nobody has to watch a funeral.
- **The words are content**, never in code: a villager's `sayings`, or the record of whatever is told. Keep a line under about 90 letters, two or three rows of it.
- Whether a funny scene with words turns up at all isn't decided here, but by `drolleries.md`.
