import { isStanding } from "../../../domain/battle/battleState";
import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { numberOf } from "../../../domain/battle/trait";
import { harder } from "./harder";

/** At their best in the thick of it: a blow is harder by `share` for each enemy beside them after the first. */
export const surround: TraitKind = {
  id: "surround",
  numbers: ["share"],
  odds(odds, trait, { battle, attacker, space }) {
    const beside = battle.fighters.filter((other) => other.sideId !== attacker.sideId && isStanding(other) && space.touches(attacker.at, other.at)).length;
    return beside > 1 ? harder(odds, 1 + (beside - 1) * numberOf(trait, "share")) : odds;
  },
};
