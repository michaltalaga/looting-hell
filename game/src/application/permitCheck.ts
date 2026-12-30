import { partsOf } from "../domain/model/permit";
import type { Theme } from "../domain/model/theme";

/** What is wrong with a theme's permits: one that is made of nothing, papers of one that there isn't, and guards who ask for one. */
export function permitProblems({ permits = [], loot, missions }: Pick<Theme, "permits" | "loot" | "missions">): string[] {
  const known = new Set(permits.map(({ id }) => id));
  return [
    ...permits.filter(({ id }) => partsOf(id, loot).length === 0).map(({ id }) => `permit ${id}: is made of nothing`),
    ...loot.flatMap(({ id, permit, kept }) => (permit ? [...(known.has(permit.id) ? [] : [`loot ${id}: is of an unknown permit "${permit.id}"`]), ...(kept ? [] : [`loot ${id}: is of a permit, but isn't kept`])] : [])),
    ...missions.flatMap(({ id, guards }) => guards.groups.flatMap(({ asksFor }) => (asksFor === undefined || known.has(asksFor) ? [] : [`mission ${id}: a guard asks for an unknown permit "${asksFor}"`]))),
  ];
}
