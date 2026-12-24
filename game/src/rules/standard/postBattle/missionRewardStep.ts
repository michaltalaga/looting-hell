import type { RewardLine } from "../../../domain/model/mission";
import { rollBetween } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { sellLoot } from "./sellLoot";

/** A won mission pays its prize: each line rolled between its least and most, and sold into the funds like any loot. */
export class MissionRewardStep implements PostBattleStep {
  readonly id = "missionReward";

  apply(context: PostBattleContext): PostBattleContext {
    if (!context.mission || context.report.winnerWarbandId !== context.campaign.warband.id) return context;
    return context.mission.reward.reduce((current, line) => this.pay(current, line), context);
  }

  private pay(context: PostBattleContext, line: RewardLine): PostBattleContext {
    const amount = rollBetween(context.random, line.min, line.max);
    return amount > 0 ? sellLoot(context, line.lootId, amount, true) : context;
  }
}
