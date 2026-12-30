/** A stat's stable name, such as "move". The ruleset defines which stats exist. */
export type StatId = string;

/** A fighter's numbers, keyed by stat id. */
export type Stats = Readonly<Record<StatId, number>>;

export interface StatDefinition {
  readonly id: StatId;
  readonly label: string;
  /** What it is for, in a few words after its name. */
  readonly about?: string;
  readonly min: number;
  readonly max: number;
  /** What it is counted in, such as "m"; without it, it is a bare number. */
  readonly unit?: string;
  /** The least two values of it differ by; 1 unless said otherwise. */
  readonly step?: number;
  /** The stat that says how high this one goes, where the two are told together, as a range such as "9–15". */
  readonly upTo?: StatId;
  /** The value that is nothing to tell a player of: a card leaves it out. */
  readonly usual?: number;
  /** What a player seldom decides by, or is told of beside another: a card leaves it out. */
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

/** All of these taken together, stat by stat. */
export function sumOfStats(all: readonly Stats[]): Stats {
  return all.flatMap((stats) => Object.entries(stats)).reduce<Stats>((sum, [id, value]) => ({ ...sum, [id]: (sum[id] ?? 0) + value }), {});
}
