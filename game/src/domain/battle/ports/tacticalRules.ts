import type { Stats } from "../../model/stats";
import type { RandomSource } from "../../ports/randomSource";
import type { BattleFighter, BattleState } from "../battleState";
import type { Find } from "../plunder";
import type { Point } from "../point";
import type { Weapon } from "../weapon";
import type { Goal } from "./goal";
import type { GridSpace } from "./gridSpace";
import type { TurnAllowance } from "./turnAllowance";
import type { TurnOrder } from "./turnOrder";
import type { WalkStop } from "./walkStop";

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

/** How one who keeps watch notices somebody: sees them ahead, or hears them close behind. */
export type Notice = "seen" | "heard";

/** The numbers of a turn-based battle on a grid: how far fighters walk and see, how far weapons strike, and what a strike does. */
export interface TacticalRules {
  /** How many wounds a fighter with these stats starts a battle with. */
  wounds(stats: Stats): number;
  /** What a fighter with no weapon strikes with. */
  readonly unarmed: Weapon;
  /** How many cells a fighter may walk in one activation, with whatever heavy they go along with. */
  steps(fighter: BattleFighter, battle: Pick<BattleState, "prize" | "plunder">): number;
  /** Whether somebody who has these things on them can take this one as well. */
  hasRoomFor(carried: readonly Pick<Find, "bulk">[], another: Pick<Find, "bulk">): boolean;
  /** Whether a fighter sees somebody, or something that lies there: near enough, and nothing tall between them. */
  sees(viewer: BattleFighter, target: Pick<BattleFighter, "at">, space: GridSpace): boolean;
  /** How many cells away one who keeps watch notices anybody at the most. */
  readonly noticesWithin: number;
  /** How one who keeps watch notices somebody who walks about on this cell; null where they don't. */
  notices(watcher: BattleFighter, cell: Point, space: GridSpace): Notice | null;
  /** How many cells away a weapon strikes at the most. */
  range(weapon: Weapon): number;
  /** Which of these weapons, all of them the attacker's, strike the defender from where the two are. */
  reaching(weapons: readonly Weapon[], where: Omit<StrikeSituation, "walked">): readonly Weapon[];
  /** From how many cells away a strike with this weapon is heard, walls or no walls. */
  loudness(weapon: Weapon): number;
  /** What striking this defender with this weapon may do, with the attacker's edge (from flanking, charging and the like; may be less than 0). */
  odds(weapon: Weapon, defender: BattleFighter, edge: number): StrikeOdds;
  /** Which of the strikes that a fighter's weapons allow they make; null where there are none. */
  pick(strikes: readonly StrikeOdds[]): StrikeOdds | null;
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

/** What a turn-based battle's rules work with: its grid, its numbers, its edges, what ends a walk, whose turn it is, what a turn allows and what a side may win by. */
export interface TacticalKnowledge {
  readonly space: GridSpace;
  readonly tactics: TacticalRules;
  readonly edges: readonly StrikeEdge[];
  readonly stops: readonly WalkStop[];
  readonly turns: TurnOrder;
  readonly allowance: TurnAllowance;
  /** What a side may be out for, the first thing first. */
  readonly goals: readonly Goal[];
}
