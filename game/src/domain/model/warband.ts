import type { AbilityGrant } from "./abilities";
import type { Fighter } from "./fighter";
import type { FighterKind } from "./fighterKind";
import type { StartingImprovement } from "./home";
import type { StashedItem } from "./loot";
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
  /** False for the fighters a warband only starts with: those who lead it. */
  readonly hireable: boolean;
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

export interface Warband {
  readonly id: string;
  readonly name: string;
  readonly typeId: string;
  readonly fighters: readonly Fighter[];
  readonly stash: readonly StashedItem[];
  readonly battlesPlayed: number;
  /** Next number used to make a unique fighter id. */
  readonly nextSerial: number;
}

export function findFighter(warband: Warband, fighterId: string): Fighter | undefined {
  return warband.fighters.find((fighter) => fighter.id === fighterId);
}

/** The band with a new fighter in it; the next one gets the next number. */
export function joinedBy(warband: Warband, fighter: Fighter): Warband {
  return { ...warband, fighters: [...warband.fighters, fighter], nextSerial: warband.nextSerial + 1 };
}

/** The type of fighter that leads a warband of this type; none for a band without leaders. */
export function leaderTypeOf(type: WarbandType): RecruitType | undefined {
  return type.recruits.find((recruit) => !recruit.hireable);
}

/** The type a fighter counts as in the band: their own, or the leader's whose place they took. */
export function roleOf(type: WarbandType, fighter: Pick<Fighter, "recruitId" | "leadsAs">): RecruitType | undefined {
  return findRecruit(type, fighter.leadsAs ?? fighter.recruitId);
}

/** Whether a fighter leads the band: from its start, or having taken over since. */
export function leads(type: WarbandType, fighter: Pick<Fighter, "recruitId" | "leadsAs">): boolean {
  return roleOf(type, fighter)?.hireable === false;
}

export function findRecruit(type: WarbandType, recruitId: string): RecruitType | undefined {
  return type.recruits.find((recruit) => recruit.id === recruitId);
}
