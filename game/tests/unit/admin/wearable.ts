import type { Condition } from "../../../admin/editor/schema.ts";
import { CLOTHES_SLOTS, HEAD_SLOTS } from "../../../admin/lootingHell/wardrobe/slots.ts";
import type { Slot, SlotChoice } from "../../../admin/lootingHell/wardrobe/slots.ts";

const SLOTS: readonly Slot[] = [...HEAD_SLOTS, ...CLOTHES_SLOTS];

/** The choices a body can ever be given, whatever else it wears. */
export function wearableBy(build: string): readonly SlotChoice[] {
  const canHold = (condition: Condition | undefined): boolean => {
    if (!condition) return true;
    if (condition.in === "body") return condition.is.includes(build);
    return offered(SLOTS.find((slot) => slot.key === condition.key)!).some((choice) => condition.is.includes(choice.id));
  };
  const offered = (slot: Slot): readonly SlotChoice[] => (canHold(slot.onlyWith) ? slot.choices.filter((choice) => canHold(choice.offeredWhen)) : []);
  return SLOTS.flatMap(offered);
}

/** The models those choices put on it: the pieces, and those worn in place of another. */
export function piecesFor(build: string): readonly string[] {
  const choices = wearableBy(build);
  return [...new Set(choices.flatMap((choice) => [...choice.pieces, ...Object.values(choice.instead ?? {})]))];
}
