# The game's providers

How `CLAUDE.md`'s provider model applies to the game. Theme, content and game rules are never hardcoded in core code.

**Warbands.** Warbands, fighters, equipment, skills and progression are abstract models. A specific warband type is a provider of those models, not a special case in shared code.

**Rules.** Every game rule sits behind an interface. That covers movement, line of sight, combat, injuries, experience, campaign events, and rewards including the underdog bonus.

**Presentation.** Game and rules code never touches Babylon.js. It talks to presentation interfaces for the battle view, the campaign map, the HUD and input. The Babylon 3D battle view and the 2D campaign map are providers of those interfaces.

**Events.** A change of game state is announced as an event on an event bus (an interface). Saving, drawing the screen, sound and anything else listen for events; the code that made the change never calls them directly.

**State changes.** Every change of game state goes through a command: a pure function from (state, command) to a new state plus events, or a refusal with a reason. Unit tests cover every command: the state it changes, the events it raises and the cases it refuses.
