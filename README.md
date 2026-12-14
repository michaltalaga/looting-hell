# Mordcry

An original browser skirmish game in a dark-fantasy ruined city: a shared city campaign where warbands fight over loot, with live 1v1 tactical battles in 3D.

## prototypes/scene-test

A graphics and performance test for the battle view: one ruined street at night, animated fighters, fog, torchlight and particle fire, rendered with Babylon.js (WebGPU, falling back to WebGL 2).

Quality presets (Low, Medium, High, Ultra) can be picked in the panel; Auto starts from a guess based on the GPU and steps down when the frame rate drops. Add `?engine=webgl` or `?engine=webgpu` to the URL to force a renderer.

The fighter model is Babylon's public "Xbot" sample, used as placeholder art. Fighters are animated on the graphics card: a build step (`scripts/bake-fighter.mjs`, run automatically by `npm run dev` and `npm run build`) downloads the model from `assets.babylonjs.com` and records every frame of its animations into `public/baked/`. The browser only plays that data back, blending two clips per fighter, and each team is drawn in a handful of batched draw calls. `npm run bake` forces a fresh bake.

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
