import type { LootTaken } from "../../../domain/model/loot";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { sellLoot } from "./sellLoot";

/** What the warband carried off goes into the funds: currency as it is, things sold at their price, both after home effects. */
export class LootStep implements PostBattleStep {
  readonly id = "loot";

  apply(context: PostBattleContext): PostBattleContext {
    const taken = context.report.loot
      .filter((carried) => carried.warbandId === context.campaign.warband.id)
      .flatMap((carried) => carried.items);
    return taken.reduce((current: PostBattleContext, item: LootTaken) => sellLoot(current, item.lootId, item.amount, false), context);
  }
}
