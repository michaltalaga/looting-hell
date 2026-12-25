import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import type { SuccessionRule } from "../../../domain/rules/succession";
import { succession } from "../../../domain/rules/succession";

/** A band that comes home without its leader finds another. */
export class SuccessionStep implements PostBattleStep {
  readonly id = "succession";

  private readonly rule: SuccessionRule;

  constructor(rule: SuccessionRule) {
    this.rule = rule;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const { typeId, fighters } = context.campaign.warband;
    const type = context.theme.warbandTypes.find((candidate) => candidate.id === typeId);
    const succeeded = type && succession(this.rule, type, fighters);
    if (!succeeded) return context;
    return happened({ ...context, aftermath: { ...context.aftermath, newLeaderId: succeeded.newLeaderId } }, succeeded);
  }
}
