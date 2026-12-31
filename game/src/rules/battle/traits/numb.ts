import { ailmentOf } from "../../../domain/battle/ailments";
import type { StrikeEdge } from "../../../domain/battle/ports/tacticalRules";
import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { isStandingAfter } from "../../../domain/battle/strikes";
import { numberOf } from "../../../domain/battle/trait";
import { dreadOf } from "../../../domain/battle/dread";

/** The share of what somebody does to others that each point of skill they lack takes off it. */
const LOST_PER_POINT = 0.14;

/** A rap on the knuckles: whoever is hit strikes and shoots with so much less `skill` in their next turn. */
export const numb: TraitKind = {
  id: "numb",
  numbers: ["skill"],
  onHit: (trait, { attacker, defender }) => [{ type: "ailed", fighterId: defender.id, ailment: { kind: "numb", amount: numberOf(trait, "skill"), by: attacker.id } }],
  worth(trait, odds, { state, attacker, defender }, knowledge) {
    if (ailmentOf(defender, "numb")) return 0;
    return odds.hitChance * isStandingAfter(odds, defender) * numberOf(trait, "skill") * LOST_PER_POINT * dreadOf(defender, attacker, state, knowledge);
  },
};

/** What sore knuckles take off a blow. */
export const soreKnuckles: StrikeEdge = ({ attacker }) => -(ailmentOf(attacker, "numb")?.amount ?? 0);
