import { ailmentOf } from "../../../domain/battle/ailments";
import type { BattleFighter } from "../../../domain/battle/battleState";
import type { TraitKind } from "../../../domain/battle/ports/traitKind";
import { isStandingAfter } from "../../../domain/battle/strikes";
import { numberOf } from "../../../domain/battle/trait";
import { isOfKind } from "../../../domain/battle/traits";

/** The share of the blood still to be lost that comes to count, as a fight may be over before. */
const LIKELY_LOST = 0.7;

/** Whoever has no blood to lose, as a skeleton: other traits ask whether somebody is of this kind. */
export const bloodless: TraitKind = { id: "bloodless" };

/** A hit goes on bleeding: `damage` as each of the next `rounds` ends. Another one meanwhile only has it begin again. */
export const bleed: TraitKind = {
  id: "bleed",
  numbers: ["damage", "rounds"],
  onHit: (trait, { attacker, defender }) => (bleeds(defender) ? [{ type: "ailed", fighterId: defender.id, ailment: { kind: "bleeding", amount: numberOf(trait, "damage"), rounds: numberOf(trait, "rounds"), by: attacker.id } }] : []),
  worth(trait, odds, { defender }) {
    if (!bleeds(defender)) return 0;
    const rounds = numberOf(trait, "rounds") - (ailmentOf(defender, "bleeding")?.rounds ?? 0);
    return odds.hitChance * isStandingAfter(odds, defender) * rounds * numberOf(trait, "damage") * LIKELY_LOST;
  },
};

const bleeds = (fighter: BattleFighter) => !isOfKind(fighter, bloodless.id);
