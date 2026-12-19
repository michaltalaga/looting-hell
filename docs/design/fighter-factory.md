# Fighter factory: from a warband's concept art to its fighters

Status: paused on 19 December 2026, when Michal chose ready-made models for now (the Fighters grid dresses a kit's base body in its pieces; `.claude/rules/content-editor.md`). Before that: plan, taken by Michal on 18 December 2026 as the one to build. Not built, and its main bet is untested (see "Build order", stage 0). It replaces the recipe the Fighters grid runs today (an MPFB body in a garment sewn by script). The grid, its step list, the AI jobs and the Blender runner stay as they are.

## Why the first fighters looked bad

In the concept art Mad Meg's matriarch wears a headscarf, a laced bodice, rolled sleeves, a stained apron over a red dress, and shoes. The fighter made from her is a bald body in a plain orange gown. No step is broken: the approach caps the result. Every visible thing (a garment, hair, a hat, a species' head) had to exist as code or as numbers first, so a fighter could only be as rich as the code written for it, and each new look needed more code. That is the opposite of a factory.

The models that make a 3D model from a picture (TRELLIS.2, which already makes parts and props here) draw all of that in one piece: clothes, folds, hair and face. What they can't give is what a game needs: the right size, a known skeleton, clips, sockets, a triangle budget. Scripts are good at exactly that, and at nothing else.

## The idea

1. **The look comes from a picture, the structure from scripts.** Each fighter type gets one picture of its whole figure, drawn from the warband's concept art. The model made from that picture is the fighter, in one piece. No code knows a garment, a hairstyle or a species.
2. **A mannequin ties the two together.** The picture is drawn over a plain mannequin whose skeleton is known (an MPFB body, never shown in the game). So the model comes out in a known pose and size, and takes its skeleton and weights from the mannequin. No AI model that rigs a figure can be made to use a given skeleton reliably (checked December 2026), and every fighter must share one, for the clips and the sockets.
3. **Judge early, where it is cheap.** Michal chooses the picture: seconds to make, seconds to judge. Everything after it runs alone and checks itself, and a bad result names the step to blame.

## The line

| # | Step | Made from | Makes | Tool | Today |
|---|------|-----------|-------|------|-------|
| 1 | Brief | concept art, fighter type | what this fighter looks like, in a few sentences, and which figure of the concept art it is | Claude Code in a session, or Michal by hand | new field |
| 2 | Guide | the fighter type's body | the mannequin seen from the front and from behind, and where its joints are in those pictures | Blender, MPFB | `body.py`, `face_paint/guides.py` |
| 3 | Model sheet | guide, brief, the figure cut from the concept art, the warband's style words | four pictures of the fighter alone, standing as the mannequin stands | FLUX `image.edit` on tAIverns | job path there (`redrawStep.ts`), prompt new |
| 4 | Choose | the four pictures | the one used | pose check, then Michal | `face_paint/fit.py` as a start |
| 5 | Model | the chosen picture | a raw 3D model with its colours | TRELLIS.2 `mesh.generate` on tAIverns | there, for parts (`aiSources.ts`) |
| 6 | Clean | raw model, guide | the model in one solid piece, to size, on the ground, a near and a far copy within their triangle budgets, one texture | Blender script | extend `clean_model.py` |
| 7 | Rig | clean model, mannequin | skeleton, weights, sockets | Blender script | new |
| 8 | Clips | rigged model | the game's clips | Blender script | `retarget.py` |
| 9 | Check | everything above | numbers, a contact sheet, pass or fail naming a step | Blender renders, script | new |
| 10 | Publish | checked model | `fighter.glb`, its preview, what it was made from | the grid | there |

About ten minutes a fighter with nobody watching, most of it on the GPU.

### 1. Brief

A fighter type's `look` gets `design`: what is seen on the figure, top to bottom (build, age, face, hair or headgear, each layer of clothes with its colour, shoes, what hangs on the body), and `figure`: the box of the concept art that holds this figure, if it is there. Claude Code writes both when a warband is added, by looking at the concept art; Michal edits them in the editor. What the fighter holds or carries on its back is left out: those stay parts in sockets.

### 2. Guide

One per body, made once: the MPFB body in its rest pose (arms about 45 degrees from the sides, legs apart), plain clay on light grey, seen without perspective, the figure centred with about a fifth of the picture free round it, so a hat fits. Its fingers are curled as if round a broom handle, so a weapon in the hand looks held and the model gets no thin fingers to melt. Beside each picture it writes where every joint is in it and how many metres a pixel is: the later steps use the picture as the bridge between the model and the mannequin.

A body is now only a mannequin: its clothes meshes, its hair and its skin colour go.

### 3. Model sheet

`image.edit` with the guide as the first picture and the figure cut from the concept art as the second: each picture given has one job. The prompt asks to redraw the mannequin as that character (the brief follows), keeping the mannequin's pose, size and place, whole from head to feet, hands empty, alone on plain light grey, with no ground and no base under it.

- **Its look is a painted miniature, not the concept art's drawing style**: matte colours, soft even light, no shadow cast, no outline round the figure. A drawn outline or a painted shadow ends up printed on the model's sides. The warband shows in what the fighter wears, its shapes and its palette; the drawing style (outlines, cel steps) is the battlefield Look's job in the game, which Michal is still choosing.
- Four seeds a fighter, as one job, 1024 pixels or more.
- A fighter with no figure in the concept art gets the whole concept art as the second picture, and leans on its brief.

### 4. Choose

A check drops pictures that can't work: more than one figure, a figure cut by the edge, limbs not where the mannequin's are (each arm's and leg's line from the guide must lie inside the figure). Michal picks among the rest in the editor. When a row or everything is made, the best by the check is taken and can be changed later.

### 5. Model

TRELLIS.2 from the chosen picture at resolution 1024: at 512 faces come out soft and hands as mittens, so 512 is only for trying things. Up to three seeds: the first that passes the model checks (step 9) is kept. A simplified copy of the raw model (about 60,000 triangles, a 2048 texture, under 6 MB) is kept in `pipeline/sources/fighters/`, as parts keep theirs, so the later steps can run again anywhere without a GPU.

### 6. Clean

- Weld the model's loose shells (a raw model can be hundreds), drop what is inside it and what floats beside it, and cut off any slab it stands on. Make it one solid surface before simplifying it, or it falls into fragments.
- Turn it to face +Z if it came out backwards (the front view that matches the picture better wins).
- Place it by the picture: scale and move it until its front outline lies on the chosen picture's figure in the guide's frame. It is then the mannequin's size and stands where the mannequin stands, and a tall hat doesn't shrink the fighter.
- Make a near copy and a far copy at the triangle budgets bodies have today (about 8,000 and 2,500), each with new UVs and its colours baked from the raw model into one 1024 texture. Keep base colour only, with constant roughness and no metal; a normal map only if the near view turns out to need it.

### 7. Rig

The mannequin and the model now stand in the same place in the same pose.

- **Skeleton:** the mannequin's (`game_engine`), as it is. Its finger, toe and face bones are folded into hand, foot and head: a fighter's hands are solid.
- **Weights:** each vertex takes the weights of the nearest point of the mannequin's skin, but only where that point is close and faces the same way. Everywhere else (a skirt, a hat, hair, a wide sleeve) the weights are filled in by spreading them over the surface from the vertices that have them. A loose piece with none follows the nearest bone. Then at most four bones a vertex, summing to one. This is "Robust skin weights transfer via weight inpainting" (2023); its code is free to use, see Tools.
- **Sockets:** the hand sockets move to the middle of the model's own hands, the head socket to the top of its head.

A long skirt follows the hips and both legs and stretches between them. At the game's distance that is accepted for now.

### 8. Clips

As today: the library's clips retargeted onto this skeleton in Blender.

### 9. Check

Each check belongs to a step, so a failure says where to look.

- **Model:** its front outline overlaps the picture's by 85% or more; it has depth (a flat relief fails); at knee and elbow height it has as many separate limbs as the picture shows; it is one shell after welding.
- **Clean:** triangles within budget, height as expected, feet on the ground.
- **Rig:** every vertex weighted; every bone that bends moves some vertices; every limb joint lies inside the model; nothing moves in the rest pose; in each clip's widest poses no edge stretches to more than twice its length.
- **Contact sheet:** the figure from the concept art, the chosen picture, the model from six sides, and four frames of walk and attack, in one image.

Numbers catch only gross failures: others who built such checks report models that pass them and are plainly broken. So the contact sheet is always looked at, by Michal or by the session that made the fighter, which answers a fixed list of yes-or-no questions about it (a face that reads as a face? two hands? the picture's colours? anything melted, torn or fused? a back that makes sense?).

### 10. Publish

`game/public/models/fighters/<warband>/<type>/`, as now. The model keeps the contract a body has today (a skinned mesh, its far copy, sockets, clips), so the game's baked animation draws it unchanged. As with UI kits, Generate only writes files, and Michal commits the fighters he likes.

## Tools

| Job | Tool | Licence | Notes |
|-----|------|---------|-------|
| Pictures | `flux-3-image-klein`, `image.edit` | FLUX Kommunity: commercial use under $5M revenue | in use; takes several pictures at once |
| 3D model | TRELLIS.2 (`trellis-2-4b`) through trellis.cpp | MIT | in use; 1024 fits a 16 GB card, about 3 minutes |
| Mannequin and skeleton | MPFB, its `game_engine` rig | what it makes is CC0 | in use |
| Clean, rig, clips, renders | Blender scripts in `pipeline/blender/` | Blender is a tool, never shipped | Blender's own Python has numpy and no scipy |
| Weights | [reference code](https://github.com/rin-23/RobustSkinWeightsTransferCode) (MIT), or the [Blender add-on](https://github.com/sentfromspacevr/robust-weight-transfer) (GPL, fine as a tool), whose point mode copes with bad meshes | | the method is small enough to write in numpy if neither runs in the editor's Blender |
| Clips | Quaternius's Universal Animation Libraries | CC0 | in use |

Tried next when a step isn't good enough, each a new provider of that step and nothing else:

- **Model, back views:** trellis.cpp's main branch (not in a release yet) takes several views of one figure; on its own test a back view halved the back's error. The back view is drawn by `image.edit` from the chosen picture over the mannequin's back guide, so both share a frame. It needs the tAIvern's engine updated.
- **Model, another one:** Pixal3D (MIT, on trellis.cpp) follows the picture more closely and was trained on four views; read its notice file first, since one source says a part of it is non-commercial.
- **Model, hosted:** the closed services still make better figures than any open model. Tripo's API is about $0.30 a textured model and $0.25 a rig, Meshy's about $0.60 a model with an A-pose setting. Pictures leave Michal's machines, and each model costs money: his choice.
- **Weights, by AI:** SkinTokens (MIT, 14 GB of GPU memory), to compare with the transfer. It invents its own skeleton, so only its weights are of use.

Two open projects do most of steps 5 to 8 with other tools; read how they clean and check a model before writing those scripts: [image-to-3dlab](https://github.com/Bingeljell/image-to-3dlab) (Apache-2.0) and [reference-asset-compiler](https://github.com/raydeStar/reference-asset-compiler) (MIT). Both were found by search for this plan and not read by hand: check each licence before taking code.

## Not human

- **A humanoid with another surface** (a lizardman, a devil, a walking corpse): only a brief. The picture puts a snout, horns or scales on the mannequin, and stiff extras follow the nearest bone.
- **A humanoid with something that moves** (a tail, wings, a second pair of arms): the body names it. The rig step finds it on the model (what sticks out behind the pelvis is the tail), lays a chain of bones along it, and its motion is computed for every clip and baked, as `tail_rig.py` does now. A tail can't be seen from the front, so such a body needs the back view.
- **Not a humanoid** (a hound, a toad the size of a cart): a new body family with its own mannequin, skeleton and clips (Quaternius's animal packs are CC0). No usable model makes motion for an arbitrary skeleton yet. Not before launch.

## What makes it a factory

- **Steps remember.** Each step has its own version and keeps what it made, keyed by what it was made from. Changing the rig step makes every fighter's rig, clips and check again, and no picture or raw model. The grid says what a fighter needs: a new picture, or only the scripts.
- **A golden set.** A few fixed fighters that cover the hard cases: a long skirt, puffed sleeves and a big hat, plate armour, a thin old man in a robe, a lizardman with a tail, a very stout build. After any change to a step they are made again and their contact sheets shown beside the last ones Michal approved. This is the pipeline's own test of quality; unit tests cover the scripts' logic.
- **From the command line too.** The same makers run without the browser, so a session can make a fighter, a row or the golden set and look at the contact sheets itself.
- **Rejections are kept.** When Michal rejects a fighter he says why in a few words. The notes show which step to improve next.

## What the editor shows

- **Warband page:** the concept art beside the band as made, in 3D, in one row. That is the question to answer: do they look like the same people?
- **Fighter:** the figure from the concept art, the chosen picture and the fighter in 3D with its clips playing, side by side, and one state: missing, choose a picture, making, ready, failed (with the step), out of date.
- **Folded away:** the four pictures to choose from, each step's picture and numbers, Make again from a step, and the brief.

## What goes

Once the new line makes a better matriarch than the old one: garments and their patterns, the cloth simulation, the clothes layers and hair of bodies, the look's clothes colours and hat, and the face paint experiment apart from its guide renders and the tail rig. Their content, schema, tests, rules and memory lines go in the same commits.

## Build order

Each stage ends with pictures Michal looks at. Nothing of the editor is touched before stage 2.

0. **Proof by hand.** With throwaway scripts: the matriarch, a thinner woman of the mob, and a lizardman from a brief alone, from guide to raw model. Show the concept figure, the picture and the raw model from six sides. It also settles, by trying both: the guide as clay, as a line drawing, or none (the pose asked for in words); the sheet as a painted miniature or in the concept art's style; TRELLIS.2 at 512 or 1024. **Stop here if the raw models aren't clearly better than the orange gown**: then the model step needs another provider, not more scripts.
1. **Stands and walks.** Clean, rig and clips for those three; contact sheets with poses. Stop and show: this is where others' attempts broke (arms that don't bend, skirts that tear).
2. **In the grid.** The steps in the Fighters grid, remembered step by step; choosing a picture; the command line; the golden set.
3. **In the game.** The skirmish draws made fighters with their parts in hand; performance baselines updated.
4. **A warband in one go.** Briefs for a whole warband, its row made at once, the warband page. Improve the weakest step by the golden set. Remove what goes.
5. **Not human.** The back view, then the lizardman with its tail through the same line.

## Rules for the session that builds it

- Look at every picture and contact sheet you make, beside the concept art, before saying a stage is done. "It runs" is not done.
- A fighter that looks wrong is fixed in its brief, a prompt, a setting or a step's script: never with code that knows that fighter, a garment or a species.
- Change one step at a time and make the golden set before and after.
- GPU work is slow: send a fighter's pictures as one job, and never make a picture or a raw model again because a script after it changed.
- After three tries at a problem with no visible gain, stop and show Michal what you have.

## Risks, and what to do then

- **Raw models aren't good enough** (melted faces, limbs fused, a back made up). Other seeds, then the back view, then another model, in the order under Tools.
- **The picture doesn't keep to the mannequin** under bulky clothes, or FLUX won't dress a clay figure at all. Stage 0 shows it. Then the pose is asked for in words, and the rig step finds each limb's middle in the model and moves the joints there.
- **Fighters of one warband don't match.** The same concept art and palette go into every picture; if needed, a step that pulls each texture's colours to the palette, as the UI kits do.
- **Skirts and robes deform badly.** A few skirt bones that follow the legs, their motion computed per clip like the tail's. Babylon has no spring bones of its own.

## What it changes

- It reverses "fighters are MPFB bodies with parts, AI only for materials and rigid parts" (16 December) and "clothes are sewing patterns" (18 December). What is kept from them: nothing AI-made is glued to a body, and each figure is made in one piece.
- A fighter type's armour and hat no longer swap at runtime: a look with a breastplate is another picture and another model. Weapons, shields and what is carried still swap.

## Open, for Michal

- Stage 0 could also send its three pictures to a hosted service, for about a dollar, to see how far TRELLIS.2 is from the best there is.
