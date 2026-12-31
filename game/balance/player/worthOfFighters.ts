import type { CampaignContext } from "../../src/application/campaignContext.ts";
import { warbandTypeOf } from "../../src/application/campaignContext.ts";
import type { AbilityGrant } from "../../src/domain/model/abilities.ts";
import type { CampaignState } from "../../src/domain/model/campaign.ts";
import type { Fighter } from "../../src/domain/model/fighter.ts";
import type { Stats } from "../../src/domain/model/stats.ts";
import { findRecruit } from "../../src/domain/model/warband.ts";
import { weaponsPriced } from "../../src/domain/rules/pricing.ts";
import type { Practice } from "./practice.ts";

/** Somebody with these numbers and this gear, a fighter as they are now or a type of them. */
interface Able {
  readonly stats: Stats;
  readonly equipment: readonly string[];
  readonly abilities: readonly AbilityGrant[];
}

/** What a fighter's type costs new; nothing for one the warband has no type for. */
export function priceOf(context: CampaignContext, state: CampaignState, { recruitId }: Pick<Fighter, "recruitId">): number {
  return findRecruit(warbandTypeOf(context, state.warband.typeId), recruitId)?.cost ?? 0;
}

/** How strong a fighter is by now: as their type is, by as much more or less as the rules' own pricing thinks of them now than of somebody new. */
export function strengthOf(context: CampaignContext, state: CampaignState, fighter: Fighter, { strength }: Practice): number {
  const type = findRecruit(warbandTypeOf(context, state.warband.typeId), fighter.recruitId);
  const usual = strength[fighter.recruitId] ?? 1;
  const [now, asNew] = [points(context, fighter), type ? points(context, type) : 0];
  return asNew > 0 && now > 0 ? (usual * now) / asNew : usual;
}

function points({ theme, ruleset }: CampaignContext, { stats, equipment, abilities }: Able): number {
  const gear = theme.equipment.filter(({ id }) => equipment.includes(id));
  const grants = [...abilities, ...gear.flatMap((item) => item.abilities ?? [])];
  return ruleset.pricing.price({
    stats,
    weapons: weaponsPriced(gear, theme.abilities),
    abilities: theme.abilities.filter(({ id }) => grants.some((grant) => grant.id === id)),
  });
}
