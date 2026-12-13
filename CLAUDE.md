# Mordcry: engineering rules

An LLM writes all the code in this repository. These rules apply to every change, however small.

## Clean code

Keep modules and functions small, each doing one job. Use names that say what a thing is and what it does. Don't duplicate logic or hide side effects. Give every tuning number a named constant.

## Provider model: depend on abstractions

Define every concept and every subsystem first as an interface. Each concrete implementation is a *provider* of that interface. All other code talks only to the interface.

- Code that uses a provider never imports the concrete class. It receives the provider through its constructor or a factory parameter.
- Choose and wire providers in one place: the composition root at startup. Don't use global singletons, and don't scatter `new SomeConcreteProvider()` calls through the code.
- Swapping a provider (a new renderer, a new ruleset, a test double) must need changes only in the composition root.
- Dependencies point inward. The domain (models and rules) depends on nothing. Presentation and infrastructure depend on the domain's interfaces, never the other way round.

### What this means for each area

**Warbands.** Warbands, fighters, equipment, skills and progression are abstract models. A specific warband type is a provider of those models, not a special case in shared code.

**Rules.** Every game rule sits behind an interface. That covers movement, line of sight, combat, injuries, experience, campaign events, and rewards including the underdog bonus. A ruleset is a provider, so rules can be changed, versioned or replaced without touching the code that calls them.

**Presentation.** Game and rules code never touches Babylon.js, the DOM or any UI library. It talks to presentation interfaces for the battle view, the campaign map, the HUD and input. The Babylon 3D battle view and the 2D campaign map are providers of those interfaces. It must be possible to write a headless provider, so rules can run in tests and on the server without graphics.

**Infrastructure.** Storage, networking, time and randomness also sit behind interfaces, so tests and the server can replace them.

## Existing code

`prototypes/scene-test` is a quick test of looks and performance, written before these rules. Any code taken from it into the game must be refactored to follow them first.
