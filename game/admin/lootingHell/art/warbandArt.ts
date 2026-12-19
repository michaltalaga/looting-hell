import { asArray, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { DraftsOf, Field } from "../../editor/schema.ts";
import { PICTURE_FILES } from "../sources/modelSource.ts";

/** The highest seed a picture model takes. */
const MAX_SEED = 2 ** 31 - 1;
/** How many colours a warband's palette takes from its concept art. */
const PALETTE_COLOURS = 8;
/** The key of a warband's concept art. */
export const CONCEPT_ART = "conceptArt";

/**
 * A warband's art: its concept art, big at the top of its page, the colours taken from it, and how it was
 * drawn (its prompt and seed) with words for its style (materials, motifs, shapes). Everything made for
 * the warband in bulk, its fighters and its UI kit, is made from it. How it was drawn is looked after by
 * tools or an LLM, so it is folded under Advanced, as the colours are, which follow each new picture.
 */
export const ART_FIELDS: readonly Field[] = [
  { kind: "file", key: CONCEPT_ART, label: "Concept art", accept: PICTURE_FILES, picture: true, cover: true },
  { kind: "colors", key: "palette", label: "Colours", advanced: true, fromPicture: { key: CONCEPT_ART, count: PALETTE_COLOURS }, hint: "Taken from the concept art each time another is put there." },
  { kind: "text", key: "prompt", label: "Prompt", long: true, advanced: true },
  { kind: "number", key: "seed", label: "Seed", min: 0, max: MAX_SEED, advanced: true },
  { kind: "texts", key: "styleWords", label: "Style words", advanced: true },
];

/** A new warband's art: none yet. */
export const BLANK_ART: JsonObject = { conceptArt: null, palette: [], prompt: "", seed: 0, styleWords: [] };

/** A warband's concept art drawn from its prompt, several pictures at once, to pick one from. */
export const CONCEPT_ART_DRAFTS: DraftsOf = {
  label: "concept art",
  field: CONCEPT_ART,
  draftFrom(warband) {
    const prompt = textOf(warband["prompt"]).trim();
    return prompt ? { from: { prompt } } : { cannot: "Write what to draw in its prompt, under Advanced, first." };
  },
};

/** What a warband's fighters and UI kit are drawn from: its concept art, palette, style words and seed. */
export function artOf(warband: JsonObject): JsonObject {
  return {
    conceptArt: warband[CONCEPT_ART] ?? null,
    styleWords: asArray(warband["styleWords"]),
    palette: asArray(warband["palette"]),
    seed: typeof warband["seed"] === "number" ? warband["seed"] : 0,
  };
}
