import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { StateEvent } from "../../../domain/events";
import type { Fighter } from "../../../domain/model/fighter";
import type { StatDefinition } from "../../../domain/model/stats";
import { roomFor } from "../../../domain/model/stats";
import { findFighter } from "../../../domain/model/warband";
import { rollBetween } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import type { InjuryDefinition } from "../../../domain/rules/ruleset";
import type { InjuryTableEntry } from "../injuries";
import { INJURY_ROLL_SIDES, injuryForRoll } from "../injuries";

/** Rolls on the injury table for every fighter of the warband who was taken out. */
export class InjuryStep implements PostBattleStep {
  readonly id = "injuries";

  private readonly table: readonly InjuryTableEntry[];
  private readonly stats: readonly StatDefinition[];

  constructor(table: readonly InjuryTableEntry[], stats: readonly StatDefinition[]) {
    this.table = table;
    this.stats = stats;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const takenOut = context.report.fighters.filter((r) => r.warbandId === context.campaign.warband.id && r.takenOut);
    return takenOut.reduce((current, result) => this.injure(current, result.fighterId), context);
  }

  private injure(context: PostBattleContext, fighterId: string): PostBattleContext {
    const fighter = findFighter(context.campaign.warband, fighterId);
    if (!fighter) return context;
    const injury = injuryForRoll(this.table, rollBetween(context.random, 1, INJURY_ROLL_SIDES));
    const aftermath = updateFighterAftermath(context.aftermath, fighterId, (entry) => ({
      ...entry,
      injuryId: injury.id,
      died: injury.outcome.kind === "dead",
    }));
    return happened({ ...context, aftermath }, ...this.outcome(fighter, injury));
  }

  /** What the wound does to the fighter: nothing, where they walk it off. */
  private outcome(fighter: Fighter, { id: injuryId, outcome }: InjuryDefinition): StateEvent[] {
    const fighterId = fighter.id;
    switch (outcome.kind) {
      case "dead":
        return [{ type: "fighterDied", fighterId }];
      case "recovered":
        return [];
      case "missBattles":
        return [{ type: "fighterWounded", fighterId, injuryId, battlesToMiss: outcome.battles }];
      case "lasting":
        return [{ type: "fighterScarred", fighterId, injuryId, statId: outcome.statId, amount: roomFor(fighter.stats, this.stat(outcome.statId), outcome.amount) }];
    }
  }

  private stat(statId: string): StatDefinition {
    const definition = this.stats.find((stat) => stat.id === statId);
    if (!definition) throw new Error(`Injury refers to unknown stat "${statId}"`);
    return definition;
  }
}
