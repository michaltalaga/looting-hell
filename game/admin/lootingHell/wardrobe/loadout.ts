import { idOf, objectAt, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import { setInRecord } from "../../editor/paths.ts";
import type { ContentCheck, ContentSnapshot, KeptBeside } from "../../editor/schema.ts";
import { bodyOf } from "./bodies.ts";
import type { Grip } from "./bodies.ts";
import { EQUIPMENT, carriedBy, isWeapon, itemOf, itemsOf } from "./carried.ts";
import type { GripOffer } from "./fields.ts";
import { inHands, partOf, takesBothHands, withInHand } from "./inHands.ts";
import { GEAR_LOOK, gearSlots, keptInSlot, wearing, withWorn } from "./wornGear.ts";

/*
 * What a fighter type carries is one choice, its equipment, and what it has in its hands and wears of its gear follows
 * from that: what is seen on it is always what the rules know of. The rules know nothing of hands, so the order of its
 * weapons says which is in which.
 */

/** A fighter type's figure with all it carries: its gear on, and its weapons, as the parts they look like, in its hands. */
export function equippedFigure(fighterType: JsonObject, content: ContentSnapshot): JsonObject {
  const [figure, carried] = [objectAt(fighterType, "figure"), carriedBy(fighterType)];
  const { grips } = bodyOf(figure);
  const held = inHands(carried, grips, content);
  return { ...wearing(figure, carried, content), hands: Object.fromEntries(grips.map(({ key }, place) => [key, held[place]?.part || null])) };
}

/** Which hand the entry at this place of a fighter type's equipment is in, in words. Nothing is said of gear, nor of what a body without hands carries. */
export function handOf(index: number, fighterType: JsonObject, content: ContentSnapshot): string | undefined {
  const [{ grips }, carried] = [bodyOf(objectAt(fighterType, "figure")), carriedBy(fighterType)];
  if (grips.length === 0 || !isWeapon(itemOf(carried[index] ?? "", content))) return undefined;
  const held = inHands(carried, grips, content);
  const place = held.findIndex((weapon) => weapon.index === index);
  return held[place]?.bothHands ? "both hands" : (grips[place]?.label.toLowerCase() ?? "not in hand");
}

/** The key that says a hand can be given something of its own: the left can't while the right is empty, as the first weapon goes there, nor while that holds one for both. */
const freeKey = ({ key }: Grip): string => `${key}-is-free`;

/** What a fighter type's hands are given: its weapons, those that need no more than one hand for all but the first. */
export const WEAPONS_IN_HANDS: GripOffer = (grip, place) => ({
  collection: EQUIPMENT,
  offers: (item, content) => isWeapon(item) && (place === 0 || !takesBothHands(item, content)),
  shownWhen: { key: freeKey(grip) },
});

/** The hands as they are edited: the ids of the weapons in them, and which of them can be given one. */
function handsOf(carried: readonly string[], grips: readonly Grip[], content: ContentSnapshot): JsonObject {
  const held = inHands(carried, grips, content);
  return Object.fromEntries(grips.flatMap((grip, place): [string, Json][] => {
    const beside = held[place - 1];
    const isFree = place === 0 || (beside !== undefined && !beside.bothHands);
    return [[grip.key, held[place]?.id ?? null], ...(isFree ? [[freeKey(grip), true] satisfies [string, Json]] : [])];
  }));
}

/** The figure as it is edited: what is in its hands, and the gear it wears, are read from the equipment and changed there. */
export const LOADOUT: KeptBeside = {
  read(fighterType, content) {
    const [figure, carried] = [objectAt(fighterType, "figure"), carriedBy(fighterType)];
    return { ...wearing(figure, carried, content), hands: handsOf(carried, bodyOf(figure).grips, content) };
  },
  write(fighterType, edited, content) {
    const [kept, before] = [objectAt(fighterType, "figure"), LOADOUT.read(fighterType, content)];
    const body = bodyOf(kept);
    const { grips } = body;
    const chosen = (section: string, key: string) => textOf(objectAt(edited, section)[key]);
    const isChanged = (section: string, key: string) => chosen(section, key) !== textOf(objectAt(before, section)[key]);
    let carried = carriedBy(fighterType);
    let figure = withoutHands(edited);
    for (const [place, { key }] of grips.entries()) {
      if (isChanged("hands", key)) carried = withInHand(carried, place, chosen("hands", key), grips, content);
    }
    for (const { section, slot } of gearSlots(body)) {
      const piece = chosen(section, slot.key);
      // What the slot showed may be the gear: the figure keeps what it has there itself.
      if (!isChanged(section, slot.key)) figure = withInSlot(figure, section, slot.key, objectAt(kept, section)[slot.key]);
      else {
        carried = withWorn(carried, slot, piece, content);
        figure = withInSlot(figure, section, slot.key, keptInSlot(slot, piece, content));
      }
    }
    return { ...fighterType, [EQUIPMENT]: carried, figure };
  },
};

const withoutHands = (figure: JsonObject): JsonObject => without(figure, "hands");
const without = (holder: JsonObject, key: string): JsonObject => Object.fromEntries(Object.entries(holder).filter(([own]) => own !== key));

/** The figure with this kept in a slot, or with nothing said of it. */
function withInSlot(figure: JsonObject, section: string, key: string, piece: Json | undefined): JsonObject {
  if (piece !== undefined) return setInRecord(figure, [section, key], piece);
  return section in figure ? { ...figure, [section]: without(objectAt(figure, section), key) } : figure;
}

/** Every weapon must look like something, or a fighter that carries it would be seen without it, and gear only like what there is. */
export const EQUIPMENT_CHECK: ContentCheck = {
  problems: (content) =>
    itemsOf(content).flatMap((item) => {
      const name = textOf(item["name"], idOf(item));
      if (isWeapon(item)) return partOf(item, content) ? [] : [`${name}: say what it looks like`];
      const look = textOf(item[GEAR_LOOK.key], textOf(GEAR_LOOK.unset));
      return GEAR_LOOK.options.some((option) => option.id === look) ? [] : [`${name}: nothing called "${look}" can be worn`];
    }),
};
