import type { Stats } from "../../model/stats";
import type { RandomSource } from "../../ports/randomSource";
import type { StrikeResult } from "../battleEvents";
import type { BattleFighter } from "../battleState";

export interface StrikeOutcome {
  readonly result: StrikeResult;
  /** Wounds the defender loses. */
  readonly wounds: number;
}

/** The numbers of a fight: how fast fighters move, how far they reach, how often and how hard they strike, and what a bomb does. */
export interface BattleRules {
  /** How many wounds a fighter with these stats starts a battle with. */
  wounds(stats: Stats): number;
  /** How far a fighter moves in a second, in the space's unit. */
  speed(fighter: BattleFighter): number;
  /** How close a fighter must be to strike. */
  reach(fighter: BattleFighter): number;
  /** Seconds between a fighter's strikes. */
  strikeInterval(fighter: BattleFighter): number;
  /** Seconds from the start of a fighter's strike until its blow lands. */
  blowLandsAfter(fighter: BattleFighter): number;
  /** What one strike does, the edge (such as for a charge) added to the blow, or a handicap taken off it. Uses the battle's dice only. */
  strike(attacker: BattleFighter, defender: BattleFighter, edge: number, random: RandomSource): StrikeOutcome;
  /** The wounds a fighter loses to a bomb going off this far away, in the space's unit: none beyond its reach. */
  blast(distance: number): number;
}
