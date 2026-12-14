# Looting Hell

An original browser skirmish game in a dark-fantasy ruined city: a shared city campaign where warbands fight over loot, with live 1v1 tactical battles in 3D.

## game

The game itself. For now it holds the strategic layer, the loop between fights: camp, muster, battle, aftermath, with looting Hell as the first theme. Battles are simulated until the 3D battle view sends real battle reports. The design is in `docs/design/strategic-layer.md`.

The code follows `CLAUDE.md`: the domain and rules know nothing of the browser, every rule and service is a provider wired in `src/composition/composeGame.ts`, home effects and post-battle steps are hooks, and every change is announced as an event.

```sh
cd game
npm install
npm run dev          # http://localhost:5174
npm test             # unit tests
npm run test:coverage
npm run e2e          # Playwright, against a production build
npm run check        # typecheck, coverage and e2e
```

Add `?seed=123` to the URL to make every roll repeatable. The campaign is saved in the browser's local storage.

### Deploy to Cloudflare

Every push to `main` runs the tests in GitHub Actions (`.github/workflows/ci.yml`). When they pass, CI moves the branch `live` forward to that commit, and Cloudflare Workers Builds deploys `live` to https://lootinghell.com: it checks out the repository and runs `npm run deploy` in `game`. Only CI moves `live`; never push to it by hand.

Two files side by side in `game` describe the infrastructure as code, and `npm run deploy` applies both:

- `game/wrangler.jsonc` describes the Worker and everything it uses: its domain, databases, Durable Objects, storage and routes. `wrangler deploy` creates or updates them. Change them there, not in the Cloudflare dashboard.
- `game/wrangler.builds.jsonc` holds what wrangler can't: how the Worker gets deployed (the repository, the branch, the folder, the command and the name of the build token). After wrangler, the deploy script creates whatever is missing and resets the Workers Builds trigger to these settings.

The settings include Cloudflare's build watch paths: a move of `live` deploys only if it changes the game itself (`game/`, except its tests, configs used only by tests, and `game/infra`). Pushes that touch only docs, prompts, workflows or prototypes don't deploy.

The setup assumes two things already exist on the account: Cloudflare's GitHub app with access to the repository, and a build token with the name given in the settings. You create a build token once, in the Worker's build settings in the Cloudflare dashboard. It needs permission to edit Workers Builds settings, so that the deploy can apply `wrangler.builds.jsonc`.

To deploy by hand, run `npm run deploy` in `game` with `CLOUDFLARE_API_TOKEN` set, or after `npx wrangler login`. This doesn't work from a Claude Code cloud session whose Cloudflare token is a network secret. The proxy puts that token on every request to `api.cloudflare.com`, which includes the static-file uploads. Those uploads carry their own short-lived token, so they fail with 401. Push to `main` instead, and CI deploys it once the tests pass. If the trigger is broken so no build runs, apply `wrangler.builds.jsonc` alone with `node infra/gitDeploy/main.ts` in `game` (with `CLOUDFLARE_API_TOKEN` set).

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
