import type { AftermathRecord, LootLine } from "../../domain/model/aftermath";
import type { LootDefinition } from "../../domain/model/loot";
import type { CampaignContext } from "../campaignContext";
import type { LootLineModel } from "./viewModel";
import { lootName, signedMoney } from "./words";

const NOTHING = "—";

/** One kind of loot a battle brought: what it is, who carried it out or that it is the mission's pay, where it went and what it was worth. */
export function lootLine(line: LootLine, { fighters }: Pick<AftermathRecord, "fighters">, context: CampaignContext): LootLineModel {
  const loot = context.theme.loot.find(({ id }) => id === line.lootId);
  const isCoin = loot?.kind === "currency";
  const bearer = fighters.find(({ fighterId }) => fighterId === line.by);
  const from = line.reward ? ["Mission prize"] : bearer ? [`Carried out by ${bearer.name}`] : [];
  return {
    lootId: line.lootId,
    isCoin,
    pieces: line.amount,
    by: bearer?.fighterId ?? null,
    inBothArms: bearer !== undefined && loot?.carried?.bulk === "hands",
    isPay: line.reward === true,
    funds: line.funds,
    name: nameOf(line, loot, context),
    detail: [...from, isCoin ? "Into the coffer" : fateOf(line)].join(" · "),
    amount: line.funds > 0 ? signedMoney(line.funds, context) : NOTHING,
  };
}

/** Coin that somebody carried out came in something, which is what is seen of it. */
function nameOf({ lootId, by }: LootLine, loot: LootDefinition | undefined, context: CampaignContext): string {
  const { carried, kind } = loot ?? {};
  if (kind !== "currency" || !carried || by === undefined) return lootName(context, lootId);
  const bare = carried.name.replace(/^the /, "");
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/** Where a thing went: sold, or, in an older save, stashed. */
const fateOf = ({ amount, funds }: LootLine): string => `${funds > 0 ? "Sold" : "To the stash"}${amount > 1 ? `, ×${amount}` : ""}`;
