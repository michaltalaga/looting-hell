# Shared memory

Lasting decisions, Michal's preferences and hard-won facts, one line each. Every session loads this file through `CLAUDE.md`. Don't repeat what the code, `CLAUDE.md` or the git history already says.

## Decisions

- Claude runs in GitHub Actions only to fix failing Dependabot PRs and for the weekly docs cleanup, never on anyone else's PR: those runs hold secrets and a write token.
- Docs cleanup reaches `main` through a pull request that Michal reviews, because it deletes text. All other work merges straight into `main`.
- Deploys come from `live`, which only CI moves, after the tests pass on `main`: the same setup as Michal's taiverns repository, chosen for having no polling or waiting.
- 3D characters (agreed 2026-12-16): made by Blender scripts from MPFB bodies, one shared skeleton per body family (humanoid only at launch; headless, short and four-armed are variants of it), parts and weapons in bone sockets, AI only for materials and rigid parts, fighters assembled in the game at runtime. Animation: the free versions of Quaternius's Universal Animation Library 1 and 2 (CC0), retargeted by script onto each body (Michal chose this 2026-12-16; the paid Source versions or Cascadeur Indie if more is needed). The admin panel is the content editor (next line).
- Fighter looks (built 2026-12-16): bodies, parts and looks are content edited in the editor, their models made by Generate there and committed under `game/public/models/`; parts are placeholder shapes from `parts.py` until AI-made parts replace them.
- Content editor (agreed 2026-12-16): warbands are templates, Mordheim or Warcry style, kept as data files and edited in a local tool that is never deployed. Its numbers are placeholders until the rules are settled. Blender runs in the tool itself, from a private copy it downloads (Michal has no Python and wants none); only GPU jobs (textures, models from pictures) go to tAIverns.

## Preferences

- Node: always the latest release, pinned in `game/.nvmrc`.
- Michal writes in Polish; always reply in English.

## Learned

- The Claude Actions secret `CLAUDE_CODE_OAUTH_TOKEN` comes from `claude setup-token` on Michal's account.
- E2E in a Claude cloud session: Playwright's own browser isn't installed. Run it with a temporary config whose `launchOptions.executablePath` is `/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`; the full `/opt/pw-browsers/chromium` fails every test on a favicon 404.
- Screenshot baselines made in a cloud session are compared in CI by a newer Chromium (the session has build 1243, Playwright 1.66 uses 1259), which draws text edges slightly differently: a text-dense page differs by about 3,000 pixels at Playwright's default threshold 0.2 and by a handful at 0.6, while a moved heading or a narrower column still differs by thousands. Such pages' screenshots use threshold 0.6; one changed number or word is caught by the test's own checks, not the screenshot.
- Lint is oxlint, not ESLint: typescript-eslint doesn't support TypeScript 7 (checked 2026-12). oxlint's type-aware rules run on tsgolint, which does.
- tAIverns: the tAIvern's store is Michal's OneDrive; how sessions use tAIverns, and the cloud setup, are in `.claude/rules/taiverns.md` (from taiverns-client-app-template).
- tAIverns images: `qwen-image-2.1` is on the shelf (its files come from two Hugging Face repositories, so it was added with `POST /pools/{pool}/models/{name}/versions`, not `add_model`). At the engine's default settings its images come out nearly black; `steps` 30 and `cfg` 4 work.
- tAIverns image licences: `qwen-image-2.1` is research-only, so its images are drafts. `flux-3-image-klein` (FLUX Kommunity licence) allows commercial use of its images while revenue is under $5M; it was added from ungated repositories (leejet's GGUF Q8, Qwen3-VL-4B GGUF, the FLUX.2 VAE from Comfy-Org/Flux-2-Klein-4B), so peons need no Hugging Face token.
- Ming-Image-0.2-Design (MIT) can't run on tAIverns yet: it needs stable-diffusion.cpp master-1141 or newer (the plugin pins master-1127), a `--tokenizer` file and a flow shift setting, which the `stable-diffusion-cpp` plugin doesn't have (checked 2026-12-15).
- tAIverns 3D: `trellis-2-4b` (TRELLIS.2, MIT; its DINOv3 image encoder's licence allows commercial use) is on the shelf for `mesh.generate`, from `ilintar/trellis2-gguf`'s `q8` folder, with resolution 512 as its default. On RYZEN7, 512 takes 1–1.5 minutes a model and looks nearly as good as 1024, which takes 4–6; a subject with many small parts (a chest of coins) takes about 5 times longer either way. Hunyuan3D is out: its licence excludes the EU (checked 2026-12-15).
- 3D by script: Blender runs headless in a cloud session as the `bpy` package from PyPI (download.blender.org is blocked). Its procedural materials don't reach a GLB: bake them into textures first. Models from primitives, in Blender or in code, look like toy figures next to TRELLIS.2 (compared 2026-12-15).
- Image-to-3D beyond TRELLIS.2 (checked 2026-12-15): Pixal3D (MIT) runs on trellis.cpp v0.8.1; Direct3D-V3 (MIT), texturing a given mesh from a picture (`--texture-mesh`) and an exact triangle target (`--faces`) are only in trellis.cpp's unreleased main. PartCrafter (MIT) and FlexPart (Apache) make separate parts, UniRig (MIT) rigs a mesh; none runs on tAIverns yet. Stable Fast 3D is free only under $1M revenue a year.
- Character pipeline building blocks (checked 2026-12-16): MPFB's bundled assets (base mesh, body targets, rigs; clothes and skins are a separate download) and its output, scripted or not, are CC0; its code is GPL but never ships. HY-Motion 1.0 (text-to-motion) is out: its licence excludes the EU. Cascadeur's free plan is non-commercial and can't export; its paid Indie plan allows commercial use under $100k a year. Babylon 9 has animation retargeting across proportions and bone names, additive layers, `attachToBone` and baked vertex animation for instances.
- Generate in a cloud session: download.blender.org is blocked, so the editor's own Blender download has never run here; run the editor with `ADMIN_BLENDER_COMMAND` set to a venv's Python that has `bpy` from PyPI, and `ADMIN_BLENDER_RESOURCES` to a folder holding MPFB in `extensions/user_default/mpfb`.
- Babylon draws WebGL in headless Chromium (CI's, a cloud session's) only with `--use-angle=swiftshader --enable-unsafe-swiftshader`; a warband's 3D lineup then takes several seconds to show.
- MPFB in a cloud session: copy `src/mpfb` from its GitHub repository into Blender's `extensions/user_default` folder and enable `bl_ext.user_default.mpfb`. Its clothes and skins come from a host the cloud blocks, so the first test cut clothes from the body's own helper geometry.
- Babylon: a material decides whether to read a shadow map when it compiles, and only if the caster list isn't empty then; after changing casters, mark materials dirty (`Material.LightDirtyFlag`). A prop follows a bone when parented to `bone.getTransformNode()` with an identity transform; `attachToBone` misplaced it.
- Speed measured in a cloud session is software drawing on the CPU (a frame with 20 fighters takes about 0.4 s there): judge speed only on a machine with a graphics card.
- Fighter speed (measured 2026-12-16 on an RTX 4060 Ti, test page in the character pipeline thread): a skeleton per fighter costs about 0.7 ms of CPU per fighter per frame (about 25 fighters at 60 fps). Animation baked into a texture per body part and one thin-instance draw per part: 400 fighters at 8.3 ms per frame, 2.4 ms of CPU, 62 draw calls.
- Quaternius's libraries: itch.io and quaternius.com are blocked in a cloud session; Quaternius uploads the same free versions to OpenGameArt, which the looting-hell environment allows (2026-12-16).
- Babylon thin instances can't carry a mirror: a glTF model's root flips handedness, so keep that flip in the mesh's own matrix and put only the rest in the instance matrix, or the faces turn inside out.
- Blender scripts: after a bmesh edit (a bisect, a hole fill), `obj.bound_box` is stale; measure bounds from the mesh's vertices.
