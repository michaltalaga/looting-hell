import { uniqueId } from "../../editor/ids.ts";
import { asArray, idOf, isJsonObject, objectAt, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Collection, ContentCheck, ContentSnapshot, Field, GroupField } from "../../editor/schema.ts";
import { offeredBy } from "../../editor/schema.ts";
import { BODIES, bodyOf } from "./bodies.ts";
import type { Body } from "./bodies.ts";
import { bodyFields, gripFields, slotField, wearFields } from "./fields.ts";
import { HANDLINGS, partHandlings } from "./handling.ts";
import { LOADOUT, WEAPONS_IN_HANDS, equippedFigure } from "./loadout.ts";
import type { Section } from "./slots.ts";

/** The body of a new figure. */
const newBody = ({ id, colour, stout }: Body): JsonObject => ({ build: id, ...(colour ? { [colour.key]: colour.blank } : {}), ...(stout ? { stoutness: 0 } : {}) });

/** What each slot of a section offers a new figure first, and its colour. */
function blankSlots({ slots }: Section, body: JsonObject): JsonObject {
  const place = { holder: {}, fields: slots.map(slotField), record: { body } };
  return Object.fromEntries(slots.flatMap((slot): [string, Json][] => [[slot.key, offeredBy(slotField(slot), place)[0]?.id ?? ""], ...(slot.dye ? [[slot.dye.key, slot.dye.blank] satisfies [string, Json]] : [])]));
}

/** A new figure on this body, in what it plainly wears, else in the first of everything it can wear. */
function blankFigure(body: Body): JsonObject {
  const own = newBody(body);
  return { body: own, ...Object.fromEntries(body.wears.map((section) => [section.key, { ...blankSlots(section, own), ...objectAt(body.plain ?? {}, section.key) }])) };
}

const emptyHands = ({ grips }: Body): JsonObject => ({ hands: Object.fromEntries(grips.map(({ key }) => [key, null])) });

/** All that is chosen of a figure: its body, what it wears and what it holds. */
const figureFields = (bodies: readonly Body[], hands = gripFields(bodies)): readonly Field[] => [{ kind: "group", key: "body", label: "Body", fields: bodyFields(bodies) }, ...wearFields(bodies), hands, ID];
/** The name its models in the game are filed under, which nobody chooses. */
const ID: Field = { kind: "text", key: "id", label: "Id", hidden: true };

/**
 * How somebody looks, chosen on their own card: a figure dressed from the wardrobe. It stands on one of the
 * models there are, and everything on it is chosen by a click, from the head to what is held. The pieces are models
 * the pipeline sculpts (`pipeline/wardrobe/`), each cut to each body that can wear it; a figure only names them, so
 * a swap needs no new model.
 */
export function figureField(bodies: readonly Body[] = BODIES): GroupField {
  return { kind: "group", key: "figure", label: "Looks", fields: figureFields(bodies), folded: true, apart: true };
}

/** The same for a fighter type, whose hands hold the weapons it carries, and which wears its gear: both are its equipment, never a choice of their own. */
export const FIGHTER_FIGURE: GroupField = { ...figureField(), fields: figureFields(BODIES, gripFields(BODIES, WEAPONS_IN_HANDS)), keptBeside: LOADOUT };

/** A new fighter type's figure on the body of this id, to be dressed. */
export function newFigure(name: string, build: string, content: ContentSnapshot = new Map(), bodies: readonly Body[] = BODIES): JsonObject {
  return { id: freeId(name, content, bodies), ...blankFigure(bodyOf({ body: { build } }, bodies)) };
}

/** A figure dressed the same for a fighter type of this name, its models its own, so that either is changed without the other. */
export function copiedFigure(figure: JsonObject, name: string, content: ContentSnapshot, bodies: readonly Body[] = BODIES): JsonObject {
  return { ...figure, id: freeId(name, content, bodies) };
}

/** An id no other figure has, nor a creature, whose models are filed the same way. */
function freeId(name: string, content: ContentSnapshot, bodies: readonly Body[]): string {
  return uniqueId(name, [...figuresIn(content).map(({ figure }) => idOf(figure)), ...bodies.filter(({ whole }) => whole).map(({ id }) => id)]);
}

/** A dressed figure, and whose it is in words. */
export interface OwnedFigure {
  readonly figure: JsonObject;
  /** Whether it is ever seen in a battle; if not, only across a camp. */
  readonly fights: boolean;
  readonly owner: string;
  /** What it is called, without whose band it is in. */
  readonly name: string;
}

/** Every figure of the content: each warband's fighter types' with what they carry, then the villagers' of their camps, then those put together ready, for foes. */
export function figuresIn(content: ContentSnapshot): readonly OwnedFigure[] {
  const fighters = (content.get("warbands") ?? []).flatMap((warband) => asArray(warband["recruits"]).filter(isJsonObject).filter((recruit) => isJsonObject(recruit["figure"])).map((recruit) => ({ figure: equippedFigure(recruit, content), name: textOf(recruit["name"], idOf(recruit)) })).map((own) => ({ ...own, owner: `${textOf(warband["name"])}: ${own.name}`, fights: true })));
  const villagers = (content.get("villagers") ?? []).filter((villager) => isJsonObject(villager["figure"])).map((villager) => ({ figure: objectAt(villager, "figure"), name: textOf(villager["name"], idOf(villager)), fights: false }));
  const ready = (content.get("figures") ?? []).map((figure) => ({ figure, name: textOf(figure["name"], idOf(figure)), fights: true }));
  return [...fighters, ...[...villagers, ...ready].map((own) => ({ ...own, owner: own.name }))];
}

/** Figures put together ready, for foes and the trial battle. They are put away until it is settled where foes are composed. */
export function figuresOn(bodies: readonly Body[]): Collection {
  return {
    id: "figures",
    label: "Figures",
    itemLabel: "figure",
    canAdd: true,
    putAway: true,
    schema: {
      titleKey: "name",
      fields: [{ kind: "text", key: "name", label: "Name" }, ...figureFields(bodies)],
      blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, ...blankFigure(bodyOf({}, bodies)), ...emptyHands(bodyOf({}, bodies)) }),
    },
  };
}

/** Every figure's choices checked against what the wardrobe and the parts offer, and that it can be shown using what it holds. */
export function figuresCheckOn(bodies: readonly Body[]): ContentCheck {
  return { problems: (content) => [...(content.get("parts") ?? []).flatMap(handlingProblems), ...figuresIn(content).flatMap((owned) => figureProblems(owned, content, bodies))] };
}

export const FIGURES: Collection = figuresOn(BODIES);
export const FIGURES_CHECK: ContentCheck = figuresCheckOn(BODIES);

function handlingProblems(part: JsonObject): string[] {
  if (part["place"] !== "hand" || HANDLINGS.some((handling) => handling.id === part["handling"])) return [];
  return [`${textOf(part["name"], idOf(part))}: say how it's used`];
}

/** What is wrong with a figure on the body it has: what it keeps for another body isn't looked at, nor what it says nothing of. */
function figureProblems({ figure, owner: name }: OwnedFigure, content: ContentSnapshot, bodies: readonly Body[]): string[] {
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
