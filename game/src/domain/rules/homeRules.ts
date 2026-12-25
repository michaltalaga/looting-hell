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
  /** What all its levels cost to raise, one still being built too. */
  cost(home: HomeState, improvementId: string): number;
  /** What is left of it sells for this much once it is torn down. */
  salvage(home: HomeState, improvementId: string): number;
  /** Built, but giving nothing and costing nothing because a prerequisite was lost. */
  isDormant(home: HomeState, improvementId: string): boolean;
  /** Missions left before its newest level stands, or 0 when it is ready. */
  missionsToBuild(home: HomeState, improvementId: string): number;
  /** The home after one more mission: every building under way a mission nearer done. */
  afterMission(home: HomeState): HomeState;
  improvementUpkeep(home: HomeState, improvementId: string): number;
  upkeep(home: HomeState): number;
  activeEffects(home: HomeState): readonly SourcedEffect[];
  /** Capacity used and its budget, or null when the home has no capacity limit. */
  capacity(home: HomeState): { readonly used: number; readonly budget: number } | null;
}
