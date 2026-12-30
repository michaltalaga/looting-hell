import type { StateEvent } from "../domain/events";
import { lacking } from "../domain/model/abilities";
import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { StatDefinition, Stats } from "../domain/model/stats";
import { adjustStat } from "../domain/model/stats";
import type { RecruitType } from "../domain/model/warband";
import { findRecruit } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import type { Ruleset } from "../domain/rules/ruleset";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";

type FighterUpdated = Extract<StateEvent, { type: "fighterUpdated" }>;

/** What a fighter has from their type. */
type FromType = Pick<RecruitType, "stats" | "equipment" | "abilities">;

/** What a fighter gained and lost themselves; where they had to grow anew, with how many levels that made and by which rule. */
type Grown = Pick<FighterUpdated, "gains" | "advances" | "grownBy">;

/**
 * What it takes to bring a campaign's fighters, its dead among them, up to date with the game, changed since they were saved: with
 * their type's numbers, gear and abilities, and what each gained and lost themselves on top. Whoever grew by another rule of levels
 * than today's keeps their experience and is given the levels it comes to anew. A fighter whose type is gone keeps what they have,
 * and by new rules has an ordinary human's numbers.
 */
export function fighterUpdates(state: CampaignState, context: CampaignContext): readonly FighterUpdated[] {
  const { ruleset, random } = context;
  const band = warbandTypeOf(context, state.warband.typeId);
  return [...state.warband.fighters, ...(state.warband.dead ?? [])].flatMap((fighter): readonly FighterUpdated[] => {
    const isOfToday = fighter.grownBy === ruleset.advancement.id && fighter.gains !== undefined;
    const known = findRecruit(band, fighter.recruitId);
    if (!known && isOfToday) return [];
    const type: FromType = known ?? { ...fighter, stats: ruleset.ordinary };
    const grown = isOfToday ? { gains: fighter.gains } : grownAnew(fighter, type, ruleset, random);
    const leader = fighter.leadsAs === undefined ? undefined : findRecruit(band, fighter.leadsAs);
    const updated = upToDate(type, grown, leader, ruleset.stats);
    return isSame(updated, fighter) ? [] : [{ type: "fighterUpdated", fighterId: fighter.id, ...updated }];
  });
}

function upToDate(type: FromType, grown: Grown, leader: RecruitType | undefined, definitions: readonly StatDefinition[]): Omit<FighterUpdated, "type" | "fighterId"> {
  return {
    ...grown,
    stats: definitions.reduce((stats, definition) => (grown.gains[definition.id] === undefined ? stats : adjustStat(stats, definition, grown.gains[definition.id] ?? 0)), type.stats),
    equipment: type.equipment,
    abilities: [...type.abilities, ...lacking(type.abilities, leader?.abilities ?? [])],
  };
}

/** What their lasting injuries take from a fighter by today's rules, and the levels that their experience comes to by them. */
function grownAnew(fighter: Fighter, { stats }: FromType, { stats: definitions, injuries, advancement }: Ruleset, random: RandomSource): Grown {
  const change = (changed: Stats, statId: string, amount: number): Stats => {
    const definition = definitions.find(({ id }) => id === statId);
    return definition ? adjustStat(changed, definition, amount) : changed;
  };
  const marked = fighter.lastingInjuries.reduce((so, injuryId) => {
    const outcome = injuries.find(({ id }) => id === injuryId)?.outcome;
    return outcome?.kind === "lasting" ? change(so, outcome.statId, outcome.amount) : so;
  }, stats);
  const levels = advancement.levelUps({ ...fighter, stats: marked, advances: 0 }, random);
  const now = levels.reduce((so, { statId, amount }) => change(so, statId, amount), marked);
  const gains = Object.fromEntries(Object.entries(now).map(([id, value]) => [id, value - (stats[id] ?? 0)] as const).filter(([, amount]) => amount !== 0));
  return { gains, advances: levels.length, grownBy: advancement.id };
}

/** Whether an update changes nothing of a fighter. */
function isSame({ gains, advances, stats, equipment, abilities }: Omit<FighterUpdated, "type" | "fighterId">, fighter: Fighter): boolean {
  return advances === undefined && JSON.stringify([gains, stats, equipment, abilities]) === JSON.stringify([fighter.gains, fighter.stats, fighter.equipment, fighter.abilities]);
}
