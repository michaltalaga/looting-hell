# Looting Hell

An original browser skirmish game in a dark-fantasy ruined city: a shared city campaign where warbands fight over loot, with live 1v1 tactical battles in 3D.

## game

The game itself. For now it holds the strategic layer, the loop between fights: camp, muster, battle, aftermath, with looting Hell as the first theme. Battles are simulated until the 3D battle view sends real battle reports. The design is in `docs/design/strategic-layer.md`.

The code follows `CLAUDE.md`: the domain and rules know nothing of the browser, every rule and service is a provider wired in `src/composition/composeGame.ts`, home effects and post-battle steps are hooks, and every change is announced as an event.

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

Work is pushed to a branch `to-main/<topic>`, where GitHub Actions run the tests and merge it into `main` when they pass; where that made something new of it, they test `main` too. When `main` has passed, the branch `live` moves forward to that commit, and Cloudflare Workers Builds deploys it to https://lootinghell.com by running `npm run deploy` in `game`. Only CI moves `live`; never push to it by hand. A push that changes only docs, workflows, tests or prototypes doesn't deploy.

All Cloudflare settings are code in `game/wrangler.jsonc` and `game/wrangler.builds.jsonc`, and `npm run deploy` applies both. The details, and what a Claude cloud session can and can't do, are in `.claude/rules/cloudflare.md`.

## Templates

The working rules, Claude Code hooks, lint and format settings, GitHub workflows and the Cloudflare deploy setup come from two Copier templates: [project-template](https://github.com/michaltalaga/project-template), and [cloudflare-app-template](https://github.com/michaltalaga/cloudflare-app-template) layered on top. Pull in their changes with:

```sh
uvx copier update                                                  # project-template
uvx copier update --answers-file .copier-answers.cloudflare.yml   # cloudflare-app-template
```

## prototypes/scene-test

A graphics and performance test for the battle view: one ruined street at night, animated fighters, fog, torchlight and particle fire, rendered with Babylon.js (WebGPU, falling back to WebGL 2).

Quality presets (Low, Medium, High, Ultra) can be picked in the panel; Auto starts from a guess based on the GPU and steps down when the frame rate drops. Add `?engine=webgl` or `?engine=webgpu` to the URL to force a renderer.

The fighter model is Babylon's public "Xbot" sample, used as placeholder art. Fighters are animated on the graphics card: a build step (`scripts/bake-fighter.mjs`, run automatically by `npm run dev` and `npm run build`) downloads the model from `assets.babylonjs.com` and records every frame of its animations into `public/baked/`. The browser only plays that data back, blending two clips per fighter, and each team is drawn in a handful of batched draw calls.

The street's textures (cobbles, stone, plaster, wood) are procedural, and they too are made at build time: `scripts/bake-textures.mjs` runs the generators in `src/bake/` and writes colour and normal maps as PNG files to `public/baked/textures/`. It reruns only when those generators change. The browser just downloads the images.

`npm run bake` forces a fresh bake of both.

### Run locally

```sh
cd prototypes/scene-test
npm install
npm run dev
```

Then open http://localhost:5173.

### Deploy to Cloudflare

Cloudflare Workers (static assets), from `prototypes/scene-test`:

```sh
npx wrangler deploy
```

`wrangler.jsonc` runs `npm run build` before every deploy, then uploads `dist`. For Git-connected Workers Builds, set the root directory to `prototypes/scene-test` and the deploy command to `npx wrangler deploy`; no build command is needed. The Worker's name in the dashboard must match `name` in `wrangler.jsonc`.

For Cloudflare Pages instead: root directory `prototypes/scene-test`, build command `npm run build`, output directory `dist`.
