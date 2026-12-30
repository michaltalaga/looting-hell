import type { DrolleriesThere, Drollery } from "../model/drollery";
import type { RandomSource } from "../ports/randomSource";

/** Which drolleries chance has in a campaign. */
export interface DrolleryRule {
  /** The ids of those there from the end of a battle to that of the next, of all there may be, given those there were till now and how many battles the band has fought. */
  turnUp(drolleries: readonly Drollery[], there: DrolleriesThere, battles: number, random: RandomSource): readonly string[];
}
