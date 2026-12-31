# The game's providers

How `CLAUDE.md`'s provider model applies to the game. Theme, content and game rules are never hardcoded in core code. `architecture.test.ts` checks which folder may know which.

**Theme.** Only `src/composition/theme.ts` names the game's theme, so another is chosen there and nowhere else.

**Warbands.** Warbands, fighters, equipment, skills and progression are abstract models. A specific warband type is a provider of them, not a special case in shared code.

**Rules.** Every game rule sits behind an interface: movement, line of sight, combat, injuries, experience, campaign events, rewards.

**The 3D engine is a provider** (Michal, 2026-12-28), Babylon.js today. Only folders named `babylon/` import it, and only what a graphics card does belongs there. All else about a scene (who stands where, how a move goes on, what a click landed on, where the viewer looks) is plain code beside them that tells the engine what to draw. In tests an engine that writes down what it is told takes its place.

**What is shown is said apart from how it is drawn** (Michal, 2026-12-28), as he may move the game to another engine or to C# one day and wants each screen's content to go over one to one. What there is to see is in `game/src/application/view/`: plain models, with every word that depends on the game in them, and what a player may ask for. A view never reads the game's data and works nothing out of it: what it lacks is a new field of its model.

**A screen is put together of pieces** (Michal, 2026-12-28: "a framework for creating UI in general, hidden behind interfaces"): a plain function from its model to pieces (`game/src/presentation/ui/`), which say what stands there and what a click asks for, and nothing of how that is drawn. Add a new kind of piece only for what the others can't say. What several screens have in common is in `ui/parts/`.

**Only `presentation/dom/` knows of a page**, beside the engine.

**Logic decides, the picture follows.** A battle plays out the same whatever draws it, or nothing.

- The logic works in its own units and gives the view only positions, states and events. The view decides nothing, and hands back only what the player pointed at.
- When something happens is a number in the logic, never read from an animation: the animation is fitted to it.
- Sizes and shapes the rules use are set in the rules or the content, never measured from a model: the art is made to fit them.
- Effects are how a view chooses to show an event. Physics is only for show.

**Events.** A change of game state is announced on an event bus. Saving, drawing, sound and anything else listen; the code that made the change never calls them.

**State changes.** Every change of game state goes through a command: a pure function from (state, command) to a new state plus events, or a refusal with a reason. Unit tests cover every command, what it refuses included. A campaign's new state is made by its events alone, as they are saved and replayed to go back: whatever a command changes is an event that says how much and what for and holds what came of every rule and roll, and an event once released keeps its meaning.
