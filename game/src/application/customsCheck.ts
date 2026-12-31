import type { Theme } from "../domain/model/theme";

/** What is wrong with a theme's customs: nobody at the desk, or nothing they turn up as. */
export function customsProblems({ customs, clients = [], drolleries = [] }: Pick<Theme, "customs" | "clients" | "drolleries">): string[] {
  if (!customs) return [];
  const { officer, drollery } = customs;
  return [
    ...(clients.some(({ id }) => id === officer) ? [] : [`customs: unknown officer "${officer}"`]),
    ...(drolleries.some(({ id }) => id === drollery) ? [] : [`customs: unknown drollery "${drollery}"`]),
  ];
}
