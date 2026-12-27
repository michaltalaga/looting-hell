import type { Fighter } from "../../domain/model/fighter";
import type { DraftFighter } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import type { FighterFactsModel, StatModel } from "./viewModel";
import { abilitiesOf, equipmentName } from "./words";

/** What somebody brings into a battle, what they carry included; what the home adds only for one drafted for it. */
export function fighterFacts(fighter: Pick<Fighter, "stats" | "equipment" | "abilities"> & Partial<Pick<DraftFighter, "statChanges">>, context: CampaignContext): FighterFactsModel {
  const lent = context.theme.equipment.filter(({ id }) => fighter.equipment.includes(id)).flatMap(({ abilities = [] }) => abilities);
  return {
    stats: statsOf(fighter, context),
    gear: fighter.equipment.map((id) => equipmentName(context, id)),
    abilities: abilitiesOf(context, [...fighter.abilities, ...lent]),
  };
}

/** Somebody's numbers; a fighter who isn't drafted has nothing added to theirs. */
export function statsOf({ stats, statChanges = [] }: Pick<Fighter, "stats"> & Partial<Pick<DraftFighter, "statChanges">>, context: CampaignContext): readonly StatModel[] {
  return context.ruleset.stats.map(({ id, label }) => ({ label, text: String(stats[id] ?? 0), boosted: statChanges.some((change) => change.statId === id) }));
}
