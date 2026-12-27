import { asArray, isJsonObject, textOf } from "../../../editor/json.ts";
import type { Json, JsonObject } from "../../../editor/json.ts";
import { bodySpec } from "../../looks/bodies.ts";
import { garmentPattern } from "../../looks/garments.ts";
import { recordOf } from "../fighterDesign.ts";
import type { FighterDesign } from "../fighterDesign.ts";
import type { FighterOrder } from "../fighterStep.ts";
import { messageOf } from "../../../editor/messageOf.ts";

/** The version of sewing fighters' clothes: raise it when a step changes how they come out, so every fighter made before shows out of date. */
export const SEWN_RECIPE = "sewn/2";

/**
 * Fighters as an MPFB body in a garment sewn from its pattern and draped on it by cloth simulation, its
 * cloth drawn by AI in the warband's art style. Made from that art, the warband's words about itself, the
 * fighter type's name and look, its body and its garment.
 */
export const SEWN_FIGHTERS: FighterDesign = {
  recipe: SEWN_RECIPE,
  fighterFields: [],
  blank: {},
  fighterFrom({ warband, fighter, art }, content) {
    const look = isJsonObject(fighter["look"]) ? fighter["look"] : {};
    const body = recordOf(content, "bodies", textOf(look["body"]));
    if (!body) return { cannot: "Give the fighter type a body first" };
    const garment = recordOf(content, "garments", textOf(look["garment"]));
    if (!garment) return { cannot: "Give the fighter type a garment first: its clothes are sewn from it." };
    let pattern: JsonObject;
    try {
      pattern = garmentPattern(garment);
    } catch (error) {
      return { cannot: messageOf(error) };
    }
    return {
      from: {
        theme: { styleWords: art["styleWords"] ?? [], palette: art["palette"] ?? [], seed: art["seed"] ?? 0 },
        warband: { name: warband["name"] ?? null, tagline: warband["tagline"] ?? null },
        fighter: { name: fighter["name"] ?? null, look },
        body: { name: body["name"] ?? null, spec: bodySpec(body) },
        garment: { name: garment["name"] ?? null, pattern },
      },
    };
  },
};

/** What a sewn fighter is made from, read back from its order. */
export interface SewnOrder {
  readonly warbandId: string;
  readonly typeId: string;
  readonly theme: { readonly styleWords: readonly string[]; readonly palette: readonly string[]; readonly seed: number };
  readonly warband: { readonly name: string; readonly tagline: string };
  readonly fighter: { readonly name: string; readonly look: JsonObject };
  readonly body: { readonly name: string; readonly spec: Json };
  /** What the fighter wears: its sewing pattern's numbers. */
  readonly garment: { readonly name: string; readonly pattern: Json };
}

export function sewnOrder(order: FighterOrder): SewnOrder {
  const part = (key: string): JsonObject => (isJsonObject(order.from[key]) ? order.from[key] : {});
  const theme = part("theme");
  const warband = part("warband");
  const fighter = part("fighter");
  const body = part("body");
  const garment = part("garment");
  return {
    warbandId: order.warbandId,
    typeId: order.typeId,
    theme: { styleWords: asArray(theme["styleWords"]).map((word) => textOf(word)).filter(Boolean), palette: asArray(theme["palette"]).map((colour) => textOf(colour)).filter(Boolean), seed: typeof theme["seed"] === "number" ? theme["seed"] : 0 },
    warband: { name: textOf(warband["name"]), tagline: textOf(warband["tagline"]) },
    fighter: { name: textOf(fighter["name"], order.typeId), look: isJsonObject(fighter["look"]) ? fighter["look"] : {} },
    body: { name: textOf(body["name"]), spec: body["spec"] ?? null },
    garment: { name: textOf(garment["name"]), pattern: garment["pattern"] ?? null },
  };
}
