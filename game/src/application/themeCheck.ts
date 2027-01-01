import { ABILITY_COST_KINDS } from "../domain/model/abilities";
import type { AbilityDefinition, AbilityGrant, Params } from "../domain/model/abilities";
import type { TraitKind } from "../domain/battle/ports/traitKind";
import type { EquipmentDefinition } from "../domain/model/equipment";
import { MISSILES, SHOOTS_NOTHING } from "../domain/model/missile";
import { findProblems } from "../domain/model/find";
import type { FoeType } from "../domain/model/foe";
import type { ImprovementDefinition } from "../domain/model/home";
import type { Household, TerrainType } from "../domain/model/battlefield";
import type { LootDefinition } from "../domain/model/loot";
import type { MissionDefinition } from "../domain/model/mission";
import type { MixUp } from "../domain/model/mixUp";
import { guardCount, keepsakeWonBy } from "../domain/model/mission";
import type { Stats } from "../domain/model/stats";
import type { Theme } from "../domain/model/theme";
import { everyMissionOf } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { EffectEngine } from "../domain/rules/effects";
import type { Ruleset } from "../domain/rules/ruleset";
import { drolleryProblems } from "./drolleries/drolleryCheck";
import { OCCASIONS } from "./drolleries/occasions";
import { epitaphProblems } from "./epitaphCheck";
import { growthProblems } from "./growthCheck";
import { hellProblems } from "./hellCheck";
import { permitProblems } from "./permitCheck";

/**
 * Lists every broken reference in a theme: unknown stats, gear, abilities, recruits, improvements, effects,
 * loot, foes, battlefields or warband types, levels of hell that nothing opens, drolleries that never turn up, deaths with nothing to write on a grave, what a stray dog brings by no errand, warbands without fighter types, weapons and armour without their numbers, and costs the game doesn't know. The composition root
 * refuses to start with any.
 */
export function themeProblems(theme: Theme, ruleset: Ruleset, effects: EffectEngine): string[] {
  const known = {
    stats: new Set(ruleset.stats.map((stat) => stat.id)),
    weaponStats: new Set(ruleset.weaponStats.map((stat) => stat.id)),
    armourStats: new Set(ruleset.armourStats.map((stat) => stat.id)),
    equipment: new Set(theme.equipment.map((item) => item.id)),
    abilities: new Set(theme.abilities.map((ability) => ability.id)),
    improvements: new Set(theme.home.improvements.map((improvement) => improvement.id)),
    groups: new Set((theme.home.exclusiveGroups ?? []).map((group) => group.id)),
    warbands: new Set(theme.warbandTypes.map((type) => type.id)),
    loot: new Set(theme.loot.map((loot) => loot.id)),
    foes: new Set(theme.foes.map((foe) => foe.id)),
    missions: new Set(theme.missions.map(({ id }) => id)),
    drolleries: new Set(theme.drolleries?.map(({ id }) => id)),
    clients: new Set(theme.clients?.map(({ id }) => id)),
    terrains: new Set((theme.battlefield?.terrains ?? []).map((terrain) => terrain.id)),
    sizes: new Set((theme.battlefield?.sizes ?? []).map((size) => size.id)),
    props: new Set((theme.battlefield?.props ?? []).map((prop) => prop.id)),
  };
  const abilityProblems = (grants: readonly AbilityGrant[], where: string) => grants.filter((grant) => !known.abilities.has(grant.id)).map((grant) => `${where}: unknown ability "${grant.id}"`);
  return [
    ...theme.warbandTypes.flatMap((type) => warbandTypeProblems(type, known, abilityProblems)),
    ...theme.warbandTypes.flatMap((type) => startingBuildingProblems(type, theme)),
    ...theme.equipment.flatMap((item) => [...abilityProblems(item.abilities ?? [], `equipment ${item.id}`), ...weaponProblems(item, known), ...armourProblems(item, known)]),
    ...theme.abilities.flatMap((ability) => [...costProblems(ability), ...traitProblems(ability, ruleset.traits, known)]),
    ...theme.home.improvements.flatMap((improvement) => improvementProblems(improvement, known, effects)),
    ...theme.home.improvements.flatMap((improvement) => prerequisiteReachProblems(improvement, theme)),
    ...theme.foes.flatMap((foe) => foeProblems(foe, known)),
    ...everyMissionOf(theme).flatMap((mission) => [...missionProblems(mission, known), ...(mission === theme.opening ? [] : offerProblems(mission)), ...postProblems(mission, theme.battlefield?.terrains ?? []), ...barrierProblems(mission, theme.battlefield?.terrains ?? []), ...keepsakeProblems(mission, theme.loot), ...hoardProblems(`mission ${mission.id}`, mission.hoard, theme.loot)]),
    ...growthProblems(theme),
    ...hellProblems(theme),
    ...permitProblems(theme),
    ...drolleryProblems(theme.drolleries ?? [], OCCASIONS),
    ...(theme.epitaphs ? epitaphProblems(theme.epitaphs, ruleset.deaths) : []),
    ...(theme.mixUp ? mixUpProblems(theme.mixUp, known) : []),
    ...findProblems(theme.finds ?? [], new Set(theme.drolleries?.map(({ id }) => id))),
    ...theme.loot.flatMap((loot) => lootProblems(loot, known)),
    ...(theme.pack && !known.props.has(theme.pack) ? [`unknown prop "${theme.pack}" to carry small loot in`] : []),
    ...(theme.battlefield?.props ?? []).flatMap((prop) => hoardProblems(`prop ${prop.id}`, prop.household, theme.loot)),
  ];
}

function lootProblems({ id, kind, price, kept, carried }: LootDefinition, known: KnownIds): string[] {
  return [
    ...(kind === "item" && !kept && !(price && price > 0) ? [`loot ${id}: an item with no price to sell at`] : []),
    ...(carried && !known.props.has(carried.prop) ? [`loot ${id}: unknown prop "${carried.prop}" to be carried as`] : []),
  ];
}

/** What lies in a house, or by a mission's guards, must be a loot that can be carried out, and no relic, as those are won only by missions of their own. */
function hoardProblems(where: string, hoard: Household | undefined, loot: readonly LootDefinition[]): string[] {
  if (!hoard) return [];
  const { count, goods } = hoard;
  return [
    ...(goods.length === 0 && count.max > 0 ? [`${where}: has things in it, but none to choose from`] : []),
    ...(count.min > count.max ? [`${where}: has from ${count.min} things in it up to less, ${count.max}`] : []),
    ...goods.filter((good) => !loot.some((one) => one.id === good.loot && one.carried && !one.kept)).map((good) => `${where}: "${good.loot}" in it is no loot that can be carried out`),
  ];
}

/** Whoever may lie in a fighter's bed must be a foe there is, and whoever speaks of it somebody of the camp. */
function mixUpProblems({ foes, sayings }: MixUp, known: KnownIds): string[] {
  return [
    ...foes.filter((id) => !known.foes.has(id)).map((id) => `mix-up: unknown foe "${id}"`),
    ...Object.keys(sayings).filter((id) => !known.clients.has(id)).map((id) => `mix-up: unknown villager "${id}" to speak of it`),
  ];
}

/** A mission for something that the band keeps, such as a relic, is about that and pays nothing else: the thing that is carried out of it is what the band then has. */
function keepsakeProblems(mission: MissionDefinition, loot: readonly LootDefinition[]): string[] {
  const { id, objective, reward } = mission;
  const keepsake = keepsakeWonBy(mission, loot);
  if (!keepsake) return [];
  return [
    ...(objective?.type === "bring" && objective.propId === keepsake.carried?.prop ? [] : [`mission ${id}: is for "${keepsake.id}", which isn't what is to be brought out of it`]),
    ...(reward.length > 1 ? [`mission ${id}: is for "${keepsake.id}", and pays something else besides`] : []),
  ];
}

/** An ability's cost must be one the game knows, and a cooldown must last at least a turn. */
function costProblems(ability: AbilityDefinition): string[] {
  const cost = ability.cost;
  if (!cost) return [];
  if (!ABILITY_COST_KINDS.includes(cost.kind)) return [`ability ${ability.id}: unknown cost "${cost.kind}"`];
  return cost.kind === "cooldown" && !(cost.turns >= 1) ? [`ability ${ability.id}: a cooldown must last at least one turn`] : [];
}

/** What an ability does in battle must be something the game knows how to do, with weapons it has, and say all its numbers. */
function traitProblems({ id, trait }: AbilityDefinition, kinds: readonly TraitKind[], known: KnownIds): string[] {
  if (!trait) return [];
  const kind = kinds.find((candidate) => candidate.id === trait.kind);
  if (!kind) return [`ability ${id}: unknown kind of trait "${trait.kind}"`];
  return [
    ...gearProblems(trait.with ?? [], known, `ability ${id}`),
    ...(kind.numbers ?? []).filter((name) => typeof trait.params?.[name] !== "number").map((name) => `ability ${id}: doesn't say its "${name}"`),
  ];
}

interface KnownIds {
  readonly stats: ReadonlySet<string>;
  readonly weaponStats: ReadonlySet<string>;
  readonly armourStats: ReadonlySet<string>;
  readonly equipment: ReadonlySet<string>;
  readonly abilities: ReadonlySet<string>;
  readonly improvements: ReadonlySet<string>;
  readonly groups: ReadonlySet<string>;
  readonly warbands: ReadonlySet<string>;
  readonly loot: ReadonlySet<string>;
  readonly foes: ReadonlySet<string>;
  readonly missions: ReadonlySet<string>;
  readonly drolleries: ReadonlySet<string>;
  readonly clients: ReadonlySet<string>;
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
    ...(mission.after ?? []).filter((id) => !known.missions.has(id)).map((id) => `${where}: comes after an unknown mission "${id}"`),
    ...(mission.drollery === undefined || known.drolleries.has(mission.drollery) ? [] : [`${where}: is a part of an unknown drollery "${mission.drollery}"`]),
    ...objectiveProblems(mission, known, where),
    ...(mission.client === undefined || known.clients.has(mission.client) ? [] : [`${where}: unknown client "${mission.client}"`]),
    ...mission.reward.flatMap((line) => [
      ...(known.loot.has(line.lootId) ? [] : [`${where}: unknown loot "${line.lootId}"`]),
      ...(line.min > line.max ? [`${where}: pays "${line.lootId}" from ${line.min} up to less, ${line.max}`] : []),
    ]),
  ];
}

function objectiveProblems({ objective, guards }: MissionDefinition, known: KnownIds, where: string): string[] {
  if (objective && !["bring", "break", "kill"].includes(objective.type)) return [`${where}: "${objective.type}" is nothing a mission can be about`];
  if (objective?.type === "bring" && !known.props.has(objective.propId)) return [`${where}: unknown prop "${objective.propId}" to carry out`];
  if (objective?.type === "bring" && objective.restsOn !== undefined && !known.props.has(objective.restsOn)) return [`${where}: unknown prop "${objective.restsOn}" for that to rest on`];
  if (objective?.type === "break" && !known.props.has(objective.propId)) return [`${where}: unknown prop "${objective.propId}" to break down`];
  if (objective?.type === "break" && !(objective.holds > 0)) return [`${where}: ${objective.name} gives way before anybody has struck it`];
  if (objective?.type === "kill" && !guards.groups.some(({ foe }) => foe === objective.foe)) return [`${where}: nobody of the kind "${objective.foe}", who is to be killed, is among the guards`];
  return [];
}

/** Whatever a band is offered has to be worth going for, as one of their own whom they bring home is, and what it is about, somebody has to want, and pay for. */
function offerProblems({ id, objective, client, reward, hoard, rescue }: MissionDefinition): string[] {
  return [
    ...(reward.length === 0 && !hoard && !rescue ? [`mission ${id}: pays nothing`] : []),
    ...(objective && client === undefined ? [`mission ${id}: nobody has it done, so nobody would pay for it`] : []),
  ];
}

/** A battlefield with posts for its guards needs one for each of them, but for those behind what is to be broken down, in whichever way they are set out: whoever has none stays out of the fight. */
function postProblems({ id, terrains = [], guards }: MissionDefinition, known: readonly TerrainType[]): string[] {
  const count = guardCount({ ...guards, groups: guards.groups.filter(({ behindUntil }) => behindUntil === undefined) });
  const least = ({ fixed }: TerrainType) => Math.min(...(fixed?.watches ?? []).map((groups) => groups.reduce((total, { posts }) => total + posts.length, 0)));
  return known.filter((terrain) => terrains.includes(terrain.id) && least(terrain) < count).map((terrain) => `mission ${id}: has ${count} guards, and "${terrain.id}" posts for no more than ${least(terrain)}`);
}

/** What is to be broken down has to stand on every battlefield of its mission, with the door that those behind it come out of, and that is sure only where it has a place of its own there. */
function barrierProblems({ id, terrains = [], objective, guards }: MissionDefinition, known: readonly TerrainType[]): string[] {
  const areBehind = guards.groups.some(({ behindUntil }) => behindUntil !== undefined);
  if (objective?.type !== "break") return areBehind ? [`mission ${id}: has guards behind what is to be broken down, and nothing is`] : [];
  const { propId, name, door } = objective;
  const lacks = ({ fixed }: TerrainType) => [propId, ...(door ? [door.in, door.propId] : [])].filter((needed) => !fixed?.landmarks.some(({ prop }) => prop === needed));
  return [
    ...(areBehind && !door ? [`mission ${id}: has guards behind ${name}, and no door in it for them`] : []),
    ...(terrains.length === 0 ? [`mission ${id}: says no battlefield where ${name} stands`] : []),
    ...known.filter((terrain) => terrains.includes(terrain.id)).flatMap((terrain) => lacks(terrain).map((prop) => `mission ${id}: "${terrain.id}" has no "${prop}" to break down`)),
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

/** Armour has every number the ruleset gives armour, and no other. */
const armourProblems = ({ id, armour }: EquipmentDefinition, known: KnownIds): string[] => (armour ? statProblems(armour, known.armourStats, `equipment ${id} as armour`) : []);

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
