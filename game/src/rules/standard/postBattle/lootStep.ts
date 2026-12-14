import type { LootLine } from "../../../domain/model/aftermath";
import type { LootTaken, StashedItem } from "../../../domain/model/loot";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

/** Currency loot goes into the funds, after home effects; items go into the stash. */
export class LootStep implements PostBattleStep {
  readonly id = "loot";

  apply(context: PostBattleContext): PostBattleContext {
    const taken = context.report.loot
      .filter((carried) => carried.warbandId === context.warband.id)
      .flatMap((carried) => carried.items);
    return taken.reduce((current, item) => this.take(current, item), context);
  }

  private take(context: PostBattleContext, item: LootTaken): PostBattleContext {
    const definition = context.theme.loot.find((loot) => loot.id === item.lootId);
    if (!definition) throw new Error(`Unknown loot "${item.lootId}"`);
    if (definition.kind === "currency") {
      const funds = context.hooks.lootValue(item.amount, definition);
      return this.record(
        { ...context, funds: context.funds + funds },
        { lootId: item.lootId, amount: item.amount, funds },
        funds,
      );
    }
    const warband = { ...context.warband, stash: stashed(context.warband.stash, item) };
    return this.record({ ...context, warband }, { lootId: item.lootId, amount: item.amount, funds: 0 }, 0);
  }

  private record(context: PostBattleContext, line: LootLine, funds: number): PostBattleContext {
    return {
      ...context,
      aftermath: {
        ...context.aftermath,
        loot: [...context.aftermath.loot, line],
        fundsGained: context.aftermath.fundsGained + funds,
      },
    };
  }
}

function stashed(stash: readonly StashedItem[], item: LootTaken): readonly StashedItem[] {
  const existing = stash.find((entry) => entry.lootId === item.lootId);
  if (!existing) return [...stash, { lootId: item.lootId, amount: item.amount }];
  return stash.map((entry) => (entry === existing ? { ...entry, amount: entry.amount + item.amount } : entry));
}
