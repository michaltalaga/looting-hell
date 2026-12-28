import type { Fighter } from "../../domain/model/fighter";
import type { StatDefinition, Stats } from "../../domain/model/stats";
import type { DraftFighter } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import type { FighterFactsModel, StatModel } from "./viewModel";
import { abilitiesOf, equipmentName } from "./words";

type Boosts = Partial<Pick<DraftFighter, "statChanges">>;

/** What somebody brings into a battle, what they carry included; what the home adds only for one drafted for it. */
export function fighterFacts(fighter: Pick<Fighter, "stats" | "equipment" | "abilities"> & Boosts, context: CampaignContext): FighterFactsModel {
  const carried = fighter.equipment.map((id) => context.theme.equipment.find((item) => item.id === id) ?? { id, name: equipmentName(context, id) });
  const lent = carried.flatMap(({ abilities = [] }) => abilities);
  return {
    weapons: carried.flatMap(({ id: equipmentId, name, weapon }) => (weapon ? [{ equipmentId, name, stats: numbers(context.ruleset.weaponStats, weapon) }] : [])),
    gear: carried.filter(({ weapon }) => !weapon).map(({ name }) => name),
    stats: statsOf(fighter, context),
    abilities: abilitiesOf(context, [...fighter.abilities, ...lent]),
  };
}

/** Somebody's numbers; a fighter who isn't drafted has nothing added to theirs. */
export function statsOf({ stats, statChanges = [] }: Pick<Fighter, "stats"> & Boosts, context: CampaignContext): readonly StatModel[] {
  return numbers(context.ruleset.stats, stats, statChanges);
}

/** These numbers as a card tells them, but for those left aside. */
function numbers(told: readonly StatDefinition[], stats: Stats, changes: DraftFighter["statChanges"] = []): readonly StatModel[] {
  return told.filter(({ aside }) => !aside).map(({ id, label }) => ({ label, text: String(stats[id] ?? 0), boosted: changes.some((change) => change.statId === id) }));
}
