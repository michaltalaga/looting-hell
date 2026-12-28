import type { MissionDefinition } from "../../src/domain/model/mission.ts";
import { relicWonBy } from "../../src/domain/model/mission.ts";
import { raidsOf } from "../../src/domain/model/hell.ts";
import type { Seat } from "./seat.ts";

/**
 * What it is worth in gold to win a mission that pays none, for where it leads: a relic opens a way further down into hell, and
 * whatever the raids there bring more than the best the band can do now is gained on every mission the player thinks ahead.
 * `more`: how much more gold the best of these raids brings than that; less than nothing where they bring less.
 */
export function leadsTo(mission: MissionDefinition, { context, style }: Pick<Seat, "context" | "style">, more: (raids: readonly MissionDefinition[]) => number): number {
  const { hell = [], loot } = context.theme;
  const relic = relicWonBy(mission, loot);
  const raids = raidsOf(hell.filter(({ barrier }) => relic && barrier?.lootId === relic.id));
  return raids.length > 0 ? Math.max(0, more(raids)) * style.patience : 0;
}
