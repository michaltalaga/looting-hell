import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import type { PictureFiles } from "../../uiKit/pictureFiles.ts";
import { pictureOf, pieceName, pieceSeed } from "../campStep.ts";
import type { CampStep, CampWork } from "../campStep.ts";

/** The model that paints over a guide: it edits pictures, and its pictures may be used commercially (FLUX Kommunity licence). */
export const PAINT_MODEL = "flux-3-image-klein";
/** How closely it follows the prompt: above its default, with a negative prompt of dull colours, which keeps its colours lively (`docs/memory.md`). */
const PAINT_CFG = 2.5;
const STYLE_FROM_REFERENCE = "Take the style, line and colours from the second picture, but none of its people, places or things.";
const NEGATIVE = "text, letters, numbers, signs, signboards, lettering, watermark, signature, people, faces, figures, dull colours, washed out, grey, muddy colours, frame, border";
/**
 * The ground is bare: the game puts the fire, buildings and clutter on it. Left to itself, FLUX paints a
 * camp's ground with a fire and carts round it.
 */
const GROUND_NEGATIVE = `${NEGATIVE}, campfire, bonfire, fire pit, ring of stones, buildings, houses, tents, carts, wagons, barrels, crates, pots, clutter, debris`;
/**
 * A standing piece is painted with no ground of its own, so it stands on any camp's ground (the game draws its shadow there):
 * left to itself, FLUX stands it on a patch of grass or earth.
 */
const STANDING_NEGATIVE = `${NEGATIVE}, ground, earth, soil, grass, lawn, base, platform, plinth, patch of ground, island, shadow`;
/** The fire or a thing of clutter is drawn alone: left to itself, FLUX draws the whole camp round it. */
const LONE_NEGATIVE = `${STANDING_NEGATIVE}, person, woman, man, character, buildings, houses, huts, tents, camp, village, scene, landscape`;
/** How a standing piece is drawn, whatever it is: alone, whole, and ready to cut out. */
const STANDING = "Seen from the front and a little above, whole, with no ground at all: no patch of earth or grass, no base and no shadow under it. Alone in the middle on a plain white background with nothing else around it, and no frame round the picture.";

/**
 * What AI is told to paint: the bare ground over the camp's layout, or one piece alone (the campfire, a
 * building, a thing of clutter), in the warband's style and with the note on what to change.
 */
export function paintPrompt(work: CampWork): string {
  const { piece, owner, style, steer } = work;
  const styleWords = style.styleWords.length > 0 ? ` In this style: ${style.styleWords.join(", ")}.` : "";
  const note = steer.note.trim() ? ` Above all: ${trimmed(steer.note)}.` : "";
  const reference = style.conceptArt ? ` ${STYLE_FROM_REFERENCE}` : "";
  const owned = `the camp of ${owner.name}${owner.tagline ? ` (${trimmed(owner.tagline)})` : ""}`;
  const camp = `${owned}${owner.look ? `: ${trimmed(owner.look)}` : ""}`;
  const end = `${styleWords}${note}${reference}`;
  switch (piece.kind) {
    case "ground":
      // The camp's look names its carts and clutter, which aren't painted into the ground, so only its owner is named.
      return `Paint the bare ground for a video game's camp screen, filling the line sketch exactly: the ground where ${owned} will stand, on a scorched plain at the edge of Hell. Seen from above at a slant, like a map in a board game. The line across the top is the horizon: above it the burning sky of Hell, and the far-off Hellmouth. Below it, wide, open, flat, bare trodden earth, empty from edge to edge, with nothing standing or lying on it: the camp's fire, buildings and clutter are put on it later.${end} No people, no campfire, no buildings, no carts, no clutter, no text.`;
    // The camp's look names the whole camp, which FLUX then draws round a piece standing alone, so only its owner is named.
    case "fire":
      return `Draw only a campfire for a video game's camp screen, the fire of ${owned}: a fire burning in a small ring of stones, and nothing else. ${STANDING}${end} No people, no buildings, no camp around it, no signs, no text.`;
    // A short name with the tagline's people beside it (Mad Meg's "peasant women") came back as one of the concept art's figures, so a thing names only the camp's owner.
    case "clutter":
      return `Draw only one object for a video game's camp screen, a still life with no person in it: ${piece.name}, lying about the camp of ${owner.name}, and nothing else. ${STANDING}${end} No people, no buildings, no camp around it, no signs, no text.`;
    case "building":
      return `Draw one building for a video game's camp screen: ${piece.name}, a ${piece.kindName.toLowerCase()}, in ${camp}. Seen from the front and a little above, the whole building with no ground at all: no patch of earth or grass, no base and no shadow under it; its walls and the things beside them end where they meet the ground. Alone in the middle on a plain white background with nothing else around it, and no frame round the picture.${end} No people, no signs, no text.`;
  }
}

/** What AI is told to leave out of the piece. */
export function negativeFor(work: CampWork): string {
  switch (work.piece.kind) {
    case "ground":
      return GROUND_NEGATIVE;
    case "building":
      return STANDING_NEGATIVE;
    case "fire":
    case "clutter":
      return LONE_NEGATIVE;
  }
}

function trimmed(text: string): string {
  return text.trim().replace(/[.\s]+$/, "");
}

/**
 * Has AI paint the piece over its guide, in the warband's style: the guide sets the layout, the
 * concept art (when there is one) the style. Uses the AI jobs given (tAIverns, or the tests' stand-in).
 */
export function paintStep(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): CampStep {
  return {
    id: "paint",
    async run(work, say) {
      const guide = pictureOf(work);
      const folder = await mkdtemp(join(tmpdir(), "looting-hell-camp-"));
      try {
        const guideFile = join(folder, "guide.png");
        await files.write(guideFile, guide);
        const input = { prompt: paintPrompt(work), negativePrompt: negativeFor(work), width: guide.width, height: guide.height, seed: pieceSeed(work), cfg: PAINT_CFG };
        const todo = { input, files: [guideFile, ...(work.style.conceptArt ? [work.style.conceptArt] : [])] };
        const [result] = await ai.run({ kind: "image.edit", model: PAINT_MODEL, todos: [todo], tags: ["camp", pieceName(work.piece)], key: jobKey({ input, conceptArt: work.style.conceptArt }) }, folder, say);
        if (!result || "failed" in result) throw new Error(`The painting failed: ${result && "failed" in result ? result.failed : "no result"}`);
        const [painted] = result.files;
        if (!painted) throw new Error("The painting made no picture");
        return { ...work, picture: await files.read(painted) };
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  };
}
