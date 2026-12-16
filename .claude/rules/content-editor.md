# Content editor

Content a designer tunes (warbands and their fighter types, stats, costs, equipment, abilities) is data, in JSON files under `game/src/themes/<theme>/content/`, never in code. It is edited with the content editor: `npm run admin` in `game/` opens it on localhost.

- The editor runs only on a developer's own machine. It is never built or deployed: it writes the files in the checkout, which are committed like code. `wrangler.builds.jsonc` keeps `game/admin/` from deploying.
- `game/admin/editor/` knows no game. What it edits comes from a provider (`game/admin/lootingHell/`): the stats come from the ruleset, and content is checked with the game's own theme check before it is saved. A new kind of content is a new collection in the provider, not a change to the editor.
- It is a work tool, not a game screen, so `game-ui.md` doesn't apply to it.
- A new warband needs its line in the theme, so it is added in code; after that, its numbers are edited in the editor.
