import { ailmentOf } from "../../../domain/battle/ailments";
import type { BlowSituation, TraitKind } from "../../../domain/battle/ports/traitKind";
import { numberOf } from "../../../domain/battle/trait";
import { harder } from "./harder";

/** A blow at somebody who doesn't see it coming, as they know of nobody or are stunned: it never misses, and is so many `times` as hard. */
export const stab: TraitKind = {
  id: "stab",
  numbers: ["times"],
  odds: (odds, trait, blow) => (seesItComing(blow) ? odds : { ...harder(odds, numberOf(trait, "times")), hitChance: 1 }),
};

function seesItComing({ state: { unaware, activation }, attacker, defender }: BlowSituation): boolean {
  // A free blow is struck before anybody knew, though they do by the time it lands.
  const isFree = activation?.isFree === true && activation.fighterId === attacker.id;
  return !isFree && !unaware.includes(defender.id) && !ailmentOf(defender, "stunned");
}
