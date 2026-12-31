import type { Warband } from "./warband";

/** For how many battles in a row nobody of a band has died: up to now, and at the best. */
export interface DeathlessRun {
  readonly now: number;
  readonly best: number;
}

/** Counted from the battles its dead fell in; whoever died otherwise breaks no run. */
export function deathlessRun({ battlesPlayed, dead = [] }: Pick<Warband, "battlesPlayed" | "dead">): DeathlessRun {
  const deadly = [...new Set(dead.flatMap(({ fellIn }) => fellIn?.battle ?? []))].toSorted((one, other) => one - other);
  const runs = [...deadly, battlesPlayed + 1].map((battle, index, all) => battle - (all[index - 1] ?? 0) - 1);
  return { now: runs.at(-1) ?? 0, best: Math.max(...runs) };
}
