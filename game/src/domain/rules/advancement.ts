import type { StatAdvance } from "../model/aftermath";
import type { Fighter } from "../model/fighter";
import type { RandomSource } from "../ports/randomSource";

/** Turns a fighter's experience into levels. */
export interface AdvancementRule {
  /** Which rule it is: whoever grew by another one grows anew from their experience. */
  readonly id: string;
  /** What each level the fighter has earned and not had yet gives them, in order. */
  levelUps(fighter: Fighter, random: RandomSource): readonly StatAdvance[];
  /** The level somebody with so much experience is at. */
  levelSpan(experience: number): LevelSpan;
}

/** A level, by the totals of experience it begins at and the next one comes at: null where none comes after it. */
export interface LevelSpan {
  readonly begins: number;
  readonly ends: number | null;
}

/** The ways a fighter may grow at their next level-up, such as two branches to choose between. */
export interface AdvancementPath {
  options(fighter: Fighter, random: RandomSource): readonly StatAdvance[];
}

/** Picks one of a level-up's options: on its own for now; a player's choice may replace it. */
export interface AdvanceChooser {
  choose(fighter: Fighter, options: readonly StatAdvance[], random: RandomSource): StatAdvance;
}
