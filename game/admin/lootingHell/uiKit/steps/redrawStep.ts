import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep, PieceWork } from "../kitStep.ts";
import type { PictureFiles } from "../pictureFiles.ts";
import type { Scaling } from "../uiComponents.ts";

/** The model that redraws a guide: it edits pictures, and its pictures may be used commercially (FLUX Kommunity licence). */
export const REDRAW_MODEL = "flux-3-image-klein";

/** What every redraw is told about the layout, by how the piece fits any size. */
const LAYOUT: Readonly<Record<Scaling, string>> = {
  "nine-slice": "The first picture is a line sketch of its layout: the outer line is the piece's outline and the inner line is the edge of its plain middle. Fill the sketch exactly: between the two lines, the border, fully drawn and coloured in the style, with its material, grain and ornaments; inside the inner line, one plain flat light colour with no pattern, picture or text, so writing can go on it.",
  whole: "The first picture is a line sketch of its layout: the outer line is the piece's outline and the inner line the edge of its face. Fill the sketch exactly: its rim between the lines, fully drawn and coloured in the style; its face plain, with no picture or text.",
  fixed: "The first picture is a line sketch of its layout: the outer line is the piece's outline. Fill it exactly, fully drawn and coloured in the style.",
};
const STYLE_FROM_REFERENCE = "Take the style, materials, line and colours from the second picture, but none of its people, places or things.";
const ALWAYS = "Seen straight from the front, flat, with no perspective and no shadow around it, on the same plain white ground. No text, letters or numbers.";
const NEGATIVE = "empty sketch, bare outlines, text, letters, numbers, watermark, people, faces, perspective, tilted, cropped, busy background, drop shadow";

/** Steps between the seeds of one piece's tries, so each try draws anew. */
const SEED_PER_VARIATION = 7919;
const SEED_RANGE = 2147483647;

/** What AI is told to draw: the piece, in the theme's style words and with the note on what to change, over its guide's layout. */
export function redrawPrompt(work: PieceWork): string {
  const { component, style, steer } = work;
  const styleWords = style.styleWords.length > 0 ? ` In this style: ${style.styleWords.join(", ")}.` : "";
  const note = steer.note.trim() ? ` Above all: ${steer.note.trim().replace(/[.\s]+$/, "")}.` : "";
  const reference = style.conceptArt ? ` ${STYLE_FROM_REFERENCE}` : "";
  return `Draw ${component.description.replace(/[.\s]+$/, "")} for a video game's interface.${styleWords}${note}${reference} ${LAYOUT[component.scaling]} ${ALWAYS}`;
}

/** A seed of the theme's own for each piece and try: the same theme, piece and try draw the same picture again. */
export function redrawSeed(work: PieceWork): number {
  let seed = (work.style.seed + work.steer.variation * SEED_PER_VARIATION) % SEED_RANGE;
  for (const letter of work.component.id) seed = (seed * 31 + letter.charCodeAt(0)) % SEED_RANGE;
  return seed;
}

/**
 * Has AI redraw the guide as the piece, in the warband's art style: the guide sets the layout, the
 * concept art (when there is one) the style. Uses the AI jobs given (tAIverns, or the tests' stand-in).
 */
export function redrawStep(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): PieceStep {
  return {
    id: "redraw",
    async run(work, say) {
      const guide = normalOf(work);
      const folder = await mkdtemp(join(tmpdir(), "looting-hell-ui-"));
      try {
        const guideFile = join(folder, "guide.png");
        await files.write(guideFile, guide);
        const input = { prompt: redrawPrompt(work), negativePrompt: NEGATIVE, width: guide.width, height: guide.height, seed: redrawSeed(work) };
        const todo = { input, files: [guideFile, ...(work.style.conceptArt ? [work.style.conceptArt] : [])] };
        const [result] = await ai.run({ kind: "image.edit", model: REDRAW_MODEL, todos: [todo], tags: ["ui", work.component.id], key: jobKey({ input, conceptArt: work.style.conceptArt }) }, folder, say);
        if (!result || "failed" in result) throw new Error(`The redraw failed: ${result && "failed" in result ? result.failed : "no result"}`);
        const [drawnFile] = result.files;
        if (!drawnFile) throw new Error("The redraw made no picture");
        return withNormal(work, await files.read(drawnFile));
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  };
}
