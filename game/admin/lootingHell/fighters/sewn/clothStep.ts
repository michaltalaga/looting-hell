import type { AiJobs } from "../../../ai/aiJobs.ts";
import { sourceFile } from "../../../editor/server/sourcesApi.ts";
import { colourWords, nearest, rgbOf, seedFor } from "../colours.ts";
import type { Rgb } from "../colours.ts";
import { withFile } from "../fighterStep.ts";
import type { FighterStep } from "../fighterStep.ts";
import { sewnOrder } from "./sewnDesign.ts";
import type { SewnOrder } from "./sewnDesign.ts";
import { fighterSources, keptPicture } from "../keptPicture.ts";
import { isJsonObject, textOf } from "../../../editor/json.ts";

const CLOTH_PIXELS = 1024;
/** The look's colour the garment's cloth takes, nearest of the theme's palette: its shirt's, where a dress is seen most (bodice and sleeves), else its skirt's. */
const CLOTH_COLOURS = ["shirt", "skirt"] as const;
const PLAIN_RED: Rgb = [0.6, 0.1, 0.08];
/** Lines drawn across cloth crack it like dry mud (tried 2026-12-17): the cloth is one even colour with its weave. */
const CLOTH_FRAME = "seen flat from straight above, filling the whole picture edge to edge, evenly lit, one even colour with only a faint weave, no folds, no seams, no lines, no outlines, no shadows, no text";
const CLOTH_NEGATIVE = "folds, seams, outlines, black lines, cracks, objects, people, text, watermark, border, frame";

/** The colour the fighter's garment is dyed: the theme's colour nearest the look's own. */
export function clothColour(order: SewnOrder): Rgb {
  const clothes = isJsonObject(order.fighter.look["clothes"]) ? order.fighter.look["clothes"] : {};
  const own = CLOTH_COLOURS.map((key) => rgbOf(textOf(clothes[key]))).find((colour) => colour !== null) ?? PLAIN_RED;
  return nearest(order.theme.palette.map(rgbOf).filter((colour): colour is Rgb => colour !== null), own);
}

/** What the cloth is drawn from: wool in the garment's colour, in the theme's style. */
export function clothPrompt(order: SewnOrder): string {
  const style = order.theme.styleWords.length > 0 ? ` Painted in this style: ${order.theme.styleWords.join(", ")}.` : "";
  return `A seamless tileable texture of plain woven wool cloth dyed ${colourWords(clothColour(order))}, ${CLOTH_FRAME}.${style}`;
}

/** Has AI draw the garment's cloth in the theme's style and colours. */
export function clothStep(ai: AiJobs, sources: string): FighterStep {
  return {
    id: "cloth",
    async run(work, _places, say) {
      const order = sewnOrder(work.order);
      const input = { prompt: clothPrompt(order), negativePrompt: CLOTH_NEGATIVE, width: CLOTH_PIXELS, height: CLOTH_PIXELS, seed: seedFor(order.theme.seed, order.warbandId, order.typeId, "cloth") };
      const path = await keptPicture(ai, sources, fighterSources(order.warbandId, order.typeId), "cloth", input, say);
      const file = sourceFile(sources, path);
      if (!file) throw new Error(`The cloth can't be read at ${path}`);
      return { work: withFile(work, "cloth", file), picture: file };
    },
  };
}
