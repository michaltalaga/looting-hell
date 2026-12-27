import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import type { HealingRule } from "../../../domain/rules/ruleset";
import { isRecovering } from "../../../domain/model/fighter";

/** Fighters who sat this mission out while recovering are a mission closer to fighting again, or more with a field hospital. */
export class RecoveryStep implements PostBattleStep {
  readonly id = "recovery";

  private readonly healing: Pick<HealingRule, "mendedPerMission">;

  constructor(healing: Pick<HealingRule, "mendedPerMission">) {
    this.healing = healing;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const { warband } = context.campaign;
    const fought = new Set(context.report.fighters.filter((r) => r.warbandId === warband.id).map((r) => r.fighterId));
    const missions = context.hooks.recovery(this.healing.mendedPerMission);
    const mending = warband.fighters.filter((fighter) => isRecovering(fighter) && !fought.has(fighter.id));
    return happened(context, ...mending.map((fighter) => ({ type: "fighterMended" as const, fighterId: fighter.id, missions })));
  }
}
