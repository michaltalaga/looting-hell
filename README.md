# Looting Hell

An original browser skirmish game of the 1500s: a warband of common people camps on the road to the gate of Hell and goes in to loot it, in turn-based battles on hexes, in 3D or pixel art. For one player for now.

## game

The game itself: the camp, where the band is hired, healed and housed; the missions board and picking who goes; the battle; and what became of everybody after it. How each is meant to be is in `docs/design/`, such as `camps.md`, `strategic-layer.md` and `hex-battle.md`.

The code follows `CLAUDE.md`: the domain and rules know nothing of the browser, every rule and service is a provider wired in `src/composition/`, and every change is announced as an event.

```sh
cd game
npm install          # also installs the pre-commit hook
npm start            # the whole game, saved games included, http://localhost:5174, with the content editor at /admin/
npm run admin        # the content editor and the concept art alone, http://localhost:5175 (local only, never deployed)
npm test             # unit tests
npm run test:coverage
npm run test:infra   # the Cloudflare deploy setup
npm run e2e          # Playwright, against the production build that wrangler serves
npm run check        # everything CI runs
```

On Windows, `game.ps1` and `admin.ps1` in the root start the game and the content editor.

Add `?seed=123` to the URL to make every roll repeatable. Campaigns are saved by the Worker, on your own machine when it runs there.

### Deploy to Cloudflare

Work is pushed to a branch `to-main/<topic>`, where GitHub Actions run the tests and merge it into `main` when they pass; where that made something new of it, they test `main` too. When `main` has passed, the branch `live` moves forward to that commit, and Cloudflare Workers Builds deploys it to https://lootinghell.com by running `npm run deploy` in `game`. Only CI moves `live`; never push to it by hand. A push that changes only docs, workflows or tests doesn't deploy.

All Cloudflare settings are code in `game/wrangler.jsonc` and `game/wrangler.builds.jsonc`, and `npm run deploy` applies both. The details, and what a Claude cloud session can and can't do, are in `.claude/rules/cloudflare.md`.

## Templates

The working rules, Claude Code hooks, lint and format settings, GitHub workflows and the Cloudflare deploy setup come from Copier templates: [project-template](https://github.com/michaltalaga/project-template), with [cloudflare-app-template](https://github.com/michaltalaga/cloudflare-app-template) and [taiverns-client-app-template](https://github.com/michaltalaga/taiverns-client-app-template) layered on top. Pull in the changes of all three with:

```sh
node scripts/update-templates.ts
```
