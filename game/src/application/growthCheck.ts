import type { NeededThing, Newcomer } from "../domain/model/growth";
import type { Theme } from "../domain/model/theme";

/**
 * What is wrong with how a theme's camp grows: places that hold no more than the one before, newcomers who are nobody, and things they
 * need that nobody could bring them. An improvement that is no more isn't wrong: whoever wants it never turns up.
 */
export function growthProblems(theme: Theme): string[] {
  const plan = theme.home.growth;
  if (!plan) return [];
  const { newcomers, sites } = plan;
  const held = sites.map(({ holds = Number.POSITIVE_INFINITY }) => holds);
  const wanted = newcomers.flatMap(({ needs }) => (needs ? [needs.districtId] : []));
  return [
    ...(held.at(-1) === Number.POSITIVE_INFINITY ? [] : ["growth: the camp needs a last place, which has room for whatever there is"]),
    ...held.flatMap((holds, index) => (index > 0 && holds <= (held[index - 1] ?? 0) ? [`growth: place ${index + 1} has room for no more than the one before it`] : [])),
    ...newcomers.flatMap((newcomer) => newcomerProblems(newcomer, theme)),
    // Only one of them would be found on the raid there.
    ...wanted.filter((id, index) => wanted.indexOf(id) < index).map((id) => `growth: two things are to be had in the district "${id}"`),
  ];
}

function newcomerProblems({ improvementId, villager, needs }: Newcomer, theme: Theme): string[] {
  const where = `growth, whoever wants "${improvementId}"`;
  return [...(theme.clients?.some(({ id }) => id === villager) ? [] : [`${where}: unknown villager "${villager}"`]), ...(needs ? thingProblems(where, needs, theme) : [])];
}

function thingProblems(where: string, { lootId, districtId }: NeededThing, { hell = [], loot }: Theme): string[] {
  const thing = loot.find(({ id }) => id === lootId);
  return [
    ...(thing?.kept && thing.forCamp && thing.carried ? [] : [`${where}: "${lootId}" is no loot for a camp to be carried out of a battle`]),
    ...(hell.some(({ districts }) => districts.some(({ id }) => id === districtId)) ? [] : [`${where}: unknown district "${districtId}"`]),
  ];
}
