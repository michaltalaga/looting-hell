import type { Condition } from "../../../admin/editor/schema.ts";
import type { Body } from "../../../admin/lootingHell/wardrobe/bodies.ts";
import type { Slot, SlotChoice } from "../../../admin/lootingHell/wardrobe/slots.ts";

/** The choices a body can ever be given, whatever else it wears. */
export function wearableBy({ id, wears }: Body): readonly SlotChoice[] {
  const slots = wears.flatMap((section) => section.slots);
  const canHold = (condition: Condition | undefined): boolean => {
    if (!condition) return true;
    if (condition.in === "body") return (condition.is ?? []).includes(id);
    return offered(slots.find((slot) => slot.key === condition.key)!).some((choice) => (condition.is ?? []).includes(choice.id));
  };
  const offered = (slot: Slot): readonly SlotChoice[] => (canHold(slot.onlyWith) ? slot.choices.filter((choice) => canHold(choice.offeredWhen)) : []);
  return slots.flatMap(offered);
}

/** The models those choices put on it: the pieces, and those worn in place of another; and what an injury may leave on it, wearing them. */
export function piecesFor(body: Body): readonly string[] {
  const worn = new Set(wearableBy(body).flatMap((choice) => [...choice.pieces, ...Object.values(choice.instead ?? {})]));
  const left = (body.injuries ?? []).flatMap(({ piece }) => (typeof piece === "string" ? [piece] : Object.entries(piece).filter(([on]) => worn.has(on)).map(([, mark]) => mark)));
  return [...new Set([...worn, ...left])];
}
