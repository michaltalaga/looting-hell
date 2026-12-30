import type { Fighter } from "../../domain/model/fighter";
import type { StatDefinition, Stats } from "../../domain/model/stats";
import type { DraftFighter } from "../../domain/rules/effects";
import type { CampaignContext } from "../campaignContext";
import type { FighterFactsModel, StatModel } from "../view/fighterFactsModel";
import { abilitiesOf, equipmentName } from "./words";

type Boosts = Partial<Pick<DraftFighter, "statChanges">>;

/** What somebody brings into a battle, what they carry included; what the home adds only for one drafted for it. */
export function fighterFacts(fighter: Pick<Fighter, "stats" | "equipment" | "abilities"> & Boosts, context: CampaignContext): FighterFactsModel {
  const carried = fighter.equipment.map((id) => context.theme.equipment.find((item) => item.id === id) ?? { id, name: equipmentName(context, id) });
  const worn = carried.flatMap(({ name, armour }) => (armour ? [{ name, rule: whatItDoes(context.ruleset.armourStats, armour) }] : []));
  const lent = carried.flatMap(({ abilities = [] }) => abilities);
  return {
    weapons: carried.flatMap(({ id: equipmentId, name, weapon }) => (weapon ? [{ equipmentId, name, stats: numbers(context.ruleset.weaponStats, weapon) }] : [])),
    stats: statsOf(fighter, context),
    abilities: [...worn, ...abilitiesOf(context, [...fighter.abilities, ...lent])],
  };
}

/** Somebody's numbers; a fighter who isn't drafted has nothing added to theirs. */
export function statsOf({ stats, statChanges = [] }: Pick<Fighter, "stats"> & Boosts, context: CampaignContext): readonly StatModel[] {
  return numbers(context.ruleset.stats, stats, statChanges);
}

/** These numbers as a card tells them, but for those left aside and those that are as with everybody. */
function numbers(told: readonly StatDefinition[], stats: Stats, changes: DraftFighter["statChanges"] = []): readonly StatModel[] {
  return told
    .filter(({ id, aside, usual }) => !aside && (usual === undefined || stats[id] !== usual))
    .map((definition) => ({ id: definition.id, label: definition.label, ...(definition.about ? { about: definition.about } : {}), text: valueTold(definition, stats), boosted: changes.some((change) => change.statId === definition.id) }));
}

/** Gear's numbers in a sentence, such as "4 off all damage, 1 off Fight when struck at.", those left out that it has nothing of. */
function whatItDoes(told: readonly StatDefinition[], stats: Stats): string {
  return `${numbers(told.filter(({ id }) => stats[id]), stats).map(({ text, about, label }) => `${text} ${about ?? label}`).join(", ")}.`;
}

/** A number as it is written, such as "2 m", or one that goes from this to that, such as "9–15". */
function valueTold({ id, unit, upTo }: StatDefinition, stats: Stats): string {
  const from = stats[id] ?? 0;
  const to = upTo === undefined ? from : (stats[upTo] ?? from);
  return `${from}${to > from ? `–${to}` : ""}${unit ? ` ${unit}` : ""}`;
}
