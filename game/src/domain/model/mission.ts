import type { PrizeKind } from "../battle/prize";

/** Guards of one kind on a mission: the theme's foe they are, by id, and how many stand there. */
export interface GuardGroup {
  readonly foe: string;
  readonly count: number;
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
  /** The kinds of battlefield it is fought on, by id, one of them each time; none listed means any. */
  readonly terrains?: readonly string[];
  /** How large the battlefield is, by a size's id; as small as its kind is by itself where it doesn't say. */
  readonly size?: string;
  readonly guards: MissionGuards;
  /** What the warband goes there for: a thing the guards watch over, which wins the battle once it is carried out. None: only beating the guards does. */
  readonly prize?: PrizeKind;
  readonly reward: readonly RewardLine[];
  /** The warband types offered it, by id; none listed means every warband is. */
  readonly warbands?: readonly string[];
}

export function guardCount(guards: MissionGuards): number {
  return guards.groups.reduce((total, group) => total + group.count, 0);
}
