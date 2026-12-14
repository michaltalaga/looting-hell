import type { AbilityGrant, Params } from "../domain/model/abilities";
import type { ImprovementDefinition } from "../domain/model/home";
import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { EffectEngine } from "../domain/rules/effects";
import type { Ruleset } from "../domain/rules/ruleset";

/**
 * Lists every broken reference in a theme: unknown stats, gear, abilities, recruits,
 * improvements or effects. The composition root refuses to start with any.
 */
export function themeProblems(theme: Theme, ruleset: Ruleset, effects: EffectEngine): string[] {
  const known = {
    stats: new Set(ruleset.stats.map((stat) => stat.id)),
    equipment: new Set(theme.equipment.map((item) => item.id)),
    abilities: new Set(theme.abilities.map((ability) => ability.id)),
    improvements: new Set(theme.home.improvements.map((improvement) => improvement.id)),
    groups: new Set((theme.home.exclusiveGroups ?? []).map((group) => group.id)),
  };
  const abilityProblems = (grants: readonly AbilityGrant[], where: string) =>
    grants.filter((grant) => !known.abilities.has(grant.id)).map((grant) => `${where}: unknown ability "${grant.id}"`);
  return [
    ...theme.warbandTypes.flatMap((type) => warbandTypeProblems(type, known, abilityProblems)),
    ...theme.equipment.flatMap((item) => abilityProblems(item.abilities ?? [], `equipment ${item.id}`)),
    ...theme.home.improvements.flatMap((improvement) => improvementProblems(improvement, known, effects)),
  ];
}

interface KnownIds {
  readonly stats: ReadonlySet<string>;
  readonly equipment: ReadonlySet<string>;
  readonly abilities: ReadonlySet<string>;
  readonly improvements: ReadonlySet<string>;
  readonly groups: ReadonlySet<string>;
}

function warbandTypeProblems(
  type: WarbandType,
  known: KnownIds,
  abilityProblems: (grants: readonly AbilityGrant[], where: string) => string[],
): string[] {
  const recruits = new Set(type.recruits.map((recruit) => recruit.id));
  return [
    ...abilityProblems(type.abilities, `warband ${type.id}`),
    ...type.recruits.flatMap((recruit) => {
      const where = `recruit ${type.id}/${recruit.id}`;
      const statIds = Object.keys(recruit.stats);
      return [
        ...statIds.filter((id) => !known.stats.has(id)).map((id) => `${where}: unknown stat "${id}"`),
        ...[...known.stats].filter((id) => !statIds.includes(id)).map((id) => `${where}: missing stat "${id}"`),
        ...recruit.equipment
          .filter((id) => !known.equipment.has(id))
          .map((id) => `${where}: unknown equipment "${id}"`),
        ...abilityProblems(recruit.abilities, where),
      ];
    }),
    ...type.startingRoster
      .filter((starter) => !recruits.has(starter.recruitId))
      .map((starter) => `warband ${type.id}: starting roster names unknown recruit "${starter.recruitId}"`),
  ];
}

function improvementProblems(improvement: ImprovementDefinition, known: KnownIds, effects: EffectEngine): string[] {
  const where = `improvement ${improvement.id}`;
  const group = improvement.exclusiveGroup;
  return [
    ...(improvement.levels.length === 0 ? [`${where}: has no levels`] : []),
    ...(group !== undefined && !known.groups.has(group) ? [`${where}: unknown exclusive group "${group}"`] : []),
    ...(improvement.prerequisites ?? [])
      .filter((prerequisite) => !known.improvements.has(prerequisite.improvementId))
      .map((prerequisite) => `${where}: unknown prerequisite "${prerequisite.improvementId}"`),
    ...improvement.levels.flatMap((level, index) =>
      level.effects.flatMap((effect) => [
        ...effects.problemsWith(effect).map((problem) => `${where} level ${index + 1}: ${problem}`),
        ...referenceProblems(effect.params, known, `${where} level ${index + 1}`),
      ]),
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
