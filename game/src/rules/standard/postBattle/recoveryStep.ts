import type { Fighter } from "../../../domain/model/fighter";
import { READY } from "../../../domain/model/fighter";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { MENDED_PER_MISSION } from "../healing";

/** Fighters who sat this mission out while recovering are a mission closer to fighting again, or more with a field hospital. */
export class RecoveryStep implements PostBattleStep {
  readonly id = "recovery";

  apply(context: PostBattleContext): PostBattleContext {
    const fought = new Set(context.report.fighters.filter((r) => r.warbandId === context.warband.id).map((r) => r.fighterId));
    const mended = context.hooks.recovery(MENDED_PER_MISSION);
    const fighters = context.warband.fighters.map((fighter) => fought.has(fighter.id) ? fighter : this.recover(fighter, mended));
    return { ...context, warband: { ...context.warband, fighters } };
  }

  private recover(fighter: Fighter, missions: number): Fighter {
    if (fighter.condition.kind !== "recovering") return fighter;
    const battlesToMiss = fighter.condition.battlesToMiss - missions;
    return { ...fighter, condition: battlesToMiss > 0 ? { ...fighter.condition, battlesToMiss } : READY };
  }
}
