import type { Fighter } from "../../domain/model/fighter";
import type { HealingRule, InjuryDefinition } from "../../domain/rules/ruleset";

/** A recovering fighter can be healed for the price their injury sets. */
export class InjuryHealing implements HealingRule {
  constructor(private readonly injuries: readonly InjuryDefinition[]) {}

  baseCost(fighter: Fighter): number | null {
    if (fighter.condition.kind !== "recovering") return null;
    const injuryId = fighter.condition.injuryId;
    const outcome = this.injuries.find((injury) => injury.id === injuryId)?.outcome;
    return outcome?.kind === "missBattles" ? outcome.healCost : null;
  }
}
