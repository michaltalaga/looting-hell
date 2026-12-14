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

`game/wrangler.jsonc` is the infrastructure as code for the game: the Worker and everything it uses (databases, Durable Objects, storage, routes). Change the infrastructure there, not in the Cloudflare dashboard. To deploy, run this in `game`:

```
npm run deploy       # builds, then creates or updates the Worker
```

Wrangler needs a Cloudflare API token in `CLOUDFLARE_API_TOKEN`; on your own machine, `npx wrangler login` works too. In CI, keep the token in a secret of that name. In a Claude Code cloud session, put it in the environment's variables, not in its network secrets. A network secret makes the proxy put the API token on every request to `api.cloudflare.com`. That includes the static-file uploads, which carry their own short-lived token, so they fail with 401.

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
