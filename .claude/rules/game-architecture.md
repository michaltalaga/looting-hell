# The game's providers

How `CLAUDE.md`'s provider model applies to the game. Theme, content and game rules are never hardcoded in core code.

**Theme.** Only `src/composition/theme.ts` names the game's theme: its content, looks, sounds, pictures and UI kits. Whatever wires the game asks that file for each by what it is, so another theme is chosen there and nowhere else.

**Warbands.** Warbands, fighters, equipment, skills and progression are abstract models. A specific warband type is a provider of those models, not a special case in shared code.

**Rules.** Every game rule sits behind an interface. That covers movement, line of sight, combat, injuries, experience, campaign events, and rewards including the underdog bonus.

**Presentation.** Game and rules code never touches Babylon.js. It talks to presentation interfaces for the battle view, the campaign map, the HUD and input.

**The 3D engine is a provider** (Michal, 2026-12-28), Babylon.js today. Only folders named `babylon/` import it, and nothing but the composition root and those folders themselves imports from them; `architecture.test.ts` checks both. All else about a scene is plain code beside them: who stands where, how a move goes on frame by frame, how people walk, what a click landed on, where the viewer looks. That code tells the engine what to draw through a few interfaces (`presentation/engine/` for people, things and the canvas, `BoardEngine` for a battlefield, `CampEngine` for the camp) and counts with vectors of its own (`presentation/space/`). So a new scene, move or thing to see goes beside `babylon/`, never into it; only what a graphics card does, such as water, smoke or the pixel look's shaders, belongs there. Tests put an engine in its place that writes down what it is told (`tests/unit/support/written*.ts`).

**What is shown is said apart from how it is drawn** (Michal, 2026-12-28), so that the game could move to another engine or language with what is drawn unchanged. What there is to see is in `game/src/application/view/`: plain models with every word that depends on the game in them, what a player may ask for (intents), and the interfaces of whatever shows it. The presentation knows that folder and a few terms the whole game shares (sums, measures of space, how the content says things look and sound), nothing else; `architecture.test.ts` holds it to that. So a view never reads the game's data and works nothing out of it: what it lacks is a new field of its model, filled in `game/src/application/presenters/`, or in `game/src/application/battle/` for a battle.

**A screen is put together of pieces** (Michal, 2026-12-28: "a framework for creating UI in general, hidden behind interfaces"). A card, a panel or a whole screen is a plain function from its model to pieces (`game/src/presentation/ui/`): what stands in it, what it is called and what a click asks for, and nothing of how that is drawn. A `Surface` shows them, and a web page is one provider of it (`presentation/dom/ui/`), so another engine draws the same screens by knowing the same twenty or so kinds of piece. How a piece looks goes by its name, in the styles. What several screens have in common is in `ui/parts/`. A new kind of piece is a line in `PieceKinds` and its drawer: add one only for what the others can't say. What has a drawer of its own, such as a scene in 3D or the map, stands in a screen as a `drawing`. A moving picture is seen in a `View`, which hears the hand and the keys and has a `Layer` for what is laid over the picture, such as a name over a head.

**Only `presentation/dom/` knows of a page**, beside the engine, which draws on a canvas of it; `architecture.test.ts` checks that. What is drawn by hand is there, each behind an interface of its own: the missions' board, the map of Hell, the title screens, blood and ash over a battle, the mouse's cursor. So is sound as a browser plays it. A screen's file still names its style sheet, the one thing in it that is a page's.

**Logic decides, the picture follows.** A battle plays out the same whatever draws it (3D, pixel art or nothing), so the look can be chosen late and changed freely (Michal, 2026-12-24).

- The logic works in its own units (metres, cells, seconds) and gives the view only positions, states and events. The view decides nothing, and hands back only what the player pointed at.
- When something happens is a number in the logic, never read from an animation: how long a strike takes, the moment its blow lands. The animation is fitted to it.
- The sizes and shapes the rules use (the room a fighter takes, a prop's footprint and height, a weapon's range) are set in the rules or the content, never measured from a model or a sprite. The art is made to fit them.
- Effects (blood, sparks, explosions, ragdolls) are how a view chooses to show an event. Physics is only for show.

**Events.** A change of game state is announced as an event on an event bus (an interface). Saving, drawing the screen, sound and anything else listen for events; the code that made the change never calls them directly.

**State changes.** Every change of game state goes through a command: a pure function from (state, command) to a new state plus events, or a refusal with a reason. Unit tests cover every command: the state it changes, the events it raises and the cases it refuses. A campaign's new state is made by its events alone (`applyEvent`), as they are saved and replayed to go back: whatever a command changes is an event that says how much and what for and holds what came of every rule and roll, and an event once released keeps its meaning.
