import { lootWorth } from "../../../domain/model/loot";
import type { PostBattleContext } from "../../../domain/rules/postBattle";

/**
 * Turns loot into funds at the mission's end: currency as it is, a thing at its fixed price, both after
 * home effects (a fence pays more). The aftermath lists every line, whether a mission's prize or found.
 */
export function sellLoot(context: PostBattleContext, lootId: string, amount: number, prize: boolean): PostBattleContext {
  const definition = context.theme.loot.find((loot) => loot.id === lootId);
  if (!definition) throw new Error(`Unknown loot "${lootId}"`);
  const funds = context.hooks.lootValue(lootWorth(definition, amount), definition);
  const line = { lootId, amount, funds, ...(prize ? { reward: true } : {}) };
  return {
    ...context,
    funds: context.funds + funds,
    aftermath: { ...context.aftermath, loot: [...context.aftermath.loot, line], fundsGained: context.aftermath.fundsGained + funds },
  };
}
