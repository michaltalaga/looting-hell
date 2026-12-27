import type { Axes, FighterLook, PartFit } from "../../../src/domain/model/look.ts";
import { HEADLESS, figureOf, heldParts } from "../../../src/presentation/battle/fighterFigure.ts";
import type { ModelUrl } from "../../../src/presentation/battle/modelCatalogue.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import { idOf, isJsonObject, objectAt, textOf } from "../../editor/json.ts";
import type { ContentSnapshot, Field, GroupField } from "../../editor/schema.ts";
import type { Figure, FigureMove } from "../../stage/figure.ts";
import { onStage, placedBy } from "../gameFigures.ts";
import { libraryMoves } from "../wardrobe/handling.ts";

/** The layers of clothing a body's model holds, each a mesh of it that a look shows or hides. */
const CLOTHES = [
  { id: "shirt", label: "Shirt" },
  { id: "trousers", label: "Trousers" },
  { id: "skirt", label: "Skirt" },
  { id: "breastplate", label: "Breastplate" },
  { id: "boots", label: "Boots" },
] as const;

/** The slots of a look that hold a part, and the kind of part each takes. */
const SLOTS = [
  { key: "hat", label: "Hat", place: "hat", none: "No hat" },
  { key: "rightHand", label: "Right hand", place: "hand", none: "Empty" },
  { key: "leftHand", label: "Left hand", place: "hand", none: "Empty" },
  { key: "back", label: "Back", place: "back", none: "Nothing" },
] as const;

/** How a fighter type looks: its body, skin, head, clothes and the parts it holds, wears and carries. */
export const LOOK: GroupField = {
  kind: "group",
  key: "look",
  label: "Look",
  fields: [
    { kind: "ref", key: "body", label: "Body", collection: "bodies" },
    { kind: "color", key: "skin", label: "Skin" },
    { kind: "ref", key: "head", label: "Head", collection: "parts", where: { key: "place", value: "head" }, none: "Own head", extra: [{ id: HEADLESS, label: "No head" }] },
    ...SLOTS.map((slot): Field => ({ kind: "ref", key: slot.key, label: slot.label, collection: "parts", where: { key: "place", value: slot.place }, none: slot.none })),
    { kind: "ref", key: "garment", label: "Garment", collection: "garments", none: "None" },
    { kind: "group", key: "clothes", label: "Clothes", fields: CLOTHES.map((layer): Field => ({ kind: "color", key: layer.id, label: layer.label, optional: true })) },
  ],
};

/** A new fighter type's look: a man in plain clothes, since the editor no longer asks for one. */
export const BLANK_LOOK: JsonObject = {
  body: "man",
  skin: "#c89070",
  head: null,
  hat: null,
  rightHand: null,
  leftHand: null,
  back: null,
  garment: null,
  clothes: { shirt: "#d8cdb4", trousers: "#5a4a3a", skirt: null, breastplate: null, boots: "#3a2a1e" },
};

/** How a part sits at its socket, by the part's id: its fit, as the parts give it now. */
export type FitOf = (partId: string) => PartFit | null;

/** The fit of each part in the content, read from its record. */
export function partFits(content: ContentSnapshot): FitOf {
  return (partId) => {
    const fit = content.get("parts")?.find((record) => idOf(record) === partId)?.["fit"];
    return isJsonObject(fit) ? { turn: axesIn(fit, "turn"), offset: axesIn(fit, "offset") } : null;
  };
}

function axesIn(fit: JsonObject, key: keyof PartFit): Axes {
  const axes = objectAt(fit, key);
  const along = (axis: keyof Axes) => Number(axes[axis] ?? 0) || 0;
  return { x: along("x"), y: along("y"), z: along("z") };
}

/** A look as the stage shows it, put together by the game's own code, its parts as they fit, or why it can't be shown yet. */
export function lookFigure(look: Json | undefined, label: string, modelUrl: ModelUrl, fitOf: FitOf = () => null): Figure | { readonly missing: string } {
  const chosen = lookIn(look);
  if (!chosen.body) return { missing: `${label}: choose a body` };
  const figure = figureOf(chosen, modelUrl, fitOf);
  return figure ? { ...onStage(figure), label, moves: movesOf(chosen) } : { missing: `${label}: the body "${chosen.body}" has no model yet` };
}

/**
 * A fighter made whole from a look (its body, head, clothes, hair and headwear in one model, as a grid makes it),
 * holding and carrying the look's parts at its sockets. What the look wears on the head is never hung on it: the
 * made model has its own, and a part shaped for another body's head would sit over its face.
 */
export function madeFigure(look: Json | undefined, model: string, label: string | undefined, modelUrl: ModelUrl, fitOf: FitOf = () => null): Figure {
  const chosen = lookIn(look);
  const held = heldParts({ ...chosen, head: null, hat: null }, modelUrl, fitOf);
  return { model, attached: held.map(({ model: part, bone, fit }) => ({ model: part, bone, ...placedBy(fit) })), moves: movesOf(chosen), ...(label === undefined ? {} : { label }) };
}

const movesOf = ({ rightHand }: FighterLook): readonly FigureMove[] => libraryMoves(rightHand !== null);

/** A look as the game takes it: whatever isn't chosen isn't worn or held. */
function lookIn(look: Json | undefined): FighterLook {
  const chosen = isJsonObject(look) ? look : {};
  const clothes = objectAt(chosen, "clothes");
  const partAt = (key: string) => textOf(chosen[key]) || null;
  return {
    body: textOf(chosen["body"]),
    skin: textOf(chosen["skin"], textOf(BLANK_LOOK["skin"])),
    head: partAt("head"),
    hat: partAt("hat"),
    rightHand: partAt("rightHand"),
    leftHand: partAt("leftHand"),
    back: partAt("back"),
    clothes: Object.fromEntries(CLOTHES.map(({ id }) => [id, textOf(clothes[id]) || null])),
  };
}

/** What is wrong with a fighter type's look: parts that aren't there, or that go elsewhere on a fighter. */
export function lookProblems(look: Json | undefined, owner: string, content: ContentSnapshot): string[] {
  if (!isJsonObject(look)) return [`${owner} has no look`];
  const problems: string[] = [];
  const body = textOf(look["body"]);
  if (body && !(content.get("bodies") ?? []).some((record) => record["id"] === body)) problems.push(`${owner}'s body "${body}" doesn't exist`);
  const garment = look["garment"];
  if (typeof garment === "string" && !(content.get("garments") ?? []).some((record) => record["id"] === garment)) problems.push(`${owner}'s garment "${garment}" doesn't exist`);
  const parts = content.get("parts") ?? [];
  const slots = [{ key: "head", label: "Head", place: "head" }, ...SLOTS];
  for (const slot of slots) {
    const partId = look[slot.key];
    if (typeof partId !== "string" || (slot.key === "head" && partId === HEADLESS)) continue;
    const part = parts.find((record) => record["id"] === partId);
    if (!part) problems.push(`${owner}'s ${slot.label.toLowerCase()} "${partId}" doesn't exist`);
    else if (part["place"] !== slot.place) problems.push(`${owner}'s ${slot.label.toLowerCase()} "${partId}" doesn't go there`);
  }
  return problems;
}
