import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Fighter } from "../../../domain/model/fighter";
import type { AdvancementRule } from "../../../domain/rules/advancement";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";

/** Gives every fighter the levels their experience has earned them by now. */
export class AdvancementStep implements PostBattleStep {
  readonly id = "advancement";

  private readonly rule: AdvancementRule;

  constructor(rule: AdvancementRule) {
    this.rule = rule;
  }

  apply(context: PostBattleContext): PostBattleContext {
    return context.campaign.warband.fighters.reduce((current, fighter) => this.advance(current, fighter), context);
  }

  private advance(context: PostBattleContext, fighter: Fighter): PostBattleContext {
    const gains = this.rule.levelUps(fighter, context.random);
    if (gains.length === 0) return context;
    const aftermath = updateFighterAftermath(context.aftermath, fighter.id, (entry) => ({ ...entry, advances: [...entry.advances, ...gains] }));
    return happened({ ...context, aftermath }, ...gains.map((gain) => ({ type: "levelGained" as const, fighterId: fighter.id, ...gain })));
  }
}
