# Components and systems

What goes on between several things or people of a scene, only for show, goes by components on them and a system that looks for those, never by who or what they are (Michal, 2026-12-30 for the camp, 2026-12-31 for battles: "a system finds whoever walks through blood, and gives them bloody feet"). One mechanism, `game/src/presentation/components/bearers.ts`, with the kinds of components of the camp (`presentation/camp/components/`, `drolleries.md`) and of battles (`presentation/battle/components/`).

- **A component is plain data** that says what its bearer is like at this moment (it shines, it burns, it stains), never what comes of it. A new one is a line in the scene's `components.ts`.
- **A system decides, and draws nothing.** Once a frame it asks for whoever has the components it is about and gives others theirs, or takes them away: a lamp's light makes those near it `lit`, from the side the lamp is on. Whoever draws only reads what it gave. A new system of a battle is a file and a line in `BoardSystems`.
- **What lasts is a component, what happens is an event**: a blow is announced once, and blood that lies there is a component until it is gone.
- **Not for everything.** What has one owner stays with it: a place's colours and its mist are its content, the pause at a hit belongs to the time of the battle. And never for the rules: those have commands and events (`game-architecture.md`), and nothing they decide may wait for a component.
