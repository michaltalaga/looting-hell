import type { LootLine } from "../../domain/model/aftermath";
import type { CampaignContext } from "../campaignContext";
import type { LootLineModel } from "./viewModel";
import { lootName, signedMoney } from "./words";

const NOTHING = "—";

/** One kind of loot a battle brought: what it is, where it came from and went, and what it was worth. */
export function lootLine(line: LootLine, context: CampaignContext): LootLineModel {
  return {
    lootId: line.lootId,
    isCoin: isCoin(line, context),
    pieces: line.amount,
    funds: line.funds,
    name: lootName(context, line.lootId),
    detail: `${line.reward ? "Mission prize · " : ""}${lootFate(line, context)}`,
    amount: line.funds > 0 ? signedMoney(line.funds, context) : NOTHING,
  };
}

/** Where a line of loot went: coin into the coffer, a thing sold (or, in an older save, stashed). */
function lootFate(line: LootLine, context: CampaignContext): string {
  if (isCoin(line, context)) return "Into the coffer";
  return line.funds > 0 ? `Sold, ×${line.amount}` : `To the stash, ×${line.amount}`;
}

function isCoin(line: LootLine, context: CampaignContext): boolean {
  return context.theme.loot.find((loot) => loot.id === line.lootId)?.kind === "currency";
}
