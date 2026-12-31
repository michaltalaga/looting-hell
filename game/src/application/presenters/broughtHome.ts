import type { CampaignContext } from "../campaignContext";
import type { LootLineModel } from "../view/haulModel";
import { money, plural } from "./words";

/** From more kinds of things on than this, they are counted, not named. */
const NAMED = 3;

/** What a battle brought, in a line: the things by name, how many of them where they are of many kinds, and all the gold it came to; null for nothing. */
export function broughtHome(loot: readonly LootLineModel[], funds: number, context: CampaignContext): string | null {
  const [things, gold] = [thingsAmong(loot), funds > 0 ? money(funds, context) : ""];
  if (!things && !gold) return null;
  return `Brought home: ${things && gold ? `${things}, ${gold} in all` : things || gold}`;
}

/** The things among all this, coin left out but for what somebody carried it out in. */
function thingsAmong(loot: readonly LootLineModel[]): string {
  const pieces = new Map<string, number>();
  for (const { name, isCoin, by, pieces: more } of loot) if (!isCoin || by !== null) pieces.set(name, (pieces.get(name) ?? 0) + (isCoin ? 1 : more));
  if (pieces.size > NAMED) return plural([...pieces.values()].reduce((sum, count) => sum + count, 0), "thing", "things");
  return [...pieces].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
}
