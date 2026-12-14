import type { HomeState, ImprovementDefinition, ImprovementLevel, SourcedEffect } from "../model/home";
import type { Refusal } from "../model/refusal";

/** Whether the next level of an improvement can be added, leaving funds aside. */
export interface RaiseCheck {
  readonly nextLevel: ImprovementLevel | null;
  readonly refusals: readonly Refusal[];
}

/** Answers questions about a home: what can be added, what it costs, what it gives. */
export interface HomeRules {
  improvements(): readonly ImprovementDefinition[];
  definition(improvementId: string): ImprovementDefinition | undefined;
  level(home: HomeState, improvementId: string): number;
  check(home: HomeState, improvementId: string): RaiseCheck;
  raise(home: HomeState, improvementId: string): HomeState;
  lower(home: HomeState, improvementId: string): HomeState;
  /** Built, but giving nothing and costing nothing because a prerequisite was lost. */
  isDormant(home: HomeState, improvementId: string): boolean;
  improvementUpkeep(home: HomeState, improvementId: string): number;
  upkeep(home: HomeState): number;
  activeEffects(home: HomeState): readonly SourcedEffect[];
  /** Capacity used and its budget, or null when the home has no capacity limit. */
  capacity(home: HomeState): { readonly used: number; readonly budget: number } | null;
}
