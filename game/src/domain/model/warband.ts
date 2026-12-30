import type { AbilityGrant } from "./abilities";
import type { Death } from "./death";
import type { Fighter } from "./fighter";
import type { FighterKind } from "./fighterKind";
import type { StartingImprovement } from "./home";
import type { LootDefinition, StashedItem } from "./loot";
import { isRelic } from "./loot";
import type { Stats } from "./stats";

/** What a fighter is paid for each mission: a little for staying in camp, more for going. */
export interface Wage {
  readonly camp: number;
  readonly mission: number;
}

/** A kind of fighter a warband type can field: its starting numbers, gear and price. */
export interface RecruitType extends FighterKind {
  readonly cost: number;
  readonly stats: Stats;
  readonly equipment: readonly string[];
  readonly abilities: readonly AbilityGrant[];
  /** False for whoever can't be hired in the camp, as a band only starts with them: its leader, and people there is but one of. */
  readonly hireable: boolean;
  /** Whether it leads the band. */
  readonly leads?: boolean;
  /** Its pay; without one, the theme's usual wage. */
  readonly wage?: Wage;
}

export interface StartingFighter {
  readonly recruitId: string;
  readonly name: string;
}

/** A warband type is a provider of fighters, gear and warband-wide abilities. */
export interface WarbandType {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  /** Where in its camp it gathers, by the gathering place's id, such as a street or a tavern; without one, where bands usually do. */
  readonly gathersAt?: string;
  readonly recruits: readonly RecruitType[];
  readonly startingRoster: readonly StartingFighter[];
  /** How many fighters the band may keep before its buildings add places: more for a horde, fewer for an elite. */
  readonly baseCapacity: number;
  /** What it starts with in its coffer; without it, the theme's starting funds. */
  readonly startingFunds?: number;
  /** The buildings its camp starts with. */
  readonly startingBuildings?: readonly StartingImprovement[];
  readonly abilities: readonly AbilityGrant[];
  /** Names given to new hires, in order. */
  readonly namePool: readonly string[];
}

/** The battle one of the dead fell in. */
export interface FellIn {
  /** The band's how manieth it was. */
  readonly battle: number;
  /** For what mission. */
  readonly missionId: string | null;
  /** How they died there; not known of one who died before that was noted. */
  readonly death?: Death;
}

/** A fighter as they were when they died, and the battle they fell in; none for one who didn't fall in battle. */
export interface DeadFighter extends Fighter {
  readonly fellIn?: FellIn;
}

export interface Warband {
  readonly id: string;
  readonly name: string;
  readonly typeId: string;
  readonly fighters: readonly Fighter[];
  /** Those of the band who died, in that order, as they were then; a band saved before its dead were remembered has none. */
  readonly dead?: readonly DeadFighter[];
  /** What it keeps for good, such as relics. */
  readonly stash: readonly StashedItem[];
  readonly battlesPlayed: number;
  /** The missions it did all that was asked on, by id, raids into hell among them; a band saved before that was remembered has none. */
  readonly missionsDone?: readonly string[];
  /** The levels of hell it has opened the way down to, by id; none before the first, or in a band saved before ways were opened. */
  readonly waysOpened?: readonly string[];
  /** Next number used to make a unique fighter id. */
  readonly nextSerial: number;
}

export function findFighter(warband: Warband, fighterId: string): Fighter | undefined {
  return warband.fighters.find((fighter) => fighter.id === fighterId);
}

export function findDead({ dead = [] }: Warband, fighterId: string): DeadFighter | undefined {
  return dead.find((fighter) => fighter.id === fighterId);
}

/** Whoever of the band lies in a bed in hell while one of the enemy lies in theirs; nobody while all are where they belong. */
export function swappedIn({ fighters }: Pick<Warband, "fighters">): Fighter | undefined {
  return fighters.find(({ swappedFor }) => swappedFor !== undefined);
}

/** The band with one of its fighters among its dead. */
export function died(warband: Warband, fighterId: string): Warband {
  const fighter = findFighter(warband, fighterId);
  if (!fighter) return warband;
  // Whoever lay in their bed is not the one who is buried.
  const { swappedFor: _gone, ...fallen } = fighter;
  return { ...warband, fighters: warband.fighters.filter((other) => other !== fighter), dead: [...(warband.dead ?? []), fallen] };
}

/** The band with one of its dead alive again, the last in its ranks. */
export function raised(warband: Warband, fighterId: string): Warband {
  const buried = findDead(warband, fighterId);
  if (!buried) return warband;
  const { fellIn: _noMore, ...risen } = buried;
  return { ...warband, fighters: [...warband.fighters, risen], dead: (warband.dead ?? []).filter((fighter) => fighter !== buried) };
}

/** What a battle left a band with: what it was fought for and whether that is done, and who died in it, by id, and how, where that is known. */
export interface BattleBehind {
  readonly missionId?: string | null;
  readonly fallen: ReadonlyMap<string, Death | undefined>;
  readonly isDone: boolean;
}

/** The band after one more battle, in which these of its dead fell. */
export function fought(warband: Warband, { missionId = null, fallen, isDone }: BattleBehind): Warband {
  const battle = warband.battlesPlayed + 1;
  const dead = warband.dead?.map((fighter) => {
    const death = fallen.get(fighter.id);
    return fallen.has(fighter.id) ? { ...fighter, fellIn: { battle, missionId, ...(death && { death }) } } : fighter;
  });
  const home = { ...warband, battlesPlayed: battle, ...(dead ? { dead } : {}) };
  return isDone && missionId !== null ? havingDone(home, missionId) : home;
}

/** Whether the band has done all that was asked on a mission. */
export function hasDone({ missionsDone = [] }: Pick<Warband, "missionsDone">, missionId: string): boolean {
  return missionsDone.includes(missionId);
}

/** The band with a mission among those it has done. */
export function havingDone(warband: Warband, missionId: string): Warband {
  return hasDone(warband, missionId) ? warband : { ...warband, missionsDone: [...(warband.missionsDone ?? []), missionId] };
}

/** The band as if it had never done a mission. */
export function notHavingDone(warband: Warband, missionId: string): Warband {
  return hasDone(warband, missionId) ? { ...warband, missionsDone: (warband.missionsDone ?? []).filter((done) => done !== missionId) } : warband;
}

/** The band with a new fighter in it; the next one gets the next number. */
export function joinedBy(warband: Warband, fighter: Fighter): Warband {
  return { ...warband, fighters: [...warband.fighters, fighter], nextSerial: warband.nextSerial + 1 };
}

/** Whether the band keeps one of these. */
export function keeps({ stash }: Pick<Warband, "stash">, lootId: string): boolean {
  return stash.some((item) => item.lootId === lootId && item.amount > 0);
}

/** The relics a band keeps, one by one, in the order they came in. */
export function relicsOf({ stash }: Pick<Warband, "stash">, loot: readonly LootDefinition[]): readonly string[] {
  return stash.filter(({ lootId }) => loot.some((one) => one.id === lootId && isRelic(one))).flatMap(({ lootId, amount }) => Array.from({ length: amount }, () => lootId));
}

/** The band with so many more of something that it keeps. */
export function stashed(warband: Warband, { lootId, amount }: StashedItem): Warband {
  const had = warband.stash.find((item) => item.lootId === lootId);
  if (!had) return { ...warband, stash: [...warband.stash, { lootId, amount }] };
  return { ...warband, stash: warband.stash.map((item) => (item === had ? { lootId, amount: had.amount + amount } : item)) };
}

/** The band with so many less of something that it keeps: once none is left, it is gone from what it has. */
export function unstashed(warband: Warband, { lootId, amount }: StashedItem): Warband {
  return { ...warband, stash: warband.stash.map((item) => (item.lootId === lootId ? { lootId, amount: item.amount - amount } : item)).filter((item) => item.amount > 0) };
}

/** The type of fighter that leads a warband of this type; none for a band without leaders. */
export function leaderTypeOf(type: WarbandType): RecruitType | undefined {
  return type.recruits.find((recruit) => recruit.leads);
}

/** The type a fighter counts as in the band: their own, or the leader's whose place they took. */
export function roleOf(type: WarbandType, fighter: Pick<Fighter, "recruitId" | "leadsAs">): RecruitType | undefined {
  return findRecruit(type, fighter.leadsAs ?? fighter.recruitId);
}

/** Whether a fighter leads the band: from its start, or having taken over since. */
export function leads(type: WarbandType, fighter: Pick<Fighter, "recruitId" | "leadsAs">): boolean {
  return roleOf(type, fighter)?.leads === true;
}

export function findRecruit(type: WarbandType, recruitId: string): RecruitType | undefined {
  return type.recruits.find((recruit) => recruit.id === recruitId);
}
