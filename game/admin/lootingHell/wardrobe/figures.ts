import { uniqueId } from "../../editor/ids.ts";
import { idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Collection, ContentCheck, ContentSnapshot, Field } from "../../editor/schema.ts";
import { offeredBy } from "../../editor/schema.ts";
import { BODY_FIELDS, slotField, slotFields } from "./fields.ts";
import { HANDS } from "./figure.ts";
import { HANDLINGS, partHandlings } from "./handling.ts";
import { BUILDS, CLOTHES_SLOTS, HEAD_SLOTS } from "./slots.ts";
import type { Slot } from "./slots.ts";

const SKIN = "#d9b9a0";
const BONE = "#d6c69e";
/** The body of a new figure. */
const NEW_BODY = { build: "woman", skin: SKIN, bone: BONE, stoutness: 0 };

const HAND_FIELDS = HANDS.map(({ key, label }): Field => ({ kind: "ref", key, label, collection: "parts", where: { key: "place", value: "hand" }, none: "Empty", buttons: true }));

/** What each slot of a part offers a new figure first, and its colour. */
function blankSlots(slots: readonly Slot[]): JsonObject {
  const place = { holder: {}, fields: slots.map(slotField), record: { body: NEW_BODY } };
  return Object.fromEntries(slots.flatMap((slot): [string, Json][] => [[slot.key, offeredBy(slotField(slot), place)[0]?.id ?? ""], ...(slot.dye ? [[slot.dye.key, slot.dye.blank] satisfies [string, Json]] : [])]));
}

/**
 * Figures dressed from the wardrobe: a woman, a man or a skeleton, and everything on them chosen by a click, from
 * their head to what they hold. The pieces are models the pipeline sculpts (`pipeline/wardrobe/`), each
 * cut to each body; a figure only names them, so a swap needs no new model.
 */
export const FIGURES: Collection = {
  id: "figures",
  label: "Figures",
  itemLabel: "figure",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "name", label: "Name" },
      {
        kind: "group",
        key: "body",
        label: "Body",
        fields: BODY_FIELDS,
      },
      { kind: "group", key: "head", label: "Head", fields: HEAD_SLOTS.flatMap(slotFields) },
      { kind: "group", key: "clothes", label: "Clothes", fields: CLOTHES_SLOTS.flatMap(slotFields) },
      { kind: "group", key: "hands", label: "Hands", fields: HAND_FIELDS },
      { kind: "text", key: "id", label: "Id", hidden: true },
    ],
    blank: (existing, name) => ({
      id: uniqueId(name, existing.map(idOf)),
      name,
      body: NEW_BODY,
      head: blankSlots(HEAD_SLOTS),
      clothes: blankSlots(CLOTHES_SLOTS),
      hands: { right: null, left: null },
    }),
  },
};

/** Every figure's choices checked against what the wardrobe and the parts offer, and that it can be shown using what it holds. */
export const FIGURES_CHECK: ContentCheck = {
  problems: (content) => [...(content.get("parts") ?? []).flatMap(handlingProblems), ...(content.get("figures") ?? []).flatMap((figure) => figureProblems(figure, content))],
};

function handlingProblems(part: JsonObject): string[] {
  if (part["place"] !== "hand" || HANDLINGS.some((handling) => handling.id === part["handling"])) return [];
  return [`${textOf(part["name"], idOf(part))}: say how it's used`];
}

function figureProblems(figure: JsonObject, content: ContentSnapshot): string[] {
  const name = textOf(figure["name"], idOf(figure));
  const at = (part: string, key: string) => {
    const holder = figure[part];
    return textOf(isJsonObject(holder) ? holder[key] : undefined);
  };
  const choices = [{ part: "body", key: "build", label: "Build", offered: BUILDS }, ...slotsOf("head", HEAD_SLOTS), ...slotsOf("clothes", CLOTHES_SLOTS)];
  const unknown = choices.filter(({ part, key, offered }) => !offered.some((option) => option.id === at(part, key))).map(({ part, key, label }) => `${name}: ${label.toLowerCase()} "${at(part, key)}" doesn't exist`);
  const parts = content.get("parts") ?? [];
  const hands = HANDS.filter(({ key }) => at("hands", key) !== "" && !parts.some((part) => idOf(part) === at("hands", key) && part["place"] === "hand")).map(({ key, label }) => `${name}: nothing called "${at("hands", key)}" can be held in the ${label.toLowerCase()}`);
  const bothHands = HANDS.map(({ key }) => at("hands", key)).filter((held) => partHandlings(content)(held)?.bothHands);
  const crowded = bothHands.length > 0 && (at("hands", "left") !== "" || at("hands", "right") === "");
  return [...unknown, ...hands, ...(crowded ? [`${name}: "${bothHands[0]}" takes both hands, so it goes in the right one, and the left stays empty`] : [])];
}

const slotsOf = (part: string, slots: readonly Slot[]) => slots.map((slot) => ({ part, key: slot.key, label: slot.label, offered: slot.choices }));
