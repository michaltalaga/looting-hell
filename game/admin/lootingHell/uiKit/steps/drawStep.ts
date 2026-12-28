import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import { groundOf, standsOut } from "../ground.ts";
import { withNormal } from "../kitStep.ts";
import type { PieceStep, PieceWork } from "../kitStep.ts";
import type { Box, Picture } from "../picture.ts";
import type { PictureFiles } from "../pictureFiles.ts";
import { isLaidRound } from "../uiComponents.ts";
import type { UiComponent } from "../uiComponents.ts";

/** The model that draws the pieces: it draws a thing alone on a plain ground as asked, and its pictures may be used commercially (MIT). */
export const DRAW_MODEL = "ming-image-0.2-design";
/** The grounds a piece is drawn on, the next one where it can't be told from the one before: a pale piece is cut out cleanest from black, a dark one from white. */
const GROUNDS = ["black", "white"] as const;
type GroundColour = (typeof GROUNDS)[number];
/** A piece whose middle stands out less than this from its ground, of 255, is drawn again on the next. */
const TELLS_APART = 40;
/** The part of the picture that surely is the piece: this share of each side, round its middle. */
const SURE_SHARE = 0.25;
/** What is laid round things is looked for on the way from the picture's side to its empty middle, in strips this wide, as a share of the picture. */
const STRIP_SHARE = 1 / 32;

/** The picture AI draws holds about this many pixels, its longer side at most `LONGEST`, each side a multiple of `SIDE_STEP`. */
const PIXELS = 1_000_000;
const LONGEST = 1536;
const SIDE_STEP = 64;
/** The ground left round the piece, as a share of its longer side: enough that AI cuts nothing off. */
const MARGIN_SHARE = 0.3;

const NEVER = ["writing", "letters", "numbers", "text", "handwriting", "signature", "watermark", "hands", "people", "perspective", "tilted", "cropped", "table", "wall", "shadow"];

/** Steps between the seeds of one piece's tries, so each try draws anew. */
const SEED_PER_VARIATION = 7919;
const SEED_RANGE = 2147483647;

/** What AI is told to draw: the piece in the warband's words and with the note on what to change, alone on the ground so that it can be cut out, and empty where it is to be written on. */
export function drawPrompt(work: PieceWork, ground: GroundColour): string {
  const { component, style, steer } = work;
  const isWrittenOn = component.madeOf !== "pointer";
  return [
    sentence(style.material),
    ...(isWrittenOn ? ["Its middle is completely clean, with no stains and no spots."] : []),
    ...(steer.note.trim() ? [`Above all: ${sentence(steer.note)}`] : []),
    `Seen perfectly flat and straight from the front, ${component.description.replace(/[.\s]+$/, "")}, lying alone on a plain flat pure ${ground} background with wide ${ground} margins on every side, no shadow around it.`,
    `${isWrittenOn ? "It is empty and left free to write on: no" : "No"} writing, no letters, no symbols, no picture anywhere.`,
    ...(style.mood ? [sentence(style.mood)] : []),
  ].join(" ");
}

function sentence(words: string): string {
  return `${words.trim().replace(/[.\s]+$/, "")}.`;
}

/** What AI is told to leave out: hands too, but where the piece is one. */
const negativePrompt = ({ shape }: UiComponent): string => NEVER.filter((thing) => thing !== "hands" || shape !== "hand").join(", ");

/** What a piece is drawn as: those told apart by their dye alone are one drawing, dyed afterwards; what points at things is told apart by its shape. */
const drawnAs = ({ id, madeOf, dye }: UiComponent): string => (dye === null || madeOf === "pointer" ? id : madeOf);

/** A seed of the warband's own for each piece and try: the same words, piece and try draw the same picture again. */
export function drawSeed(work: PieceWork): number {
  let seed = (work.style.seed + work.steer.variation * SEED_PER_VARIATION) % SEED_RANGE;
  for (const letter of drawnAs(work.component)) seed = (seed * 31 + letter.charCodeAt(0)) % SEED_RANGE;
  return seed;
}

/** The size AI draws a piece at: the piece's own shape with the ground round it. */
export function drawnSize(component: Pick<UiComponent, "width" | "height">): { readonly width: number; readonly height: number } {
  const margin = Math.max(component.width, component.height) * MARGIN_SHARE;
  const [width, height] = [component.width + margin, component.height + margin];
  const scale = Math.min(Math.sqrt(PIXELS / (width * height)), LONGEST / Math.max(width, height));
  const side = (pixels: number) => Math.max(1, Math.round((pixels * scale) / SIDE_STEP)) * SIDE_STEP;
  return { width: side(width), height: side(height) };
}

/** Has AI draw the piece alone on a plain ground, from words alone. Uses the AI jobs given (tAIverns, or the tests' stand-in). */
export function drawStep(ai: AiJobs, files: PictureFiles, jobKey: (input: unknown) => string): PieceStep {
  return {
    id: "draw",
    async run(work, say) {
      const folder = await mkdtemp(join(tmpdir(), "looting-hell-ui-"));
      try {
        let best: { readonly picture: Picture; readonly apart: number } | null = null;
        for (const ground of GROUNDS) {
          const picture = await drawnOn(ground, work, folder, say);
          const apart = standingOut(picture, work.component);
          if (!best || apart > best.apart) best = { picture, apart };
          if (apart >= TELLS_APART) break;
          say(`The piece can hardly be told from the ${ground} ground.`);
        }
        return best ? withNormal(work, best.picture) : work;
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  };

  async function drawnOn(ground: GroundColour, work: PieceWork, folder: string, say: (line: string) => void): Promise<Picture> {
    const input = { prompt: drawPrompt(work, ground), negativePrompt: negativePrompt(work.component), ...drawnSize(work.component), seed: drawSeed(work) };
    const [result] = await ai.run({ kind: "image.generate", model: DRAW_MODEL, todos: [{ input }], tags: ["ui", drawnAs(work.component)], key: jobKey({ model: DRAW_MODEL, input }) }, folder, say);
    if (!result || "failed" in result) throw new Error(`The drawing failed: ${result && "failed" in result ? result.failed : "no result"}`);
    const [file] = result.files;
    if (!file) throw new Error("AI drew no picture");
    return files.read(file);
  }
}

/** How far the piece stands out from its ground, where it surely is. */
function standingOut(picture: Picture, component: UiComponent): number {
  const { colour } = groundOf(picture);
  const middle = middleOf(picture);
  if (!isLaidRound(component)) return standsOut(picture, colour, middle);
  const width = Math.max(1, Math.round(picture.width * STRIP_SHARE));
  const strips = Array.from({ length: Math.floor(picture.width / 2 / width) }, (_, index) => ({ ...middle, x: index * width, width }));
  return Math.max(...strips.map((strip) => standsOut(picture, colour, strip)));
}

function middleOf({ width, height }: Picture): Box {
  const [across, down] = [Math.max(1, Math.round(width * SURE_SHARE)), Math.max(1, Math.round(height * SURE_SHARE))];
  return { x: Math.floor((width - across) / 2), y: Math.floor((height - down) / 2), width: across, height: down };
}
