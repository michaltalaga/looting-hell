import type { Fighter } from "../../domain/model/fighter";
import type { WarbandRating } from "../../domain/rules/ruleset";

export const RATING_PER_FIGHTER = 10;
export const RATING_PER_EXPERIENCE = 1;

/** Rating grows with the number of fighters and their experience. */
export class ExperienceRating implements WarbandRating {
  rate(fighters: readonly Fighter[]): number {
    return fighters.reduce(
      (total, fighter) => total + RATING_PER_FIGHTER + fighter.experience * RATING_PER_EXPERIENCE,
      0,
    );
  }
}
