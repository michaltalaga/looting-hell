import type { Fighter } from "../../domain/model/fighter";
import type { SuccessionRule } from "../../domain/rules/succession";

/** The most experienced fighter left takes over; of equals, the one longest with the band. */
export class MostExperienced implements SuccessionRule {
  heir(fighters: readonly Fighter[]): Fighter | null {
    return fighters.toSorted((a, b) => b.experience - a.experience)[0] ?? null;
  }
}
