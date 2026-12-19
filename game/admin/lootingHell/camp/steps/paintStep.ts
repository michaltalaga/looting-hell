import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import type { PictureFiles } from "../../uiKit/pictureFiles.ts";
import { pictureOf, pieceSeed } from "../campStep.ts";
import type { CampStep, CampWork } from "../campStep.ts";

/** The model that paints over a guide: it edits pictures, and its pictures may be used commercially (FLUX Kommunity licence). */
export const PAINT_MODEL = "flux-3-image-klein";
/** How closely it follows the prompt: above its default, with a negative prompt of dull colours, which keeps its colours lively (`docs/memory.md`). */
const PAINT_CFG = 2.5;
const STYLE_FROM_REFERENCE = "Take the style, line and colours from the second picture, but none of its people, places or things.";
const NEGATIVE = "text, letters, numbers, signs, signboards, lettering, watermark, signature, people, faces, figures, dull colours, washed out, grey, muddy colours, frame, border";
/**
 * A building is painted with no ground of its own, so it stands on any camp's ground (the game draws its shadow there):
 * left to itself, FLUX stands it on a patch of grass or earth.
 */
const BUILDING_NEGATIVE = `${NEGATIVE}, ground, earth, soil, grass, lawn, base, platform, plinth, patch of ground, island, shadow`;

/** What AI is told to paint: the ground over the camp's plan, or one building on its plot, in the warband's style and with the note on what to change. */
export function paintPrompt(work: CampWork): string {
  const { piece, owner, style, steer } = work;
  const styleWords = style.styleWords.length > 0 ? ` In this style: ${style.styleWords.join(", ")}.` : "";
  const note = steer.note.trim() ? ` Above all: ${trimmed(steer.note)}.` : "";
  const reference = style.conceptArt ? ` ${STYLE_FROM_REFERENCE}` : "";
  const camp = `the camp of ${owner.name}${owner.tagline ? ` (${trimmed(owner.tagline)})` : ""}${owner.look ? `: ${trimmed(owner.look)}` : ""}`;
  if (piece.kind === "ground") {
    return `Paint the ground of a camp for a video game's camp screen, filling the line sketch exactly: ${camp}, on a scorched plain at the edge of Hell. Seen from above at a slant, like a map in a board game. The line across the top is the horizon: above it the burning sky of Hell, and the far-off Hellmouth. Each oval is a bare, flat, empty plot of trodden earth where a building will stand later: keep every oval empty, with nothing on it. The small ring in the middle is a ring of stones round a campfire. Between and around them, the camp's ground and clutter, nothing taller than a cart.${styleWords}${note}${reference} No people, no buildings, no tents, no text.`;
  }
  return `Draw one building for a video game's camp screen: ${piece.name}, a ${piece.kindName.toLowerCase()}, in ${camp}. Seen from the front and a little above, the whole building with no ground at all: no patch of earth or grass, no base and no shadow under it; its walls and the things beside them end where they meet the ground. Alone in the middle on a plain white background with nothing else around it, and no frame round the picture.${styleWords}${note}${reference} No people, no signs, no text.`;
}

/** What AI is told to leave out of the piece. */
export function negativeFor(work: CampWork): string {
  return work.piece.kind === "ground" ? NEGATIVE : BUILDING_NEGATIVE;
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
        const tag = work.piece.kind === "ground" ? "ground" : work.piece.id;
        const [result] = await ai.run({ kind: "image.edit", model: PAINT_MODEL, todos: [todo], tags: ["camp", tag], key: jobKey({ input, conceptArt: work.style.conceptArt }) }, folder, say);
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
