import type { MissionGuards } from "../domain/model/mission";
import { weaponsPriced } from "../domain/rules/pricing";
import type { CampaignContext } from "./campaignContext";
import { foeOf } from "./queries";

/** The gold that a mission's guards would cost if they were for hire, all of them together, up to which each step of danger goes; whatever is beyond the last is the most dangerous. */
const STEPS = [200, 300, 420, 520] as const;

export const MOST_DANGER = STEPS.length + 1;

/** How dangerous somebody would call these guards, from 1 to `MOST_DANGER`: by how many there are and what each of them can do. */
export function dangerOf(guards: MissionGuards, context: CampaignContext): number {
  const strength = guards.groups.reduce((total, group) => total + group.count * priceOf(group.foe, context), 0);
  const step = STEPS.findIndex((most) => strength <= most);
  return step < 0 ? MOST_DANGER : step + 1;
}

/** What the ruleset would have one of them cost, by their numbers and their weapons. */
function priceOf(foe: string, context: CampaignContext): number {
  const { stats, equipment } = foeOf(context, foe);
  const weapons = weaponsPriced(context.theme.equipment.filter(({ id }) => equipment.includes(id)), context.theme.abilities);
  return context.ruleset.pricing.price({ stats, weapons, abilities: [] });
}
