import { isMissionDone } from "../../../domain/model/aftermath";
import type { RewardLine } from "../../../domain/model/mission";
import { rollBetween } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { bringHome } from "./bringHome";

/** A won mission pays what was promised, as long as what it was about is done too: each line rolled between its least and most, and brought home like any loot. */
export class MissionRewardStep implements PostBattleStep {
  readonly id = "missionReward";

  apply(context: PostBattleContext): PostBattleContext {
    const { mission, aftermath } = context;
    if (!mission || !isMissionDone(aftermath)) return context;
    return mission.reward.reduce((current, line) => this.pay(current, line), context);
  }

  private pay(context: PostBattleContext, line: RewardLine): PostBattleContext {
    const amount = rollBetween(context.random, line.min, line.max);
    return amount > 0 ? bringHome(context, { lootId: line.lootId, amount }, true) : context;
  }
}
