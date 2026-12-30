import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { figureInBand } from "../presenters/figures";
import { plural } from "../presenters/words";
import type { ChampionModel, DeedsRowModel, TallyModel } from "../view/statisticsViewModel";
import type { Deeds } from "./battleDeeds";
import { NO_DEEDS, together } from "./battleDeeds";
import type { FighterStatistics } from "./campaignStatistics";

const PERCENT = 100;
/** What stands between things told of in one line. */
export const BETWEEN = " · ";

/** All that these did, wherever it was noted. */
export function allDeeds(fighters: readonly FighterStatistics[]): Deeds {
  return together(fighters.flatMap(({ deeds }) => deeds ?? []));
}

/** Attacks and damage. */
export function blowTallies({ attacks, hits, criticals, damage, suffered }: Deeds): readonly TallyModel[] {
  const hitting = attacks === 0 ? "none yet" : `${Math.round((hits / attacks) * PERCENT)}% hit${criticals > 0 ? `, ${criticals} critical` : ""}`;
  return [{ label: "Attacks", value: String(attacks), note: hitting }, { label: "Damage dealt", value: String(damage), note: `${suffered} taken` }];
}

/** Whoever dealt the most damage first; those of whom nothing was noted last, as they came. */
export function ranked(fighters: readonly FighterStatistics[]): readonly FighterStatistics[] {
  const weight = ({ deeds }: FighterStatistics) => deeds ?? { damage: -1, felled: 0 };
  return fighters.toSorted((a, b) => weight(b).damage - weight(a).damage || weight(b).felled - weight(a).felled || b.battles - a.battles);
}

/** Whoever dealt the most damage, or null where nobody dealt any. */
export function championAmong(fighters: readonly FighterStatistics[], warbandTypeId: string, context: CampaignContext): ChampionModel | null {
  const [first] = ranked(fighters);
  if (!first?.deeds || first.deeds.damage === 0) return null;
  const { name, recruitId, leadsAs, lastingInjuries, deeds } = first;
  const figure = figureInBand(name, { recruitId, ...(leadsAs === undefined ? {} : { leadsAs }) }, warbandTypeOf(context, warbandTypeId));
  return { title: "Most damage", name, recruitId, lastingInjuries, figure, damage: `${deeds.damage} damage`, detail: deeds.felled > 0 ? plural(deeds.felled, "enemy felled", "enemies felled") : null };
}

/** The damage a fighter dealt, beside the most that any of these did; null where nobody noted it. */
export function dealtBy({ deeds }: FighterStatistics, among: readonly FighterStatistics[]): DeedsRowModel["dealt"] {
  if (!deeds) return null;
  const most = Math.max(...among.map((fighter) => (fighter.deeds ?? NO_DEEDS).damage));
  return { amount: `${deeds.damage} damage`, share: most === 0 ? 0 : deeds.damage / most };
}

/** What else a fighter did in their fights, in words. */
export function didIn({ attacks, hits, felled, suffered }: Deeds): readonly string[] {
  return [...(felled > 0 ? [`felled ${felled}`] : []), `${hits} of ${attacks} attacks hit`, `took ${suffered}`];
}
