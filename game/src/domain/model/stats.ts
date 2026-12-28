/** A stat's stable name, such as "move". The ruleset defines which stats exist. */
export type StatId = string;

/** A fighter's numbers, keyed by stat id. */
export type Stats = Readonly<Record<StatId, number>>;

export interface StatDefinition {
  readonly id: StatId;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  /** What a player seldom decides by: a card leaves it out. */
  readonly aside?: boolean;
}

/** How much of a change a stat has room for inside its limits. */
export function roomFor(stats: Stats, definition: StatDefinition, delta: number): number {
  const current = stats[definition.id] ?? 0;
  return Math.min(definition.max, Math.max(definition.min, current + delta)) - current;
}

/** Returns new stats with one stat changed by delta, kept inside the stat's limits. */
export function adjustStat(stats: Stats, definition: StatDefinition, delta: number): Stats {
  return { ...stats, [definition.id]: (stats[definition.id] ?? 0) + roomFor(stats, definition, delta) };
}
