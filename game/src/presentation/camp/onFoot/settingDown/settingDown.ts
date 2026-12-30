import type { Deed, Two } from "../carrying/deed";
import type { Bearer } from "../stretcher";

/** How a stretcher that has come to where it is bound is set down. Each way to do it is one of these. */
export interface SettingDown {
  /** Whether whoever they carried stays with the stretcher, as in a grave, or is their own master from then on. */
  readonly isForGood: boolean;
  /** How far to the right of the place they stand with it at first, as they come up beside it, and how far they then carry it over toward it, in metres. */
  readonly beside: number;
  readonly over: number;
  /** The moves that it takes of each of the two, besides those they carry with. */
  movesOf(bearer: Bearer): readonly string[];
  /** All that these two do with it there, until they are on their feet again with empty hands. */
  doneBy(two: Two): SetDown;
}

/** A stretcher being set down. */
export interface SetDown extends Deed {
  /** From when on whoever they carried lies where they are to lie, in seconds. */
  readonly isDownAfter: number;
  /** From when on they stand there and wait until they are told to go on, in seconds; null for those who needn't wait. */
  readonly waitsAfter: number | null;
}
