import type { PrizeKind } from "../battle/prize";
import type { Household } from "./battlefield";
import type { LootDefinition } from "./loot";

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

/** What the reward of a special mission is promised for, and paid only once it is done: something is brought home, or one of the guards is killed. */
export type MissionObjective = ({ readonly type: "bring" } & PrizeKind) | {
  readonly type: "kill";
  /** The kind of guard; of several, the first. */
  readonly foe: string;
  /** What they are called, with an article, as it stands within a sentence. */
  readonly name: string;
  /** What is said as they are dead and others still stand; that those may keep the field where it doesn't say. */
  readonly thenOthers?: string;
};

/** Somewhere a warband can go to fight: a special mission, which pays on success, or a raid into hell, which brings what is carried out. Content, as data. */
export interface MissionDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** The kinds of battlefield it is fought on, by id, one of them each time; none listed means any. */
  readonly terrains?: readonly string[];
  /** How large the battlefield is, by a size's id; as small as its kind is by itself where it doesn't say. */
  readonly size?: string;
  /** Why things are there as they are, told as the battle opens; none: only the name is. */
  readonly premise?: string;
  /** Nothing comes of losing it, or of leaving it: the same team begins it again, until it is won. */
  readonly untilWon?: boolean;
  readonly guards: MissionGuards;
  /** What the warband goes there for. None: only beating the guards wins the battle, and the reward. */
  readonly objective?: MissionObjective;
  /** Whoever has it done, by id: they wait for what it is about, and pay for it. */
  readonly client?: string;
  readonly reward: readonly RewardLine[];
  /** What the guards have by them to be carried out, beside what lies in houses; none: nothing. */
  readonly hoard?: Household;
  /** The houses there hold nothing to be carried off, whoever lives in them, as where the fight itself is all there is to it. */
  readonly emptyHouses?: boolean;
  /** What is the band's once it has won, in a few words, where nothing is brought home from there to show for it. */
  readonly won?: string;
  /** The warband types offered it, by id; none listed means every warband is. */
  readonly warbands?: readonly string[];
}

/** What a mission is done for that the band keeps for good, such as a relic, and is never paid for; none of one that pays in what is spent or sold. */
export function relicWonBy({ reward }: Pick<MissionDefinition, "reward">, loot: readonly LootDefinition[]): LootDefinition | undefined {
  return loot.find(({ id, kept }) => kept && reward.some(({ lootId }) => lootId === id));
}

export function guardCount(guards: MissionGuards): number {
  return guards.groups.reduce((total, group) => total + group.count, 0);
}
