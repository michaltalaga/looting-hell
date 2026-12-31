import { canBeStunned } from "../../../domain/battle/ailments";
import type { BlowSituation, TraitKind } from "../../../domain/battle/ports/traitKind";
import { isStandingAfter } from "../../../domain/battle/strikes";
import { numberOf } from "../../../domain/battle/trait";
import { dreadOf } from "../../../domain/battle/dread";
import { harder } from "./harder";

/**
 * A blow on the head, `share` as hard as a plain one: whoever it hits loses their next turn, this round's where they haven't had it
 * yet. Then they come to, and can't be stunned again before they have acted, so nobody is kept from it for good.
 */
export const stun: TraitKind = {
  id: "stun",
  numbers: ["share"],
  asked: "blow",
  odds: (odds, trait) => harder(odds, numberOf(trait, "share")),
  refuses: (_, { defender }) => (canBeStunned(defender) ? null : { code: "stunnedLately", fighterId: defender.id }),
  onHit: (_, blow) => (canBeStunned(blow.defender) ? [{ type: "ailed", fighterId: blow.defender.id, ailment: { kind: "stunned", rounds: roundsLost(blow), by: blow.attacker.id } }] : []),
  worth: (_, odds, blow, knowledge) => (canBeStunned(blow.defender) ? odds.hitChance * isStandingAfter(odds, blow.defender) * dreadOf(blow.defender, blow.attacker, blow.state, knowledge) : 0),
};

/** Until this round is over, or the next, for one who has had their turn in this. */
function roundsLost({ state, defender }: BlowSituation): number {
  return state.spent.includes(defender.id) ? 2 : 1;
}
