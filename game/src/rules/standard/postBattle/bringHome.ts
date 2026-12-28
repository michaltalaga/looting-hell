import type { LootTaken } from "../../../domain/model/loot";
import { lootWorth } from "../../../domain/model/loot";
import type { PostBattleContext } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";

/**
 * Turns loot into funds at the mission's end: currency as it is, a thing at its fixed price, both after
 * home effects (a fence pays more). What a band keeps, such as a relic, it puts away instead. The aftermath lists every line, whether a mission's prize or found, and then by whom.
 */
export function bringHome(context: PostBattleContext, { lootId, amount, by }: LootTaken, prize: boolean): PostBattleContext {
  const definition = context.theme.loot.find((loot) => loot.id === lootId);
  if (!definition) throw new Error(`Unknown loot "${lootId}"`);
  const funds = definition.kept ? 0 : context.hooks.lootValue(lootWorth(definition, amount), definition);
  const line = { lootId, amount, funds, ...(prize ? { reward: true } : {}), ...(by === undefined ? {} : { by }) };
  const aftermath = { ...context.aftermath, loot: [...context.aftermath.loot, line], fundsGained: context.aftermath.fundsGained + funds };
  return happened({ ...context, aftermath }, definition.kept ? { type: "lootKept", lootId, amount } : { type: "fundsGained", amount: funds, reason: prize ? "prize" : "loot", subjectId: lootId });
}
