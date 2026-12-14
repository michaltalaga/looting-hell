import type { Params } from "./abilities";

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
}

/** The levels a warband has reached, keyed by improvement id. Missing means level 0. */
export interface HomeState {
  readonly levels: Readonly<Record<string, number>>;
}

export const EMPTY_HOME: HomeState = { levels: {} };

/** An effect together with the improvement that produced it. */
export interface SourcedEffect {
  readonly effect: ImprovementEffect;
  readonly improvementId: string;
}
