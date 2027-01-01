import type { AftermathRecord, LootLine } from "../../domain/model/aftermath";
import type { LootDefinition } from "../../domain/model/loot";
import { isRelic } from "../../domain/model/loot";
import type { ClientDefinition } from "../../domain/model/client";
import type { CampaignContext } from "../campaignContext";
import type { ClientModel, LootLineModel } from "../view/haulModel";
import { clientModel } from "./clientModel";
import { lootName, signedMoney } from "./words";

const NOTHING = "—";

/** All that a battle brought. */
export function lootOf(record: AftermathRecord, context: CampaignContext): readonly LootLineModel[] {
  const client = clientModel(record, context);
  return record.loot.map((line) => lootLine(line, record, client, builderWith(line.lootId, context), context));
}

/** One kind of loot a battle brought: what it is, who carried it out or that it is the mission's pay, where it went and what it was worth. `client`: whoever had the mission done, who takes a relic home, and nails up what is of a permit. `builder`: whoever in the camp waits for it. */
function lootLine(line: LootLine, { fighters }: Pick<AftermathRecord, "fighters">, client: Pick<ClientModel, "name"> | null, builder: Builder | null, context: CampaignContext): LootLineModel {
  const loot = context.theme.loot.find(({ id }) => id === line.lootId);
  const isCoin = loot?.kind === "currency";
  const bearer = fighters.find(({ fighterId }) => fighterId === line.by);
  const isTakenHome = client !== null && line.reward === true && loot?.kept === true;
  const from = line.reward ? ["Mission prize"] : bearer ? [`Carried out by ${bearer.name}`] : [];
  return {
    lootId: line.lootId,
    isCoin,
    pieces: line.amount,
    by: bearer?.fighterId ?? null,
    inBothArms: bearer !== undefined && loot?.carried?.bulk === "hands",
    isPay: line.reward === true,
    isTakenHome,
    takenTo: builder?.builds ?? null,
    funds: line.funds,
    name: nameOf(line, loot, context),
    detail: [...from, isCoin ? "Into the coffer" : isTakenHome ? takenBy(client, loot) : builder ? `For ${builder.name} to build with` : fateOf(line)].join(" · "),
    amount: line.funds > 0 ? signedMoney(line.funds, context) : NOTHING,
  };
}

/** Somebody in the camp, and the improvement that they build, by id. */
interface Builder extends Pick<ClientDefinition, "name"> {
  readonly builds: string;
}

/** Who in the camp can't build without this; null for whatever isn't for that. */
function builderWith(lootId: string, { theme }: CampaignContext): Builder | null {
  const wanting = theme.home.growth?.newcomers.find(({ needs }) => needs?.lootId === lootId);
  const builder = theme.clients?.find(({ id }) => id === wanting?.villager);
  return wanting && builder ? { name: builder.name, builds: wanting.improvementId } : null;
}

/** Coin that somebody carried out came in something, which is what is seen of it. */
function nameOf({ lootId, by }: LootLine, loot: LootDefinition | undefined, context: CampaignContext): string {
  const { carried, kind } = loot ?? {};
  if (kind !== "currency" || !carried || by === undefined) return lootName(context, lootId);
  const bare = carried.name.replace(/^the /, "");
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/** What whoever had the mission done does with what the band keeps. */
const takenBy = ({ name }: Pick<ClientModel, "name">, loot: LootDefinition): string => (isRelic(loot) ? `Taken home by ${name}` : `Nailed up at the gate by ${name}`);

/** Where a thing went: sold, or kept. */
const fateOf = ({ amount, funds }: LootLine): string => `${funds > 0 ? "Sold" : "Kept"}${amount > 1 ? `, ×${amount}` : ""}`;
