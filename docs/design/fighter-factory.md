# Fighter factory: from a warband's concept art to its fighters

Status: replaced on 21 December 2026 by the drawn fighters (`.claude/rules/content-editor.md`): four views drawn over the body family's body, Pixal3D, then our own clean-up, paint and weight copy. This plan is kept for its reasons; where it differs (one picture, TRELLIS.2, a brief written by Claude), the built line wins. Before that: paused on 19 December 2026, when Michal chose ready-made models for a while.

## Why the first fighters looked bad

In the concept art Mad Meg's matriarch wears a headscarf, a laced bodice, rolled sleeves, a stained apron over a red dress, and shoes. The fighter made from her was a bald body in a plain orange gown. No step was broken: the approach caps the result. Every visible thing (a garment, hair, a hat, a species' head) had to exist as code or as numbers first, so a fighter could only be as rich as the code written for it, and each new look needed more code. That is the opposite of a factory.

Models that make a 3D model from a picture draw all of that in one piece: clothes, folds, hair and face. What they can't give is what a game needs: the right size, a known skeleton, clips, sockets, a triangle budget. Scripts are good at exactly that, and at nothing else.

## The idea

1. **The look comes from a picture, the structure from scripts.** The model made from a picture of the whole figure is the fighter, in one piece. No code knows a garment, a hairstyle or a species.
2. **A mannequin ties the two together.** The picture is drawn over a plain mannequin whose skeleton is known (never shown in the game), so the model comes out in a known pose and size and takes its skeleton and weights from the mannequin. No AI model that rigs a figure can be made to use a given skeleton reliably (checked December 2026), and every fighter must share one, for the clips and the sockets.
3. **Judge early, where it is cheap.** Michal chooses the picture; everything after it runs alone and checks itself, and a bad result names the step to blame.

Decisions on the way:

- The picture is a painted miniature, not the concept art's drawing style: a drawn outline or a painted shadow ends up printed on the model's sides. The warband shows in what the fighter wears and its palette.
- TRELLIS.2 at 512 gives soft faces and mittens for hands; 1024 is needed for real results.
- Numbers catch only gross failures (others who built such checks report models that pass them and are plainly broken), so a contact sheet of each fighter is always looked at.
- Armour and hats no longer swap at runtime; weapons, shields and what is carried still do.

## Tools tried or weighed

- Pictures: `flux-3-image-klein` `image.edit` (FLUX Kommunity licence, commercial use under $5M revenue). 3D model: TRELLIS.2 through trellis.cpp (MIT). Mannequin and skeleton: MPFB's `game_engine` rig (output CC0). Clips: Quaternius's Universal Animation Libraries (CC0).
- Weights: "Robust skin weights transfer via weight inpainting" (2023), by [reference code](https://github.com/rin-23/RobustSkinWeightsTransferCode) (MIT) or the [Blender add-on](https://github.com/sentfromspacevr/robust-weight-transfer) (GPL, fine as a tool).
- Back views: trellis.cpp's main branch takes several views of one figure; on its own test a back view halved the back's error.
- Pixal3D (MIT, on trellis.cpp) follows the picture more closely; one source says part of it is non-commercial, so read its notice first.
- Hosted services still make better figures than any open model: Tripo's API about $0.30 a textured model and $0.25 a rig, Meshy's about $0.60 a model. Pictures would leave Michal's machines and each model costs money: his choice.
- SkinTokens (MIT, 14 GB of GPU memory) for weights by AI; it invents its own skeleton, so only its weights are of use.
- Two open projects do much of the clean-up and rigging with other tools: [image-to-3dlab](https://github.com/Bingeljell/image-to-3dlab) (Apache-2.0) and [reference-asset-compiler](https://github.com/raydeStar/reference-asset-compiler) (MIT). Found by search and not read by hand: check each licence before taking code.

## Not human

- **A humanoid with another surface** (lizardman, devil): only a brief; the picture puts a snout, horns or scales on the mannequin.
- **A humanoid with something that moves** (tail, wings, extra arms): the body names it, a chain of bones is laid along it and its motion is computed and baked for every clip. A tail can't be seen from the front, so such a body needs the back view.
- **Not a humanoid** (a hound): a body family of its own with its own mannequin, skeleton and clips (Quaternius's animal packs are CC0).

## What makes it a factory

- **Steps remember.** Each step has its own version and keeps what it made, keyed by what it was made from, so changing a late step makes nothing early again.
- **A golden set** of hard cases (long skirt, big hat, plate armour, thin old man in a robe, lizardman with a tail, very stout build) is made again after any change to a step and shown beside the last approved sheets.
- **The same makers run from the command line**, so a session can look at the contact sheets itself.
- **Rejections are kept**, with Michal's reason in a few words, to show which step to improve next.

## Rules for the session that builds it

- Look at every picture and contact sheet you make, beside the concept art, before saying a stage is done. "It runs" is not done.
- A fighter that looks wrong is fixed in its brief, a prompt, a setting or a step's script: never with code that knows that fighter, a garment or a species.
- Change one step at a time and make the golden set before and after.
- GPU work is slow: never make a picture or a raw model again because a script after it changed.
- After three tries at a problem with no visible gain, stop and show Michal what you have.

## Risks

- **Skirts and robes deform badly.** A few skirt bones that follow the legs, their motion computed per clip like the tail's. Babylon has no spring bones of its own.
- **Fighters of one warband don't match.** Pull each texture's colours to the palette, as the UI kits do.
