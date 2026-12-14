import type { Fighter } from "../../../domain/model/fighter";
import { READY } from "../../../domain/model/fighter";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

/** Fighters who sat this battle out while recovering are one battle closer to fighting again. */
export class RecoveryStep implements PostBattleStep {
  readonly id = "recovery";

  apply(context: PostBattleContext): PostBattleContext {
    const fought = new Set(
      context.report.fighters.filter((r) => r.warbandId === context.warband.id).map((r) => r.fighterId),
    );
    const fighters = context.warband.fighters.map((fighter) =>
      fought.has(fighter.id) ? fighter : this.recoverOneBattle(fighter),
    );
    return { ...context, warband: { ...context.warband, fighters } };
  }

  private recoverOneBattle(fighter: Fighter): Fighter {
    if (fighter.condition.kind !== "recovering") return fighter;
    const battlesToMiss = fighter.condition.battlesToMiss - 1;
    return { ...fighter, condition: battlesToMiss > 0 ? { ...fighter.condition, battlesToMiss } : READY };
  }
}
