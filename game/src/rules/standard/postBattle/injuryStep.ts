import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Fighter } from "../../../domain/model/fighter";
import type { StatDefinition } from "../../../domain/model/stats";
import { adjustStat } from "../../../domain/model/stats";
import { findFighter, replaceFighter } from "../../../domain/model/warband";
import { rollBetween } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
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
    const takenOut = context.report.fighters.filter((r) => r.warbandId === context.warband.id && r.takenOut);
    return takenOut.reduce((current, result) => this.injure(current, result.fighterId), context);
  }

  private injure(context: PostBattleContext, fighterId: string): PostBattleContext {
    const fighter = findFighter(context.warband, fighterId);
    if (!fighter) return context;
    const injury = injuryForRoll(this.table, rollBetween(context.random, 1, INJURY_ROLL_SIDES));
    const died = injury.outcome.kind === "dead";
    const warband = died
      ? { ...context.warband, fighters: context.warband.fighters.filter((f) => f.id !== fighterId) }
      : replaceFighter(context.warband, this.injured(fighter, injury));
    const aftermath = updateFighterAftermath(context.aftermath, fighterId, (entry) => ({
      ...entry,
      injuryId: injury.id,
      died,
    }));
    return { ...context, warband, aftermath };
  }

  private injured(fighter: Fighter, injury: InjuryDefinition): Fighter {
    const outcome = injury.outcome;
    switch (outcome.kind) {
      case "missBattles":
        return { ...fighter, condition: { kind: "recovering", injuryId: injury.id, battlesToMiss: outcome.battles } };
      case "lasting":
        return {
          ...fighter,
          stats: adjustStat(fighter.stats, this.stat(outcome.statId), outcome.amount),
          lastingInjuries: [...fighter.lastingInjuries, injury.id],
        };
      default:
        return fighter;
    }
  }

  private stat(statId: string): StatDefinition {
    const definition = this.stats.find((stat) => stat.id === statId);
    if (!definition) throw new Error(`Injury refers to unknown stat "${statId}"`);
    return definition;
  }
}
