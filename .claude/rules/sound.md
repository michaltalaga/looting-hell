# Sound

Why it is as it is: `docs/design/sound.md`.

- **Tests and previews are silent** (Michal, 2026-12-25). The game asks the browser itself whether a program drives it or it has no window (`isAutomated`), and then plays nothing, starts no sound engine and fetches no sound, so this holds for any script, not only the project's own tests. A page gets its sound from `composeSound` alone, never from an `Audio` or `AudioContext` of its own. Only a test about sound itself passes for a person's browser (`tests/e2e/listener.ts`), and Playwright's browser is mute besides.
- **Sound only listens.** The rules, the camp and the battle announce what happened; `CampSounds` and `BattleSounds` decide what that sounds like, and a `SoundPlayer` plays it. Nothing waits for a sound.
- **A new sound** is a recipe in `game/tools/sounds/recipes.ts` (which recordings, cut and mixed how), made by `npm run bake:sounds -- <its name>` in `game/` (it needs ffmpeg), and a line in the theme's `soundBook.ts`, which gives it its page in the editor. Every take is made equally loud by the script, so a line's volume says only how loud it is beside the others.
- **Recordings** are kept in `pipeline/sources/sounds/`, each listed in its `sources.json` with its author, page and licence: CC0 only, so the game needs no credits for them.
- What a weapon or a battlefield sounds like is content: the "Sounds like" field in the editor, whose choices are in `soundBook.ts`.
