# Shared memory

Decisions, Michal's preferences and hard-won facts that no other file holds, one line each. Every session loads this file through `CLAUDE.md`, so every word of it costs. Don't repeat what the code, `CLAUDE.md`, a rule, another doc or the git history already says.

What was decided about one part of the game is in that part's doc alone. Read it before you change that part, and write a new decision there, not here:

- `docs/design/camps.md`: the camp, its people, buildings, funerals, hiring and the missions board
- `docs/design/hex-battle.md`: battles, their flow, rules, houses, places and looks
- `docs/design/strategic-layer.md`: missions, economy, who goes, what follows a battle, a campaign's events
- `docs/design/hell-map.md`, `bureaucracy.md`, `setting-looting-hell.md`: Hell, its map, its offices, the setting
- `docs/design/ui-kits.md`: how screens, buttons, signs and cursors look
- `docs/design/assets.md`, `pixel-fighters.md`: figures, props and their models
- `docs/design/sound.md`, `balance.md`; `docs/engineering/`: performance, and what players really did (look there first when Michal says that something went wrong in a battle)

What none of them says is Michal's is Claude's call, and open to him.

## Decisions

- Claude runs in GitHub Actions only to fix CI, to clean the docs and to write release notes; never on anyone else's PR, as those runs hold secrets and a write token.
- Docs cleanup reaches `main` through a pull request that Michal reviews, because it deletes text.
- Work is tested before it is in `main` (Michal, 2026-12-26): a third of failed CI runs only repeated a fault already there. `test:joined` runs on branch and `main` together, as two pieces of work that each passed alone broke `main` twice in a day.
- CI finishes each run it has started (2026-12-25): cancelling on newer pushes meant nothing went live for an hour and a half on a busy evening. The template still cancels.
- 3D browser tests get a second try on CI (2026-12-24), as some pages are too slow there. A test that keeps needing it is to be made lighter.
- Single player for now (Michal, 2026-12-16), with any number of games, kept in the cloud. The browser sends the whole save, so a player can edit their own; multiplayer would need the server to run the rules.
- Removed at Michal's wish, still in git: the real-time Skirmish with ragdolls and bombs (5254178), as it was quite unlike the game's battles, and a look drawn by an AI over the 3D models (d1993a67).
- Title screens (Michal, 2026-12-16): all the logo looks are in the game, switched from its menu, until he picks one. No "press any key".
- The favicon, a horned gold skull, is his pick of ten for now (2026-12-25); the other nine are in the `favicon` files.
- Bands on the games screen are all drawn at one size (Michal, 2026-12-25, who asked why some people were huge): a larger band takes more room.
- Ways of making fighters that failed, each judged by Michal (2026-12-18 to 21): MPFB bodies in scripted clothes (whatever the concept art showed, a bald body in a plain gown), a kit's base bodies dressed in its pieces (no non-human ones), and four AI-drawn views turned into a model (blurry faces, torn dresses). Since 2026-12-23 figures are sculpted in code.
- Warband art, still searching (Michal, 2026-12-17): posed like a miniatures lineup, leader front centre, nearer to Diablo 2 or 3; he liked gouache and ink, rejected stained glass and painterly grimdark. FLUX's dull colours are fixed by naming bright ones per figure, not by raising saturation later. No second warband until he picks. All pictures: https://claude.ai/artifact/2SmTf3mQPYh4AGyxfs2szs
- Left on purpose after an outside review (issue 31) until a change needs it: `Troupe` beside `Goings`, and the tavern's hall beside the scenery's house.

## Preferences

- Michal writes in Polish; always reply in English.
- Node: always the latest release, pinned in `game/.nvmrc`.
- The mechanism first, content later (Michal, 2026-12-28, for the whole game): build what supports everything and can be added to; a few examples of content do.
- What is made in bulk from a warband's art is a factory (Michal, 2026-12-17): build the whole chain first, improve each step later, so that adding a warband becomes one click.
- Tests, simulations and balancing go by Mad Meg's mob alone for now (Michal, 2026-12-28), as the Landsknechts aren't being worked on. Taking them out of `tests/unit/support/warbands.ts` brings them back into the scene tests.
- Design screens as a UI designer would for a person (Michal, 2026-12-18): little and only what matters at first, details folded away, technical settings under Advanced.
- Where the look of something is his to pick, show several, in the game's own size and place; he is picky about icons (2026-12-28).
- He dislikes arbitrary limits (2026-12-16): every one needs a reason in the game's world.
- Phones (Michal, 2026-12-25): the game isn't made for them, but he looks something up on his Android now and then, so what is broken there gets a small fix, not a design of its own.
- Build, test and mention nothing for browsers that can't draw 3D (Michal, 2026-12-25). The plain camp stays only because browser tests run far quicker on it.
- Don't check the live site in the cloud browser: each click there asks Michal to approve it (2026-12-16). Trust CI and the Cloudflare API's deployment list.

## Learned

- Secrets and accounts: `CLAUDE_CODE_OAUTH_TOKEN` comes from `claude setup-token` on Michal's account. contact@lootinghell.com forwards to him through Cloudflare Email Routing, set up in the dashboard, which a cloud session's token can't reach.
- Sign-in (2026-12-17): Google's is published. Facebook's app is in development mode, so only its admins can sign in, until Michal does Meta's business verification.
- To test or deploy `main` by hand, start CI on it: `gh api -X POST repos/michaltalaga/looting-hell/actions/workflows/ci.yml/dispatches -f ref=main`.
- Lint is oxlint, not ESLint: typescript-eslint doesn't support TypeScript 7 (checked 2026-12).
- npm 12 skips a dependency's install script that `allowScripts` in `package.json` doesn't list. Approve one by name, not version (`npm install-scripts approve <pkg> --no-allow-scripts-pin`), or each of Dependabot's bumps needs it again.
- Cloudflare's builds take Node's version from `.node-version` before `.nvmrc` (2026-12-27): keep `.nvmrc` alone, or the site is built with another Node than CI tests.
- Cloudflare's Vite plugin reads no `wrangler.jsonc` since version 2 (2026-12-28), hence `cloudflare.config.ts`; `wrangler deploy` never reads that. After updating what stores something, save with the old version and look with the new, or local games seem gone.
- CI was slow mostly from waiting (measured 2026-12-28): a free account gets 20 machines at once, so fuller parts help, not more of them. How many 3D tests can run at once shows only on CI. Turned down: coverage once a night, and running only the tests that a change could affect.
- To measure something on CI's machines: a throwaway branch whose `npm run check` runs only that, started by `workflow_dispatch`.
- `npm start` is slow once after any change of `package-lock.json` on Michal's computer (92 s, 2026-12-29): Vite bundles all packages anew and Windows Defender most likely slows it. He doesn't want a Dev Drive.
- When Michal sees a fault that tests don't, look at the game as `npm start` serves it first (styles and files come in another order there), then in a browser profile that has had the old version open.
- Windows start scripts: `npm` in PowerShell is `npm.ps1`, which evaluates its line in its own scope, so `$PSScriptRoot` has to be put in a variable first.
- Speed in a cloud session is that of drawing on the CPU: judge it only on a machine with a graphics card. Find what is slow with a CPU profile of the second after the click; `DoUpdateLayers` in a trace is that drawing, no fault of the game.
- To film or test a page frame by frame: Playwright's `page.clock`, paused before the page opens, gives one frame per `fastForward`; CSS animations keep real time, so set their `currentTime`. `Page.startScreencast` catches what blinks for less than half a second.
- Screenshots made in a cloud session differ from CI's at the edges of letters and icons, so text-dense pages compare at threshold 0.6. That hardly sees changes among dark colours: after a deliberate change re-make baselines with `--update-snapshots=all` and look at them.
- A test that fails now and then, or runs out of time only in CI, has often found a fault of the game: play it on the commit before on the same machine, and look at the longest single step, not the sum, before blaming the machine.
- After changing how people walk, fight or carry, play hundreds of battles with the simulator (`npm run balance`) and see that each ends (2026-12-28): it found people held up by each other for good, which no test did.
- For whatever is new in the content, one test goes all the way from the content as shipped to the battle as opened (2026-12-31): a trait passed 7,900 tests and never reached the game, as they all built fighters by hand.
- Look at every new model in the game's own 3D view (2026-12-24): two swords saved with Blender's default cube passed every check.
- A browser test cut off from outside leaves `wrangler dev` running, and the next run takes that server with the old build. Stop a run with `timeout -s INT`, and look for a leftover `workerd` before trusting a failure.
- A Playwright click cut off by its time limit goes on swallowing the mouse: press a button that may be gone with `dispatchEvent`. `route` turns the browser's cache off: to measure a second visit, block hosts with `--host-resolver-rules`.
- A Playwright locator looks about twice a second: for what shows more briefly use `page.waitForFunction` with `polling: "raf"`. In unit tests wait with `expect.poll`, never `vi.waitFor`, whose limit is a second.
- To change a `GridSpace` in a test, patch its class, never the instance: `withOpen` makes copies that don't have the patch.
- Many threads opening one new SQLite file and setting WAL get "database is locked" whatever the `busy_timeout`: have one open it first.
- What the player has seen can't be kept in the page's memory: a phone drops and reloads a page nobody looks at. Keep it in `tabSettings`.
- Text on an element that grows or shrinks (2026-12-25): with a `background` picture of its own Chrome draws it anew at every size. Put the picture on a pseudo-element; `will-change` doesn't help.
- CSS `border-image` at 110 to 150% scaling leaves hair-thin gaps between its parts: lay the piece's own plain colour behind it. A grid row shrinks for a part that scrolls inside only when the grid has a `height`, not a `max-height`.
- Babylon: put an engine away with `retireEngine` and set lights with `takeLights`, as models go on loading after a view is left, and each one loaded raises the lights of every material.
- Babylon: a loaded glTF model's root mirrors it. Keep that flip in the mesh's own matrix, as instances can't carry it, and give a mesh of ours hung under such a model `scaling.x = -1`. A mesh of several colours comes as one mesh for each under a node: move and count the node.
- Babylon: copies of a model share their geometry and with it their thin instances (`makeGeometryUnique()`, or `InstanceBatch`). After `setVerticesData` on a frozen mesh call `refreshBoundingInfo()`, or it vanishes.
- Babylon: a material decides whether to read a shadow map as it compiles, and only if there are casters then: mark it dirty after changing them.
- Babylon: `camera.target = …` turns an `ArcRotateCamera`; `setTarget(target, false, false, true)` keeps the side. A `Vector3` spread has no `x`, `y`, `z`.
- Babylon: a PBR material makes see-through surfaces more solid by gloss unless `useSpecularOverAlpha` and `useRadianceOverAlpha` are off. `StandardMaterial` caps the sum of its lights at 1, so more light turns things yellow, not brighter.
- Babylon: in a material plugin a regular-expression key rewrites a line of the shader, and has to take in the line's `;`. A `RawTexture` made with mipmaps gets none filled: make it without. `disposeOnStop` disposes a particle texture that others share.
- Babylon's inspector adds 600 MB to `node_modules`: load `babylonjs-inspector`'s one-file bundle from jsDelivr instead, with the game's Babylon as its globals.
- Blender in a cloud session is the `bpy` package from PyPI: 5.3.1 aborts on `read_factory_settings`, 5.2.6 works. Procedural materials don't reach a GLB unless baked. A script named like a standard module breaks `import bpy`, and two folders on the path mustn't both have a module of one name.
- Blender: `bound_box` and `dimensions` are stale after an edit of the mesh: measure its vertices. In Decimate's collapse mode a vertex group's weight is how readily a vertex is cut (0 never); clear custom normals after joining pieces.
- Licences (checked 2026-12): free for the game are FLUX (`flux-3-image-klein`, under $5M revenue), `ming-image-0.2-design`, TRELLIS.2 and Pixal3D. `qwen-image-2.1` is for research only, so for drafts. Hunyuan3D and HY-Motion exclude the EU.
- `qwen-image-2.1` draws nearly black pictures at its default settings: `steps` 30 and `cfg` 4 work.
- `ming-image-0.2-design` draws one thing alone on plain black so that it cuts out cleanly, and spells short titles right. Say what holds a strip and where ("two rivets, one near its left end"), or it puts none or four.
- FLUX image.edit keeps a guide's grey fills, so give it black lines on white. It slips by a pixel or two and draws things smaller than the guide. For a thing alone ask for a still life with no person, naming only its owner. "Each part in a colour of its own" makes a camouflage of it.
- A Generate left behind by a closed editor or a sleeping session still runs on tAIverns: running it again collects what it made.
- Wikimedia Commons from a cloud session: fetch thumbnails from `upload.wikimedia.org` in standard widths (960, 1280, 1920), list by name prefix, 50 titles a request, with a program's name in `User-Agent`; it is throttled hard. The Met: `/public/collection/v1.1/search`, fast.
