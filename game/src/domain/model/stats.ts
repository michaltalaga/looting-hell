/** A stat's stable name, such as "move". The ruleset defines which stats exist. */
export type StatId = string;

/** A fighter's numbers, keyed by stat id. */
export type Stats = Readonly<Record<StatId, number>>;

export interface StatDefinition {
  readonly id: StatId;
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

/** Returns new stats with one stat changed by delta, kept inside the stat's limits. */
export function adjustStat(stats: Stats, definition: StatDefinition, delta: number): Stats {
  const current = stats[definition.id] ?? 0;
  const next = Math.min(definition.max, Math.max(definition.min, current + delta));
  return { ...stats, [definition.id]: next };
}
