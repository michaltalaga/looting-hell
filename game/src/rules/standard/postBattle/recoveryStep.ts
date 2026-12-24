import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import { isRecovering } from "../../../domain/model/fighter";
import { MENDED_PER_MISSION } from "../healing";

/** Fighters who sat this mission out while recovering are a mission closer to fighting again, or more with a field hospital. */
export class RecoveryStep implements PostBattleStep {
  readonly id = "recovery";

  apply(context: PostBattleContext): PostBattleContext {
    const { warband } = context.campaign;
    const fought = new Set(context.report.fighters.filter((r) => r.warbandId === warband.id).map((r) => r.fighterId));
    const missions = context.hooks.recovery(MENDED_PER_MISSION);
    const mending = warband.fighters.filter((fighter) => isRecovering(fighter) && !fought.has(fighter.id));
    return happened(context, ...mending.map((fighter) => ({ type: "fighterMended" as const, fighterId: fighter.id, missions })));
  }
}
