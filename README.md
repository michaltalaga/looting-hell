# Looting Hell

An original browser skirmish game of the 1500s: a warband of common people camps on the road to the gate of Hell and goes in to loot it. For one player for now.

## game

The game lives in `game/`. How each part is meant to be is in `docs/design/`, such as `camps.md`, `strategic-layer.md` and `hex-battle.md`. The code follows `CLAUDE.md`.

```sh
cd game
npm install
npm start      # the game with the content editor at /admin/
npm run check  # everything CI runs
```

On Windows, `game.ps1` and `admin.ps1` in the root start the game and the content editor.

Work reaches `main` through a `to-main/<topic>` branch and deploys from `live`, which only CI moves: see `CLAUDE.md` and `.claude/rules/cloudflare.md`.

## Templates

The working rules, hooks, lint settings, workflows and deploy setup come from Copier templates: [project-template](https://github.com/michaltalaga/project-template), with [cloudflare-app-template](https://github.com/michaltalaga/cloudflare-app-template) and [taiverns-client-app-template](https://github.com/michaltalaga/taiverns-client-app-template) on top. Pull in their changes with `node scripts/update-templates.ts`.
