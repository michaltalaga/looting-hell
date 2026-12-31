import type { AbilityDefinition } from "../../src/domain/model/abilities.ts";
import type { Stats } from "../../src/domain/model/stats.ts";
import type { FighterPricing } from "../../src/domain/rules/pricing.ts";
import { asArray, idOf, isJsonObject, textOf } from "../editor/json.ts";
import type { Json, JsonObject } from "../editor/json.ts";
import type { ContentSnapshot } from "../editor/schema.ts";

/** Numbers as the content holds them: anything that isn't a number is left out. */
function statsOf(value: Json | undefined): Stats {
  return isJsonObject(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number")) : {};
}

const grantIds = (value: Json | undefined) => asArray(value).map((grant) => (isJsonObject(grant) ? textOf(grant["id"]) : ""));

/**
 * The price the ruleset suggests for a fighter type as the editor holds it: its stats, the numbers of each
 * weapon it carries, and its abilities with those its gear brings.
 */
export function suggestedPrice(pricing: FighterPricing, fighterType: JsonObject, content: ContentSnapshot): number {
  const byId = (collection: string) => new Map((content.get(collection) ?? []).map((record) => [idOf(record), record]));
  const [items, abilities] = [byId("equipment"), byId("abilities")];
  const carried = asArray(fighterType["equipment"])
    .map((id) => items.get(textOf(id)))
    .filter((item): item is JsonObject => item !== undefined);
  // The editor's records are the theme's own data files, so they have the theme's shapes.
  const granted = (holder: JsonObject) => grantIds(holder["abilities"]).map((id) => abilities.get(id)).filter((ability): ability is JsonObject => ability !== undefined) as unknown as readonly AbilityDefinition[];
  return pricing.price({
    stats: statsOf(fighterType["stats"]),
    weapons: carried.flatMap((item) => (isJsonObject(item["weapon"]) ? [{ stats: statsOf(item["weapon"]), abilities: granted(item) }] : [])),
    abilities: [fighterType, ...carried].flatMap(granted),
  });
}
