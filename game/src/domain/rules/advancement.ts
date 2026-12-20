import type { StatAdvance } from "../model/aftermath";
import type { Fighter } from "../model/fighter";
import type { RandomSource } from "../ports/randomSource";

/** The ways a fighter may grow at their next level-up, such as two branches to choose between. */
export interface AdvancementPath {
  options(fighter: Fighter, random: RandomSource): readonly StatAdvance[];
}

/** Picks one of a level-up's options: on its own for now; a player's choice may replace it. */
export interface AdvanceChooser {
  choose(fighter: Fighter, options: readonly StatAdvance[], random: RandomSource): StatAdvance;
}
