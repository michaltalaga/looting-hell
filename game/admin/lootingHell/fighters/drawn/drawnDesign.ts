import { asArray, idOf, isJsonObject, textOf } from "../../../editor/json.ts";
import type { JsonObject } from "../../../editor/json.ts";
import { seedFor } from "../colours.ts";
import { recordOf } from "../fighterDesign.ts";
import type { FighterDesign } from "../fighterDesign.ts";
import { FAMILIES, FAMILIES_COLLECTION, HUMAN_FAMILY, familyOf } from "./bodyFamilies.ts";
import type { BodyFamily } from "./bodyFamilies.ts";
import { drawnPrompts } from "./drawnPrompts.ts";
import type { DrawnPrompts } from "./drawnPrompts.ts";

/** The version of drawing fighters: raise it when the steps change how they come out, so every fighter made before shows out of date. */
const DRAWN_RECIPE_VERSION = 1;
/** The version of the clips each family's fighters share: raise it when they change, so they are made again into a file of a new name. */
const DRAWN_CLIPS_VERSION = 1;
export const DRAWN_RECIPE = `drawn/${DRAWN_RECIPE_VERSION}`;

/** A fighter type's fields this design reads: its body family and what it looks like. */
export const FAMILY = "family";
export const APPEARANCE = "appearance";

/** Where a body's model is: a model the editor made (`game/public/models`), or a file in the pipeline's sources. */
export type BodyRoot = "models" | "sources";

/** What a drawn fighter is made from, as its cell gives it to the steps. */
export interface DrawnOrder {
  readonly body: { readonly root: BodyRoot; readonly path: string };
  readonly looseCloth: boolean;
  /** The file of clips every fighter on its body shares, beside the fighters' warbands. */
  readonly clips: string;
  readonly prompts: DrawnPrompts;
  readonly seed: number;
}

/**
 * Fighters drawn by AI and made 3D from four views of them: a concept picture from the fighter type's
 * appearance in the warband's style, its four views painted over its family's body seen from four sides,
 * a 3D model from those, cleaned, repainted from its own clay views, and rigged on the family's body.
 */
export function drawnDesign(): FighterDesign {
  return {
    recipe: DRAWN_RECIPE,
    fighterFields: [
      { kind: "ref", key: FAMILY, label: "Body family", collection: FAMILIES },
      { kind: "text", key: APPEARANCE, label: "Appearance", long: true, hint: "What the fighter looks like, for drawing it: build, face, hair, clothes. Leave out what it holds: weapons are given to it apart." },
    ],
    blank: { [FAMILY]: HUMAN_FAMILY, [APPEARANCE]: "" },
    notes: true,
    collections: [FAMILIES_COLLECTION],
    fighterFrom({ warband, fighter, art }, content) {
      const record = recordOf(content, FAMILIES, textOf(fighter[FAMILY]));
      if (!record) return { cannot: "Choose its body family first." };
      const appearance = textOf(fighter[APPEARANCE]).trim();
      if (!appearance) return { cannot: "Write what it looks like in its Appearance first." };
      const family = familyOf(record);
      const body = bodyOf(family, fighter);
      if (!body) return { cannot: "Give the fighter type a body first, under Advanced in its look: it is drawn over it." };
      const styleWords = asArray(art["styleWords"]).map((word) => textOf(word)).filter((word) => word !== "");
      const artSeed = typeof art["seed"] === "number" ? art["seed"] : 0;
      const order: DrawnOrder = {
        body,
        looseCloth: family.looseCloth,
        clips: `drawn-${body.root === "models" ? stem(body.path) : family.id}-clips-${DRAWN_CLIPS_VERSION}.glb`,
        prompts: drawnPrompts(appearance, family.words, styleWords),
        seed: seedFor(artSeed, idOf(warband), idOf(fighter)),
      };
      return { from: { ...order, body: { ...order.body }, prompts: { ...order.prompts } } };
    },
  };
}

/** The body a fighter of this family is drawn over: the family's own, or the fighter type's (a human's). */
function bodyOf(family: BodyFamily, fighter: JsonObject): DrawnOrder["body"] | null {
  if (family.model) return { root: "sources", path: family.model };
  const look = isJsonObject(fighter["look"]) ? fighter["look"] : {};
  const body = textOf(look["body"]);
  return body ? { root: "models", path: `bodies/${body}.glb` } : null;
}

function stem(path: string): string {
  return (path.split("/").pop() ?? path).replace(/\.glb$/, "");
}

/** What a cell gives the steps, read back. */
export function drawnOrder(from: JsonObject): DrawnOrder {
  const body = isJsonObject(from["body"]) ? from["body"] : {};
  const prompts = isJsonObject(from["prompts"]) ? from["prompts"] : {};
  const text = (key: keyof DrawnPrompts) => textOf(prompts[key]);
  return {
    body: { root: textOf(body["root"]) === "sources" ? "sources" : "models", path: textOf(body["path"]) },
    looseCloth: from["looseCloth"] === true,
    clips: textOf(from["clips"]),
    prompts: { concept: text("concept"), conceptAvoid: text("conceptAvoid"), views: text("views"), viewsAvoid: text("viewsAvoid"), repaint: text("repaint"), repaintAvoid: text("repaintAvoid") },
    seed: typeof from["seed"] === "number" ? from["seed"] : 0,
  };
}
