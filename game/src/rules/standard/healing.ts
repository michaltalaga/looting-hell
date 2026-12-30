import type { Fighter } from "../../domain/model/fighter";
import type { HealingRule, InjuryDefinition } from "../../domain/rules/ruleset";

/** Each mission sat out mends one mission's worth of a wound. */
const MENDED_PER_MISSION = 1;

/** A recovering fighter can be healed for the price their injury sets, unless somebody else lies in their bed. */
export class InjuryHealing implements HealingRule {
  readonly mendedPerMission = MENDED_PER_MISSION;

  private readonly injuries: readonly InjuryDefinition[];

  constructor(injuries: readonly InjuryDefinition[]) {
    this.injuries = injuries;
  }

  baseCost(fighter: Fighter): number | null {
    if (fighter.condition.kind !== "recovering" || fighter.swappedFor !== undefined) return null;
    const injuryId = fighter.condition.injuryId;
    const outcome = this.injuries.find((injury) => injury.id === injuryId)?.outcome;
    return outcome?.kind === "missBattles" ? outcome.healCost : null;
  }
}
