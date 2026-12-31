# Sound

Why it is as it is: `docs/design/sound.md`.

- **Tests and previews are silent** (Michal, 2026-12-25), so a page gets its sound from `composeSound` alone, never from an `Audio` or `AudioContext` of its own. Only a test about sound itself passes for a person's browser (`tests/e2e/listener.ts`).
- **Sound only listens.** The rules, the camp and the battle announce what happened, and nothing waits for a sound.
- **A new sound** is a recipe in `game/tools/sounds/recipes.ts`, made by `npm run bake:sounds -- <its name>` in `game/` (it needs ffmpeg), and a line in the theme's `soundBook.ts`. What a weapon or a place sounds like is content.
- **Recordings** are CC0 only, so the game needs no credits for them, each listed with its author, page and licence in `pipeline/sources/sounds/sources.json`.
