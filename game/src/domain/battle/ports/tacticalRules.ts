import type { Stats } from "../../model/stats";
import type { RandomSource } from "../../ports/randomSource";
import type { BattleFighter, BattleState } from "../battleState";
import type { Weapon } from "../weapon";
import type { GridSpace } from "./gridSpace";

/** What one strike with a weapon may do: how many attacks it rolls, each one's chance to hit and to be critical, and the wounds of a hit and of a critical one. */
export interface StrikeOdds {
  readonly weapon: Weapon;
  readonly attacks: number;
  /** The chance each attack hits, critical hits included. */
  readonly hitChance: number;
  /** The chance each attack is a critical hit. */
  readonly criticalChance: number;
  readonly damage: number;
  readonly criticalDamage: number;
}

/** What a strike's attacks did once rolled. */
export interface StrikeRoll {
  readonly hits: number;
  /** How many of the hits were critical. */
  readonly criticals: number;
  readonly wounds: number;
}

/** The numbers of a turn-based battle on a grid: how far fighters walk and see, how far weapons strike, and what a strike does. */
export interface TacticalRules {
  /** How many wounds a fighter with these stats starts a battle with. */
  wounds(stats: Stats): number;
  /** What a fighter with no weapon strikes with. */
  readonly unarmed: Weapon;
  /** How many cells a fighter may walk in one activation. */
  steps(fighter: BattleFighter): number;
  /** Whether a fighter sees another: near enough, and nothing tall between them. */
  sees(viewer: BattleFighter, target: BattleFighter, space: GridSpace): boolean;
  /** Whether one who keeps watch notices an enemy who walks about: seen from the front, or heard close behind them unless that one is stealing up on them or somebody they keep watch with. */
  notices(watcher: BattleFighter, intruder: BattleFighter, space: GridSpace, isStealingUp: boolean): boolean;
  /** How many cells away a weapon strikes. */
  range(weapon: Weapon): number;
  /** What striking this defender with this weapon may do, with the attacker's edge (from flanking, charging and the like; may be less than 0). */
  odds(weapon: Weapon, defender: BattleFighter, edge: number): StrikeOdds;
  /** Rolls each of a strike's attacks with the battle's dice. */
  strike(odds: StrikeOdds, random: RandomSource): StrikeRoll;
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

/** What a turn-based battle's rules work with: its grid, its numbers and its edges. */
export interface TacticalKnowledge {
  readonly space: GridSpace;
  readonly tactics: TacticalRules;
  readonly edges: readonly StrikeEdge[];
}
