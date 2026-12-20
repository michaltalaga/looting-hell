import type { Stats } from "./stats";

/** Guards of one kind on a mission: how many stand there, and each one's numbers. */
export interface GuardGroup {
  readonly name: string;
  readonly count: number;
  readonly stats: Stats;
}

/** Who guards a mission's prize: a name a rough word from the road gives, and the groups a scout counts. */
export interface MissionGuards {
  readonly name: string;
  readonly groups: readonly GuardGroup[];
}

/** One thing a mission pays on success: so much of a loot, rolled between its least and most. */
export interface RewardLine {
  readonly lootId: string;
  readonly min: number;
  readonly max: number;
}

/** A job a warband can go on: what it pays and who stands in the way. Content, as data. */
export interface MissionDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly guards: MissionGuards;
  readonly reward: readonly RewardLine[];
  /** The warband types offered it, by id; none listed means every warband is. */
  readonly warbands?: readonly string[];
}

export function guardCount(guards: MissionGuards): number {
  return guards.groups.reduce((total, group) => total + group.count, 0);
}
