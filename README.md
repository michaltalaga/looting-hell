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

Every push to `main` deploys the game to https://lootinghell.com. Cloudflare Workers Builds checks out the repository and runs `npm run deploy` (that is, `wrangler deploy`) in `game`.

Two files describe the infrastructure as code:

- `game/wrangler.jsonc` describes the Worker and everything it uses: its domain, databases, Durable Objects, storage and routes. Each deploy creates or updates them. Change them there, not in the Cloudflare dashboard.
- `game/infra/gitDeploy/settings.ts` describes how the Worker gets deployed: the repository, the branch, the folder, the command and the name of the build token. Running the setup again creates whatever is missing and resets the trigger to these settings:

```
CLOUDFLARE_API_TOKEN=... npm run infra:git-deploy
```

The workflow `.github/workflows/apply-git-deploy.yml` runs this setup whenever these settings change on `main`, using the `CLOUDFLARE_API_TOKEN` Actions secret. It can also be run by hand from the Actions tab.

The settings include Cloudflare's build watch paths: a push to `main` deploys only if it changes the game itself (`game/`, except its tests, configs used only by tests, and this setup). Pushes that touch only docs, prompts, workflows or prototypes don't deploy.

The setup assumes two things already exist on the account: Cloudflare's GitHub app with access to the repository, and a build token with the name given in the settings. You create a build token once, in the Worker's build settings in the Cloudflare dashboard.

To deploy by hand, run `npm run deploy` in `game` with `CLOUDFLARE_API_TOKEN` set, or after `npx wrangler login`. This doesn't work from a Claude Code cloud session whose Cloudflare token is a network secret. The proxy puts that token on every request to `api.cloudflare.com`, which includes the static-file uploads. Those uploads carry their own short-lived token, so they fail with 401. Push to `main` instead.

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
