# Mordcry

An original browser skirmish game in a dark-fantasy ruined city: a shared city campaign where warbands fight over loot, with live 1v1 tactical battles in 3D.

## prototypes/scene-test

A graphics and performance test for the battle view: one ruined street at night, animated fighters, fog, torchlight and particle fire, rendered with Babylon.js (WebGPU, falling back to WebGL 2).

Quality presets (Low, Medium, High, Ultra) can be picked in the panel; Auto starts from a guess based on the GPU and steps down when the frame rate drops. Add `?engine=webgl` or `?engine=webgpu` to the URL to force a renderer.

The fighter model is Babylon's public "Xbot" sample, loaded from `assets.babylonjs.com` as placeholder art.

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
npm run build
npx wrangler deploy
```

With Git-connected builds (Workers Builds or Pages), set the root directory to `prototypes/scene-test` and the build command to `npm run build`. Pages also needs the build output directory `dist`; Workers deploys with `npx wrangler deploy`, which reads `wrangler.jsonc`.
