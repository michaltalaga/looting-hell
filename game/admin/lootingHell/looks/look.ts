import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot, Field, GroupField } from "../../editor/schema.ts";
import type { Attachment, Figure, FigureMove, Xyz } from "../../stage/figure.ts";
import { libraryMoves } from "../wardrobe/handling.ts";

/** The layers of clothing a body's model holds, each a mesh of it that a look shows or hides. */
const CLOTHES = [
  { id: "shirt", label: "Shirt" },
  { id: "trousers", label: "Trousers" },
  { id: "skirt", label: "Skirt" },
  { id: "breastplate", label: "Breastplate" },
  { id: "boots", label: "Boots" },
] as const;

/** A head part's place in a look for a fighter with no head at all. */
export const NO_HEAD = "headless";

/** The slots of a look that hold a part, the kind of part each takes, the bone it hangs at, and whether it is worn on the head. */
const SLOTS = [
  { key: "hat", label: "Hat", place: "hat", bone: "socket_head", none: "No hat", onHead: true },
  { key: "rightHand", label: "Right hand", place: "hand", bone: "socket_hand_r", none: "Empty", onHead: false },
  { key: "leftHand", label: "Left hand", place: "hand", bone: "socket_hand_l", none: "Empty", onHead: false },
  { key: "back", label: "Back", place: "back", bone: "socket_back", none: "Nothing", onHead: false },
] as const;

/** How a fighter type looks: its body, skin, head, clothes and the parts it holds, wears and carries. */
export const LOOK: GroupField = {
  kind: "group",
  key: "look",
  label: "Look",
  fields: [
    { kind: "ref", key: "body", label: "Body", collection: "bodies" },
    { kind: "color", key: "skin", label: "Skin" },
    { kind: "ref", key: "head", label: "Head", collection: "parts", where: { key: "place", value: "head" }, none: "Own head", extra: [{ id: NO_HEAD, label: "No head" }] },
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

/** Where a made model can be read, or null when it hasn't been made. */
export type ModelUrl = (collection: "bodies" | "parts" | "props", id: string) => string | null;

/** How a part sits at its socket, by the part's id: its fit, as the parts give it now. */
export type PartFit = (partId: string) => { readonly turn: Xyz; readonly offset: Xyz } | null;

/** The fit of each part in the content, read from its record. */
export function partFits(content: ContentSnapshot): PartFit {
  return (partId) => {
    const fit = content.get("parts")?.find((record) => record["id"] === partId)?.["fit"];
    if (!isJsonObject(fit)) return null;
    const xyz = (value: Json | undefined): Xyz => {
      const axes = isJsonObject(value) ? value : {};
      return [Number(axes["x"] ?? 0) || 0, Number(axes["y"] ?? 0) || 0, Number(axes["z"] ?? 0) || 0];
    };
    return { turn: xyz(fit["turn"]), offset: xyz(fit["offset"]) };
  };
}

/** A look as the stage shows it, its parts as they fit, or why it can't be shown yet. */
export function lookFigure(look: Json | undefined, label: string, modelUrl: ModelUrl, fitOf: PartFit = () => null): Figure | { readonly missing: string } {
  if (!isJsonObject(look) || !textOf(look["body"])) return { missing: `${label}: choose a body` };
  const body = textOf(look["body"]);
  const model = modelUrl("bodies", body);
  if (!model) return { missing: `${label}: the body "${body}" has no model yet` };
  const skin = textOf(look["skin"]);
  const clothes = isJsonObject(look["clothes"]) ? look["clothes"] : {};
  const worn = CLOTHES.filter((layer) => typeof clothes[layer.id] === "string");
  // The skin a layer covers is a mesh of its own, shown only where that layer isn't worn.
  const bareSkin = CLOTHES.filter((layer) => !worn.includes(layer)).map((layer) => `body-under-${layer.id}`);
  const head = look["head"];
  const ownHead = head === null || head === undefined;
  const tints: Record<string, string> = Object.fromEntries([...(skin ? ["body", "head", "stump", ...bareSkin].map((mesh) => [mesh, skin]) : []), ...worn.map((layer) => [layer.id, textOf(clothes[layer.id])])]);
  return { model, show: ["body", ...bareSkin, ...worn.map((layer) => layer.id), ...(ownHead ? ["head", "eyes"] : ["stump"])], tints, attached: attachmentsOf(look, modelUrl, fitOf), label, moves: movesOf(look) };
}

/**
 * A fighter made whole from a look (its body, head, clothes, hair and headwear in one model, as a grid makes it),
 * holding and carrying the look's parts at its sockets. What the look wears on the head is never hung on it: the
 * made model has its own, and a part shaped for another body's head would sit over its face.
 */
export function madeFigure(look: Json | undefined, model: string, label: string | undefined, modelUrl: ModelUrl, fitOf: PartFit = () => null): Figure {
  return { model, attached: isJsonObject(look) ? attachmentsOf(look, modelUrl, fitOf, false) : [], moves: movesOf(look), ...(label === undefined ? {} : { label }) };
}

function movesOf(look: Json | undefined): readonly FigureMove[] {
  return libraryMoves(isJsonObject(look) && textOf(look["rightHand"]) !== "");
}

/** The look's parts that have a model, each at its slot's socket as it fits there; those worn on the head only when asked. */
function attachmentsOf(look: JsonObject, modelUrl: ModelUrl, fitOf: PartFit, onHead = true): Attachment[] {
  const attached: Attachment[] = [];
  const attach = (partId: Json | undefined, bone: string) => {
    const part = typeof partId === "string" && partId !== NO_HEAD ? modelUrl("parts", partId) : null;
    if (part && typeof partId === "string") attached.push({ model: part, bone, ...fitOf(partId) });
  };
  if (onHead) attach(look["head"], "socket_head");
  for (const slot of SLOTS.filter((candidate) => onHead || !candidate.onHead)) attach(look[slot.key], slot.bone);
  return attached;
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
    if (typeof partId !== "string" || (slot.key === "head" && partId === NO_HEAD)) continue;
    const part = parts.find((record) => record["id"] === partId);
    if (!part) problems.push(`${owner}'s ${slot.label.toLowerCase()} "${partId}" doesn't exist`);
    else if (part["place"] !== slot.place) problems.push(`${owner}'s ${slot.label.toLowerCase()} "${partId}" doesn't go there`);
  }
  return problems;
}
