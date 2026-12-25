import type { StateEvent } from "../domain/events";
import { lacking } from "../domain/model/abilities";
import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { StatDefinition, Stats } from "../domain/model/stats";
import { adjustStat } from "../domain/model/stats";
import type { RecruitType } from "../domain/model/warband";
import { findRecruit } from "../domain/model/warband";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";

type FighterUpdated = Extract<StateEvent, { type: "fighterUpdated" }>;

/**
 * What it takes to bring a campaign's fighters up to date with their types, changed in the game's content since they
 * were saved: a type's numbers, gear and abilities, with what each fighter gained and lost themselves on top. A
 * fighter whose type is gone keeps what they have.
 */
export function fighterUpdates(state: CampaignState, context: CampaignContext): readonly FighterUpdated[] {
  const band = warbandTypeOf(context, state.warband.typeId);
  return state.warband.fighters.flatMap((fighter) => {
    const type = findRecruit(band, fighter.recruitId);
    if (!type) return [];
    const updated = upToDate(fighter, type, fighter.leadsAs === undefined ? undefined : findRecruit(band, fighter.leadsAs), context.ruleset.stats);
    return same(updated, fighter) ? [] : [{ type: "fighterUpdated", fighterId: fighter.id, ...updated }];
  });
}

type FromType = Pick<FighterUpdated, "stats" | "gains" | "equipment" | "abilities">;

function upToDate(fighter: Fighter, type: RecruitType, leader: RecruitType | undefined, definitions: readonly StatDefinition[]): FromType {
  const gains = fighter.gains ?? gainsOf(fighter, type);
  return {
    stats: definitions.reduce((stats, definition) => (gains[definition.id] === undefined ? stats : adjustStat(stats, definition, gains[definition.id] ?? 0)), type.stats),
    gains,
    equipment: type.equipment,
    abilities: [...type.abilities, ...lacking(type.abilities, leader?.abilities ?? [])],
  };
}

/** What a fighter saved before gains were noted has gained and lost: all that sets them apart from their type, if they ever levelled up or were marked. */
function gainsOf(fighter: Fighter, type: RecruitType): Stats {
  if (fighter.advances === 0 && fighter.lastingInjuries.length === 0) return {};
  const apart = Object.entries(fighter.stats).map(([id, value]) => [id, value - (type.stats[id] ?? 0)] as const);
  return Object.fromEntries(apart.filter(([, amount]) => amount !== 0));
}

function same(updated: FromType, { stats, gains, equipment, abilities }: Fighter): boolean {
  return JSON.stringify(updated) === JSON.stringify({ stats, gains, equipment, abilities });
}
