import type { RandomSource } from "../../ports/randomSource";
import type { BattleFighter, BattleState } from "../battleState";
import type { BattleRules, StrikeOutcome } from "./battleRules";
import type { GridSpace } from "./gridSpace";

/** The numbers of a turn-based battle on a grid: how far fighters walk and see, and what a strike with an edge does. */
export interface TacticalRules {
  /** How many cells a fighter may walk in one activation. */
  steps(fighter: BattleFighter): number;
  /** Whether a fighter sees another: near enough, and nothing tall between them. */
  sees(viewer: BattleFighter, target: BattleFighter, space: GridSpace): boolean;
  /** How many cells away a fighter can strike. */
  reach(fighter: BattleFighter): number;
  /** What one strike does when the attacker has this edge (from flanking, charging and the like; may be less than 0). Uses the battle's dice only. */
  strike(attacker: BattleFighter, defender: BattleFighter, edge: number, random: RandomSource): StrikeOutcome;
}

/** What a strike's edges look at: the battle, who strikes whom, and how far the attacker walked first. */
export interface StrikeSituation {
  readonly battle: BattleState;
  readonly attacker: BattleFighter;
  readonly defender: BattleFighter;
  readonly walked: number;
  readonly space: GridSpace;
}

/** One thing that gives a strike an edge, such as flanking: asked in turn, their edges added up. Hooks, so new ones plug in. */
export type StrikeEdge = (situation: StrikeSituation) => number;

/** What a turn-based battle's rules work with: its grid, its numbers and edges, the plain numbers of a fight, and its dice. */
export interface TacticalKnowledge {
  readonly space: GridSpace;
  readonly tactics: TacticalRules;
  readonly edges: readonly StrikeEdge[];
  readonly rules: BattleRules;
}
