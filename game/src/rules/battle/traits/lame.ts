import { ailmentOf } from "../../../domain/battle/ailments";
import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { isStandingAfter } from "../../../domain/battle/strikes";
import { numberOf } from "../../../domain/battle/trait";
import { dreadOf } from "../../../domain/battle/dread";
import { harder } from "./harder";

/** A shot in the leg, `share` as hard as a plain one: whoever it hits gets only `steps` as far in their next turn. */
export const lame: TraitKind = {
  id: "lame",
  numbers: ["share", "steps"],
  asked: "blow",
  odds: (odds, trait) => harder(odds, numberOf(trait, "share")),
  onHit: (trait, { attacker, defender }) => [{ type: "ailed", fighterId: defender.id, ailment: { kind: "lamed", amount: numberOf(trait, "steps"), by: attacker.id } }],
  worth(trait, odds, { state, attacker, defender, space }, knowledge) {
    // Whoever is beside them already needn't walk.
    if (ailmentOf(defender, "lamed") || space.touches(attacker.at, defender.at)) return 0;
    return odds.hitChance * isStandingAfter(odds, defender) * (1 - numberOf(trait, "steps")) * dreadOf(defender, attacker, state, knowledge);
  },
};
