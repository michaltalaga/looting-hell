import { idOf, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot, RefField } from "../../editor/schema.ts";
import type { Grip } from "./bodies.ts";
import { isWeapon, itemOf } from "./carried.ts";
import { partHandlings } from "./handling.ts";

/** What a weapon looks like: the part that is held for it. */
export const WEAPON_LOOK: RefField = { kind: "ref", key: "held", label: "Looks like", collection: "parts", where: { key: "place", value: "hand" }, opens: true, shownWhen: { key: "weapon" } };

/** The part a weapon looks like; empty where it doesn't say, or there is none such to hold. */
export function partOf(weapon: JsonObject, content: ContentSnapshot): string {
  const id = textOf(weapon[WEAPON_LOOK.key]);
  return content.get("parts")?.some((part) => idOf(part) === id && part["place"] === "hand") ? id : "";
}

/** Whether a weapon leaves no hand for another. */
export const takesBothHands = (weapon: JsonObject, content: ContentSnapshot): boolean => partHandlings(content)(partOf(weapon, content))?.bothHands === true;

/** A weapon among what is carried. */
export interface CarriedWeapon {
  readonly id: string;
  /** Its place among all that is carried. */
  readonly index: number;
  readonly part: string;
  readonly bothHands: boolean;
}

function weaponsAmong(carried: readonly string[], content: ContentSnapshot): readonly CarriedWeapon[] {
  return carried.flatMap((id, index) => {
    const item = itemOf(id, content);
    return isWeapon(item) ? [{ id, index, part: partOf(item, content), bothHands: takesBothHands(item, content) }] : [];
  });
}

/**
 * The weapon in each grip, in their order: the first carried, then, while that leaves a hand free, the next ones that
 * need no more than one. The others are carried too, but in no hand.
 */
export function inHands(carried: readonly string[], grips: readonly Grip[], content: ContentSnapshot): readonly CarriedWeapon[] {
  const [first, ...others] = weaponsAmong(carried, content);
  if (!first) return [];
  return [first, ...(first.bothHands ? [] : others.filter((weapon) => !weapon.bothHands))].slice(0, grips.length);
}

/**
 * What is carried once a weapon was chosen for a grip, or nothing (an empty id). It takes the place of the weapon there,
 * which is carried no more, unless the chosen one was carried already, in no hand: then the two change places. One that
 * takes both hands puts away what the other held.
 */
export function withInHand(carried: readonly string[], grip: number, chosen: string, grips: readonly Grip[], content: ContentSnapshot): readonly string[] {
  const held = inHands(carried, grips, content);
  const before = held[grip];
  if (chosen === "") return carried.filter((_id, index) => index !== before?.index);
  if (!before) return carried.toSpliced((held.at(-1)?.index ?? -1) + 1, 0, chosen);
  const item = itemOf(chosen, content);
  const spare = weaponsAmong(carried, content).find((weapon) => weapon.id === chosen && !held.includes(weapon));
  const putAway = item && takesBothHands(item, content) ? held.filter((weapon) => weapon !== before) : [];
  return carried
    .map((id, index) => (index === before.index ? chosen : index === spare?.index ? before.id : id))
    .filter((_id, index) => !putAway.some((weapon) => weapon.index === index));
}
