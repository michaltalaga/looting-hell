import type { LootLine } from "../../../domain/model/aftermath";
import type { StashedItem } from "../../../domain/model/loot";
import type { RewardLine } from "../../../domain/model/mission";
import { rollBetween } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

/** A won mission pays its reward: each line rolled between its least and most, currency into the funds after home effects, items into the stash. */
export class MissionRewardStep implements PostBattleStep {
  readonly id = "missionReward";

  apply(context: PostBattleContext): PostBattleContext {
    if (!context.mission || context.report.winnerWarbandId !== context.warband.id) return context;
    return context.mission.reward.reduce((current, line) => this.pay(current, line), context);
  }

  private pay(context: PostBattleContext, line: RewardLine): PostBattleContext {
    const definition = context.theme.loot.find((loot) => loot.id === line.lootId);
    if (!definition) throw new Error(`A mission pays unknown loot "${line.lootId}"`);
    const amount = rollBetween(context.random, line.min, line.max);
    if (amount <= 0) return context;
    if (definition.kind === "currency") {
      const funds = context.hooks.lootValue(amount, definition);
      return record({ ...context, funds: context.funds + funds }, { lootId: line.lootId, amount, funds, reward: true });
    }
    const warband = { ...context.warband, stash: stashed(context.warband.stash, line.lootId, amount) };
    return record({ ...context, warband }, { lootId: line.lootId, amount, funds: 0, reward: true });
  }
}

function record(context: PostBattleContext, line: LootLine): PostBattleContext {
  return { ...context, aftermath: { ...context.aftermath, loot: [...context.aftermath.loot, line], fundsGained: context.aftermath.fundsGained + line.funds } };
}

function stashed(stash: readonly StashedItem[], lootId: string, amount: number): readonly StashedItem[] {
  return stash.some((entry) => entry.lootId === lootId) ? stash.map((entry) => (entry.lootId === lootId ? { ...entry, amount: entry.amount + amount } : entry)) : [...stash, { lootId, amount }];
}
