# Looting Hell: engineering rules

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

## Hooks and events: replace anything without touching the rest

Providers are one way to keep parts swappable. Two more keep them independent:

- **Hooks.** Where several parts may change one value or one step (a price, a roster, the post-battle sequence), the shared code asks an ordered list of hooks or steps instead of knowing who takes part. Adding or removing a hook needs no change to the code that runs them.
- **Events.** A change of state is announced as an event on an event bus (an interface). Saving, drawing the screen, sound and anything else listen for events; the code that made the change never calls them directly.
- State changes go through commands: pure functions from (state, command) to a new state plus events, or a refusal with a reason.

## Tests

Nothing is done until it is tested. Every change is covered by tests in the same commit.

- **Unit tests** for rules, commands, view models and providers. They run headless, with test doubles for randomness, storage and time.
- **End-to-end tests** (Playwright) for every player-facing flow, run against a production build with a fixed random seed. Unit tests alone are never enough for anything the player sees.
- **Click through the interface.** E2E tests drive the UI the way a player does: click every button, fill every form, walk every screen of the flow, and check that each step works and shows the right result.
- **Check that it looks right.** For every screen you add or change, take screenshots and look at them yourself. Layout must be tidy: nothing overlapping, cut off, misaligned or unreadable. Keep screenshot comparisons in the E2E suite so visual breakage is caught later.
- An architecture test checks that dependencies point inward; keep it passing.
- Coverage thresholds are set in the test config; don't lower them.
- Run the full check (`cd game && npm run check`) before you call work finished.

## Performance budget

Design for headroom, not just for "it runs". At 60 frames per second a frame has about 16 ms. Every system gets a budget, and it must handle several times its expected load within that budget on a mid-range laptop.

- **Fighters:** a typical battle (about 20 fighters) costs at most 2–3 ms of CPU per frame for all of them together. 100 fighters must still fit in a 60 FPS frame.
- **Repeated things** (fighters, bases, rubble, props, particles) are drawn in batches, with instancing, not one draw call each.
- **Unchanging things** (the city, its shadows, baked lighting) are computed once, not every frame.
- **Character animation** runs on the graphics card by default. Per-bone animation on the CPU is reserved for the rare case that needs it.
- **Cost** scales with what is visible, not with what exists.

These techniques belong to the presentation provider, so game code never deals with them. Measure every performance-related change before and after, by CPU and frame time per frame, and record the numbers in the commit message.

## Cloudflare access

A Claude cloud session on the **looting-hell** cloud environment can reach the Cloudflare API directly. The environment adds the token to every request to `api.cloudflare.com`, so any placeholder works as `CLOUDFLARE_API_TOKEN`. For example, apply `game/infra/gitDeploy/settings.ts` with `CLOUDFLARE_API_TOKEN=x npm run infra:git-deploy` in `game/`.

- Don't ask Michal for an API token, don't add Cloudflare secrets to GitHub, and don't route Cloudflare changes through PRs or CI workflows.
- Change Cloudflare only through the code in the repo, never by clicking in the dashboard or with one-off API calls. Put every setting in `game/wrangler.jsonc` when wrangler supports it. Only settings it can't hold, such as the Workers Builds trigger and its build watch paths, go in `game/infra/`.
- If `api.cloudflare.com` is blocked, the session is on another environment. Tell Michal it needs the looting-hell environment.
- The game itself still deploys through Cloudflare Workers Builds on every push to `main`.

## Existing code

`prototypes/scene-test` is a quick test of looks and performance, written before these rules. Any code taken from it into the game must be refactored to follow them first.

## How we work

These rules apply to every session: cloud or local, a project thread or a plain session, and any sub-session or agent a session starts.

- **Language.** Michal writes in Polish. Always reply in English.
- **Answers.** Short and to the point. Elaborate only when asked. No speculation. Avoid AI jargon; Michal is technical but not an AI expert.
- **Small change** (a few lines, docs, a single focused fix): commit directly on `main`.
- **Larger change** (a feature, a refactor, several files): work on a branch in a new git worktree (`git worktree add ../looting-hell-<topic> -b <topic>`), then merge it into `main`.
- **Merging.** When the work is done and agreed as ready, merge it straight into `main` and push. Don't open a pull request and don't ask what to merge.
- **Before merging.** Many sessions run in parallel. Pull and rebase on the latest `main`, then make sure the build and all tests (unit and E2E) pass.
- **Commits.** Keep them small, one step each, with a clear message saying what changed and why.
