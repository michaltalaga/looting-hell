import { ABILITY_COST_KINDS } from "../domain/model/abilities";
import type { AbilityDefinition, AbilityGrant, Params } from "../domain/model/abilities";
import type { EquipmentDefinition } from "../domain/model/equipment";
import { MISSILES, SHOOTS_NOTHING } from "../domain/model/missile";
import type { FoeType } from "../domain/model/foe";
import type { ImprovementDefinition } from "../domain/model/home";
import type { MissionDefinition } from "../domain/model/mission";
import type { Stats } from "../domain/model/stats";
import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { EffectEngine } from "../domain/rules/effects";
import type { Ruleset } from "../domain/rules/ruleset";

/**
 * Lists every broken reference in a theme: unknown stats, gear, abilities, recruits, improvements, effects,
 * loot, foes, battlefields or warband types, warbands without fighter types, weapons without their numbers, and costs the game doesn't know. The composition root
 * refuses to start with any.
 */
export function themeProblems(theme: Theme, ruleset: Ruleset, effects: EffectEngine): string[] {
  const known = {
    stats: new Set(ruleset.stats.map((stat) => stat.id)),
    weaponStats: new Set(ruleset.weaponStats.map((stat) => stat.id)),
    equipment: new Set(theme.equipment.map((item) => item.id)),
    abilities: new Set(theme.abilities.map((ability) => ability.id)),
    improvements: new Set(theme.home.improvements.map((improvement) => improvement.id)),
    groups: new Set((theme.home.exclusiveGroups ?? []).map((group) => group.id)),
    warbands: new Set(theme.warbandTypes.map((type) => type.id)),
    loot: new Set(theme.loot.map((loot) => loot.id)),
    foes: new Set(theme.foes.map((foe) => foe.id)),
    terrains: new Set((theme.battlefield?.terrains ?? []).map((terrain) => terrain.id)),
    sizes: new Set((theme.battlefield?.sizes ?? []).map((size) => size.id)),
    props: new Set((theme.battlefield?.props ?? []).map((prop) => prop.id)),
  };
  const abilityProblems = (grants: readonly AbilityGrant[], where: string) => grants.filter((grant) => !known.abilities.has(grant.id)).map((grant) => `${where}: unknown ability "${grant.id}"`);
  return [
    ...theme.warbandTypes.flatMap((type) => warbandTypeProblems(type, known, abilityProblems)),
    ...theme.warbandTypes.flatMap((type) => startingBuildingProblems(type, theme)),
    ...theme.equipment.flatMap((item) => [...abilityProblems(item.abilities ?? [], `equipment ${item.id}`), ...weaponProblems(item, known)]),
    ...theme.abilities.flatMap(costProblems),
    ...theme.home.improvements.flatMap((improvement) => improvementProblems(improvement, known, effects)),
    ...theme.home.improvements.flatMap((improvement) => prerequisiteReachProblems(improvement, theme)),
    ...theme.foes.flatMap((foe) => foeProblems(foe, known)),
    ...theme.missions.flatMap((mission) => missionProblems(mission, known)),
    ...theme.loot.filter((loot) => loot.kind === "item" && !(loot.price && loot.price > 0)).map((loot) => `loot ${loot.id}: an item with no price to sell at`),
  ];
}

/** An ability's cost must be one the game knows, and a cooldown must last at least a turn. */
function costProblems(ability: AbilityDefinition): string[] {
  const cost = ability.cost;
  if (!cost) return [];
  if (!ABILITY_COST_KINDS.includes(cost.kind)) return [`ability ${ability.id}: unknown cost "${cost.kind}"`];
  return cost.kind === "cooldown" && !(cost.turns >= 1) ? [`ability ${ability.id}: a cooldown must last at least one turn`] : [];
}

interface KnownIds {
  readonly stats: ReadonlySet<string>;
  readonly weaponStats: ReadonlySet<string>;
  readonly equipment: ReadonlySet<string>;
  readonly abilities: ReadonlySet<string>;
  readonly improvements: ReadonlySet<string>;
  readonly groups: ReadonlySet<string>;
  readonly warbands: ReadonlySet<string>;
  readonly loot: ReadonlySet<string>;
  readonly foes: ReadonlySet<string>;
  readonly terrains: ReadonlySet<string>;
  readonly sizes: ReadonlySet<string>;
  readonly props: ReadonlySet<string>;
}

/** Whether a warband type may raise an improvement: a shared one, or one naming it. */
function mayBuild(improvement: ImprovementDefinition, warbandTypeId: string): boolean {
  return !improvement.warbands || improvement.warbands.includes(warbandTypeId);
}

function startingBuildingProblems(type: WarbandType, theme: Theme): string[] {
  return (type.startingBuildings ?? []).flatMap((start) => {
    const where = `warband ${type.id}: starting building "${start.id}"`;
    const improvement = theme.home.improvements.find((candidate) => candidate.id === start.id);
    if (!improvement) return [`${where} is unknown`];
    if (!mayBuild(improvement, type.id)) return [`${where} isn't one it may build`];
    return start.level < 1 || start.level > improvement.levels.length ? [`${where} has no level ${start.level}`] : [];
  });
}

/** A warband that may raise an improvement must be able to raise what it needs first. */
function prerequisiteReachProblems(improvement: ImprovementDefinition, theme: Theme): string[] {
  const builders = theme.warbandTypes.filter((type) => mayBuild(improvement, type.id));
  return (improvement.prerequisites ?? []).flatMap((prerequisite) => {
    const needed = theme.home.improvements.find((candidate) => candidate.id === prerequisite.improvementId);
    if (!needed) return [];
    return builders.filter((type) => !mayBuild(needed, type.id)).map((type) => `improvement ${improvement.id}: needs "${needed.id}", which ${type.id} may not build`);
  });
}

function missionProblems(mission: MissionDefinition, known: KnownIds): string[] {
  const where = `mission ${mission.id}`;
  return [
    ...warbandListProblems(mission.warbands, known, where),
    ...(mission.guards.groups.length === 0 ? [`${where}: has no guards`] : []),
    ...mission.guards.groups.filter((group) => !known.foes.has(group.foe)).map((group) => `${where}: unknown foe "${group.foe}"`),
    ...(mission.terrains ?? []).filter((id) => !known.terrains.has(id)).map((id) => `${where}: unknown battlefield "${id}"`),
    ...(mission.size === undefined || known.sizes.has(mission.size) ? [] : [`${where}: unknown battlefield size "${mission.size}"`]),
    ...(mission.prize === undefined || known.props.has(mission.prize.propId) ? [] : [`${where}: unknown prop "${mission.prize.propId}" to carry out`]),
    ...(mission.reward.length === 0 ? [`${where}: pays nothing`] : []),
    ...mission.reward.flatMap((line) => [
      ...(known.loot.has(line.lootId) ? [] : [`${where}: unknown loot "${line.lootId}"`]),
      ...(line.min > line.max ? [`${where}: pays "${line.lootId}" from ${line.min} up to less, ${line.max}`] : []),
    ]),
  ];
}

function warbandListProblems(warbands: readonly string[] | undefined, known: KnownIds, where: string): string[] {
  return (warbands ?? []).filter((id) => !known.warbands.has(id)).map((id) => `${where}: unknown warband "${id}"`);
}

function warbandTypeProblems(type: WarbandType, known: KnownIds, abilityProblems: (grants: readonly AbilityGrant[], where: string) => string[]): string[] {
  const recruits = new Set(type.recruits.map((recruit) => recruit.id));
  return [
    ...(type.recruits.length === 0 ? [`warband ${type.id}: has no fighter types`] : []),
    ...abilityProblems(type.abilities, `warband ${type.id}`),
    ...type.recruits.flatMap((recruit) => {
      const where = `recruit ${type.id}/${recruit.id}`;
      return [
        ...statProblems(recruit.stats, known.stats, where),
        ...gearProblems(recruit.equipment, known, where),
        ...abilityProblems(recruit.abilities, where),
      ];
    }),
    ...type.startingRoster
      .filter((starter) => !recruits.has(starter.recruitId))
      .map((starter) => `warband ${type.id}: starting roster names unknown recruit "${starter.recruitId}"`),
  ];
}

function foeProblems(foe: FoeType, known: KnownIds): string[] {
  const where = `foe ${foe.id}`;
  return [...statProblems(foe.stats, known.stats, where), ...gearProblems(foe.equipment, known, where)];
}

function gearProblems(equipment: readonly string[], known: KnownIds, where: string): string[] {
  return equipment.filter((id) => !known.equipment.has(id)).map((id) => `${where}: unknown equipment "${id}"`);
}

/** Stats must be exactly the ruleset's: none unknown, none missing. */
function statProblems(stats: Stats, known: ReadonlySet<string>, where: string): string[] {
  const ids = Object.keys(stats);
  return [
    ...ids.filter((id) => !known.has(id)).map((id) => `${where}: unknown stat "${id}"`),
    ...[...known].filter((id) => !ids.includes(id)).map((id) => `${where}: missing stat "${id}"`),
  ];
}

/** A weapon has every number the ruleset gives weapons, and no other, and shoots only what there is to shoot. */
function weaponProblems(item: EquipmentDefinition, known: KnownIds): string[] {
  const where = `equipment ${item.id} as a weapon`;
  const missiles: readonly string[] = [...MISSILES, SHOOTS_NOTHING];
  return [...(item.weapon ? statProblems(item.weapon, known.weaponStats, where) : []), ...(item.shoots && !missiles.includes(item.shoots) ? [`${where}: shoots unknown "${item.shoots}"`] : [])];
}

function improvementProblems(improvement: ImprovementDefinition, known: KnownIds, effects: EffectEngine): string[] {
  const where = `improvement ${improvement.id}`;
  const group = improvement.exclusiveGroup;
  return [
    ...(improvement.levels.length === 0 ? [`${where}: has no levels`] : []),
    ...warbandListProblems(improvement.warbands, known, where),
    ...(group !== undefined && !known.groups.has(group) ? [`${where}: unknown exclusive group "${group}"`] : []),
    ...(improvement.prerequisites ?? [])
      .filter((prerequisite) => !known.improvements.has(prerequisite.improvementId))
      .map((prerequisite) => `${where}: unknown prerequisite "${prerequisite.improvementId}"`),
    ...improvement.levels.flatMap((level, index) =>
      level.effects.flatMap((effect) => [
        ...effects.problemsWith(effect).map((problem) => `${where} level ${index + 1}: ${problem}`),
        ...referenceProblems(effect.params, known, `${where} level ${index + 1}`),
      ])
    ),
  ];
}

/** Effect parameters that name a stat, an item or an ability must name a real one. */
function referenceProblems(params: Params, known: KnownIds, where: string): string[] {
  const checks: readonly [string, ReadonlySet<string>, string][] = [
    ["abilityId", known.abilities, "ability"],
    ["statId", known.stats, "stat"],
    ["equipmentId", known.equipment, "equipment"],
  ];
  return checks.flatMap(([param, ids, noun]) => {
    const value = params[param];
    return typeof value === "string" && !ids.has(value) ? [`${where}: unknown ${noun} "${value}"`] : [];
  });
}
