import type { BarrierKind } from "../battle/barrier";
import type { PrizeKind } from "../battle/prize";
import type { Household } from "./battlefield";
import type { LootDefinition } from "./loot";
import { isRelic } from "./loot";
import { named } from "./patient";

/** Guards of one kind on a mission: the theme's foe they are, by id, and how many stand there. */
export interface GuardGroup {
  readonly foe: string;
  readonly count: number;
  /** The permit they ask for, by id: a band that has it they let pass, and fight nobody of it. */
  readonly asksFor?: string;
  /** They are behind what the band has come to break down, and come out of the door in it, one after another, once it has lost this share of what it holds; none: they stand before it from the start. */
  readonly behindUntil?: number;
}

/** Who guards a mission's prize: a name a rough word from the road gives, and the groups a scout counts. */
export interface MissionGuards {
  readonly name: string;
  /** The prop that the first of them stand before and never leave, by id, such as a gate; none: they keep watch anywhere. */
  readonly before?: string;
  readonly groups: readonly GuardGroup[];
}

/** One thing a mission pays on success: so much of a loot, rolled between its least and most. */
export interface RewardLine {
  readonly lootId: string;
  readonly min: number;
  readonly max: number;
}

/** What a special mission is done for, and its reward promised: something is brought home, something that stands in the way is broken down, or one of the guards is killed. */
export type MissionObjective = ({ readonly type: "bring" } & PrizeKind) | ({ readonly type: "break" } & BarrierKind) | {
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
  /** Nobody is paid for it, nor are the buildings kept: it was fought before there was a camp to keep, for the band's own sake. */
  readonly unpaid?: boolean;
  /** Whoever of the band falls there is fit to fight again right after it: nobody dies of it, and nobody is laid up. */
  readonly fallenRecover?: boolean;
  readonly guards: MissionGuards;
  /** What the warband goes there for. None: only beating the guards wins the battle, and the reward. */
  readonly objective?: MissionObjective;
  /** Whoever has it done, by id: they wait for what it is about, and pay for it. */
  readonly client?: string;
  readonly reward: readonly RewardLine[];
  /** Whether it is to bring home a fighter who was put to bed in hell by mistake: on offer only while one lies there, and each time one does. `PATIENT` in its texts stands for their name. */
  readonly rescue?: boolean;
  /** What the guards have by them to be carried out, beside what lies in houses; none: nothing. */
  readonly hoard?: Household;
  /** The houses there hold nothing to be carried off, whoever lives in them, as where the fight itself is all there is to it. */
  readonly emptyHouses?: boolean;
  /** What is the band's once it has won, in a few words, where nothing is brought home from there to show for it. */
  readonly won?: string;
  /** The warband types offered it, by id; none listed means every warband is. */
  readonly warbands?: readonly string[];
  /** The missions that have to be done before anybody asks for it, by id; none: it is offered from the start. */
  readonly after?: readonly string[];
  /** The drollery it is a part of, by id: it is offered only while there is any of that. */
  readonly drollery?: string;
}

/** Whether warbands of this type are ever offered a mission. */
export const isForWarband = ({ warbands }: Pick<MissionDefinition, "warbands">, warbandTypeId: string): boolean => !warbands || warbands.includes(warbandTypeId);

/** What a mission is done for that the band keeps for good, such as a relic, and is never paid for; none of one that pays in what is spent or sold. */
export function keepsakeWonBy({ reward }: Pick<MissionDefinition, "reward">, loot: readonly LootDefinition[]): LootDefinition | undefined {
  return loot.find(({ id, kept }) => kept && reward.some(({ lootId }) => lootId === id));
}

/** The relic a mission is done for; none of any other. */
export function relicWonBy(mission: Pick<MissionDefinition, "reward">, loot: readonly LootDefinition[]): LootDefinition | undefined {
  const keepsake = keepsakeWonBy(mission, loot);
  return keepsake && isRelic(keepsake) ? keepsake : undefined;
}

/** What whoever had a mission done is handed as it is brought home, by the prop it is; none where they wanted somebody dead, or back, who comes home with the band on their own feet. */
export const handedToClient = ({ objective, rescue }: Pick<MissionDefinition, "objective" | "rescue">): string | null => (objective?.type === "bring" && !rescue ? objective.propId : null);

/** What of that is theirs from then on, not the band's, as a relic is. */
export const keptByClient = (mission: MissionDefinition, loot: readonly LootDefinition[]): string | null => (relicWonBy(mission, loot) ? null : handedToClient(mission));

/** The mission with this patient's name in its texts. */
export function aboutPatient(mission: MissionDefinition, name: string): MissionDefinition {
  const { objective } = mission;
  return { ...mission, description: named(mission.description, name), ...(objective ? { objective: { ...objective, name: named(objective.name, name) } } : {}) };
}

/** How many guards there are of each kind, wherever they are and whenever they come: one line for a kind, in the order the mission names them. */
export function guardKinds({ groups }: Pick<MissionGuards, "groups">): readonly Pick<GuardGroup, "foe" | "count">[] {
  const counts = new Map<string, number>();
  for (const { foe, count } of groups) counts.set(foe, (counts.get(foe) ?? 0) + count);
  return [...counts].map(([foe, count]) => ({ foe, count }));
}

export function guardCount(guards: MissionGuards): number {
  return guards.groups.reduce((total, group) => total + group.count, 0);
}
