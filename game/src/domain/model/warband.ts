import type { AbilityGrant } from "./abilities";
import type { Fighter } from "./fighter";
import type { FighterLook } from "./look";
import type { StashedItem } from "./loot";
import type { Stats } from "./stats";

/** A kind of fighter a warband type can field: its starting numbers, gear and price. */
export interface RecruitType {
  readonly id: string;
  readonly name: string;
  readonly cost: number;
  readonly stats: Stats;
  readonly equipment: readonly string[];
  readonly abilities: readonly AbilityGrant[];
  /** False for fighters a warband only starts with, such as its leader. */
  readonly hireable: boolean;
  /** How it looks on the battlefield. */
  readonly look?: FighterLook;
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
  /** How many fighters the warband may keep before home improvements add places. */
  readonly baseCapacity: number;
  readonly recruits: readonly RecruitType[];
  readonly startingRoster: readonly StartingFighter[];
  readonly abilities: readonly AbilityGrant[];
  /** Names given to new hires, in order. */
  readonly namePool: readonly string[];
  /** The art theme the warband's screens and fighters are drawn in, by id; none keeps the game's own look. */
  readonly artTheme?: string | null;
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

export function replaceFighter(warband: Warband, updated: Fighter): Warband {
  return { ...warband, fighters: warband.fighters.map((f) => (f.id === updated.id ? updated : f)) };
}

export function findRecruit(type: WarbandType, recruitId: string): RecruitType | undefined {
  return type.recruits.find((recruit) => recruit.id === recruitId);
}
