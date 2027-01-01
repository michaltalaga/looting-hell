import type { Params } from "./abilities";
import type { CampGrowth, GrowthPlan } from "./growth";

/**
 * One effect of an improvement, as data. Its kind names the effect handler that
 * interprets it, so new kinds of effect need a new handler and no change to shared code.
 */
export interface ImprovementEffect {
  readonly kind: string;
  readonly params: Params;
}

export interface ImprovementLevel {
  readonly cost: number;
  readonly upkeep: number;
  /** The complete set of effects at this level (not added to the levels below). */
  readonly effects: readonly ImprovementEffect[];
  readonly summary: string;
  /** Missions it takes to build this level; none means it stands at once. */
  readonly buildMissions?: number;
}

export interface Prerequisite {
  readonly improvementId: string;
  readonly level: number;
}

export interface ImprovementDefinition {
  readonly id: string;
  readonly name: string;
  /** What kind of thing it is in the theme's words, such as "Tavern" or "Blessing". */
  readonly kindName: string;
  readonly levels: readonly ImprovementLevel[];
  readonly prerequisites?: readonly Prerequisite[];
  /** Improvements sharing a group rule each other out. */
  readonly exclusiveGroup?: string;
  /** How much of the home's capacity each level uses up. */
  readonly capacityCost?: number;
  /** The warband types that may build it, by id; none listed means every warband may (a shared building). */
  readonly warbands?: readonly string[];
  /** Whether the relics a band keeps lie in it. */
  readonly keepsRelics?: boolean;
}

export interface ExclusiveGroup {
  readonly id: string;
  readonly name: string;
}

export interface HomeCapacity {
  readonly name: string;
  readonly budget: number;
}

/** A theme's home, described as data: what can be added and under which constraints. */
export interface HomeDefinition {
  readonly improvements: readonly ImprovementDefinition[];
  readonly exclusiveGroups?: readonly ExclusiveGroup[];
  readonly capacity?: HomeCapacity;
  /** What is left of an improvement torn down sells for this much of what it cost, in percent; nothing without it. */
  readonly salvagePercent?: number;
  /** How it grows from the first day on; without it all of it may be built from then on. */
  readonly growth?: GrowthPlan;
}

/** The levels a warband has reached, keyed by improvement id. Missing means level 0. */
export interface HomeState {
  readonly levels: Readonly<Record<string, number>>;
  /** Levels still being built: the missions left, keyed by improvement id. A building works at the level below until its new one stands. */
  readonly building?: Readonly<Record<string, number>>;
  /** How far it has grown; none where it stands whole, as in a game saved before camps grew. */
  readonly growth?: CampGrowth;
}

/** An improvement at a level, as a warband starts with it. */
export interface StartingImprovement {
  readonly id: string;
  readonly level: number;
}

export const EMPTY_HOME: HomeState = { levels: {} };

/** The home one warband type may build: the shared improvements and its own, growing if its camp does. */
export function homeForWarband({ growth, ...home }: HomeDefinition, warbandTypeId: string): HomeDefinition {
  const isFor = ({ warbands }: { readonly warbands?: readonly string[] }) => !warbands || warbands.includes(warbandTypeId);
  return { ...home, improvements: home.improvements.filter(isFor), ...(growth && isFor(growth) ? { growth } : {}) };
}

/** The home with an improvement at a level; none takes it away. */
export function withLevel(home: HomeState, improvementId: string, level: number): HomeState {
  if (level > 0) return { ...home, levels: { ...home.levels, [improvementId]: level } };
  const { [improvementId]: _gone, ...levels } = home.levels;
  return { ...home, levels };
}

/** The home with so many missions of work left on an improvement; none clears it. */
export function withWork(home: HomeState, improvementId: string, missions: number): HomeState {
  const { [improvementId]: _done, ...others } = home.building ?? {};
  const building = missions > 0 ? { ...others, [improvementId]: missions } : others;
  const { building: _old, ...rest } = home;
  return Object.keys(building).length > 0 ? { ...rest, building } : rest;
}

/** The home with nothing left of an improvement, whether it stood or was still being built. */
export function without(home: HomeState, improvementId: string): HomeState {
  return withWork(withLevel(home, improvementId, 0), improvementId, 0);
}

/** An effect together with the improvement that produced it. */
export interface SourcedEffect {
  readonly effect: ImprovementEffect;
  readonly improvementId: string;
}
