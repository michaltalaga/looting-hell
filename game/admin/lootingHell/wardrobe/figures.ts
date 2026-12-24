import { uniqueId } from "../../editor/ids.ts";
import { idOf, objectAt, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Collection, ContentCheck, ContentSnapshot } from "../../editor/schema.ts";
import { offeredBy } from "../../editor/schema.ts";
import { BODIES, bodyOf } from "./bodies.ts";
import type { Body } from "./bodies.ts";
import { bodyFields, gripFields, slotField, wearFields } from "./fields.ts";
import { HANDLINGS, partHandlings } from "./handling.ts";
import type { Section } from "./slots.ts";

/** The body of a new figure. */
const newBody = ({ id, colour, stout }: Body): JsonObject => ({ build: id, [colour.key]: colour.blank, ...(stout ? { stoutness: 0 } : {}) });

/** What each slot of a section offers a new figure first, and its colour. */
function blankSlots({ slots }: Section, body: JsonObject): JsonObject {
  const place = { holder: {}, fields: slots.map(slotField), record: { body } };
  return Object.fromEntries(slots.flatMap((slot): [string, Json][] => [[slot.key, offeredBy(slotField(slot), place)[0]?.id ?? ""], ...(slot.dye ? [[slot.dye.key, slot.dye.blank] satisfies [string, Json]] : [])]));
}

/** A new figure on this body, in the first of everything it can wear. */
function blankFigure(body: Body): JsonObject {
  const own = newBody(body);
  return { body: own, ...Object.fromEntries(body.wears.map((section) => [section.key, blankSlots(section, own)])), hands: Object.fromEntries(body.grips.map(({ key }) => [key, null])) };
}

/**
 * Figures dressed from the wardrobe: one of its bodies, and everything on it chosen by a click, from the head
 * to what is held. The pieces are models the pipeline sculpts (`pipeline/wardrobe/`), each cut to each body
 * that can wear it; a figure only names them, so a swap needs no new model.
 */
export function figuresOn(bodies: readonly Body[]): Collection {
  return {
    id: "figures",
    label: "Figures",
    itemLabel: "figure",
    canAdd: true,
    schema: {
      titleKey: "name",
      fields: [
        { kind: "text", key: "name", label: "Name" },
        { kind: "group", key: "body", label: "Body", fields: bodyFields(bodies) },
        ...wearFields(bodies),
        gripFields(bodies),
        { kind: "text", key: "id", label: "Id", hidden: true },
      ],
      blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, ...blankFigure(bodyOf({}, bodies)) }),
    },
  };
}

/** Every figure's choices checked against what the wardrobe and the parts offer, and that it can be shown using what it holds. */
export function figuresCheckOn(bodies: readonly Body[]): ContentCheck {
  return { problems: (content) => [...(content.get("parts") ?? []).flatMap(handlingProblems), ...(content.get("figures") ?? []).flatMap((figure) => figureProblems(figure, content, bodies))] };
}

export const FIGURES: Collection = figuresOn(BODIES);
export const FIGURES_CHECK: ContentCheck = figuresCheckOn(BODIES);

function handlingProblems(part: JsonObject): string[] {
  if (part["place"] !== "hand" || HANDLINGS.some((handling) => handling.id === part["handling"])) return [];
  return [`${textOf(part["name"], idOf(part))}: say how it's used`];
}

/** What is wrong with a figure on the body it has: what it keeps for another body isn't looked at, nor what it says nothing of. */
function figureProblems(figure: JsonObject, content: ContentSnapshot, bodies: readonly Body[]): string[] {
  const name = textOf(figure["name"], idOf(figure));
  const build = textOf(objectAt(figure, "body")["build"]);
  const body = bodies.find((candidate) => candidate.id === build);
  if (!body) return [`${name}: build "${build}" doesn't exist`];
  const unknown = body.wears.flatMap(({ key, slots }) => slots.flatMap((slot) => {
    const kept = objectAt(figure, key)[slot.key];
    return kept === undefined || slot.choices.some((choice) => choice.id === kept) ? [] : [`${name}: ${slot.label.toLowerCase()} "${textOf(kept)}" doesn't exist`];
  }));
  return [...unknown, ...heldProblems(name, objectAt(figure, "hands"), body, content)];
}

function heldProblems(name: string, hands: JsonObject, { grips }: Body, content: ContentSnapshot): string[] {
  const parts = content.get("parts") ?? [];
  const holding = grips.map((grip, place) => ({ ...grip, held: textOf(hands[grip.key]), inUse: place === 0 })).filter(({ held }) => held !== "");
  const unheld = holding.filter(({ held }) => !parts.some((part) => idOf(part) === held && part["place"] === "hand")).map(({ held, label }) => `${name}: nothing called "${held}" can be held in the ${label.toLowerCase()}`);
  const forBoth = holding.find(({ held }) => partHandlings(content)(held)?.bothHands);
  const crowded = forBoth !== undefined && (holding.length > 1 || !forBoth.inUse);
  return [...unheld, ...(crowded ? [`${name}: "${forBoth.held}" takes both hands, so it goes in the right one, and the left stays empty`] : [])];
}
