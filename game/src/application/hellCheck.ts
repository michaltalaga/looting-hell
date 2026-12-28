import { raidsOf } from "../domain/model/hell";
import type { Theme } from "../domain/model/theme";

/** What is wrong with a theme's hell: raids that can't be told from another mission, districts where nothing goes on, and levels opened by what no band keeps. */
export function hellProblems({ hell = [], missions, loot }: Theme): string[] {
  const ids = [...missions, ...raidsOf(hell)].map(({ id }) => id);
  return [
    ...ids.filter((id, index) => ids.indexOf(id) < index).map((id) => `mission ${id}: there is another one of that id`),
    ...hell.flatMap(({ districts }) => districts.filter(({ raids }) => raids.length === 0).map(({ id }) => `district ${id}: nothing goes on there`)),
    ...hell.flatMap(({ id, barrier }) => (barrier?.lootId && !loot.some((one) => one.id === barrier.lootId && one.kept) ? [`level ${id}: is opened by "${barrier.lootId}", which is no loot that a band keeps`] : [])),
  ];
}
