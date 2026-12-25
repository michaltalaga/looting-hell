import { largestIn } from "./groupPortrait";
import type { GroupPortrait } from "./groupPortrait";

/** The place bands share, in pixels. */
export interface SharedPlace {
  /** How wide it is for all that stand side by side. */
  readonly wide: number;
  /** How high it is for each of them. */
  readonly high: number;
  /** How much is left free between two of them. */
  readonly between: number;
  /** The least one takes, such as for its name and buttons. So many that this won't do for them all side by side stand in lines, one under another. */
  readonly least: number;
}

/** Bands in a place they share: how long a metre is, the same for all of them, how wide each column they stand in is, and how each of them stands. */
export interface AtOneSize {
  readonly metre: number;
  readonly columns: readonly number[];
  readonly portraits: readonly GroupPortrait[];
}

/** How near the largest size is found, in pixels to a metre. */
const NEAR_ENOUGH = 0.25;
/** The most room a band has beyond its own, in metres: in a wide window few bands stand near one another, not at its ends. */
const ELBOW_ROOM = 1.5;

/**
 * Finds the largest size at which everybody in these bands can be drawn alike, though one band is a crowd and another a
 * leader alone: a larger band gets a wider column, never smaller people. Width left over is shared out evenly.
 */
export function atOneSize(bands: readonly (readonly GroupPortrait[])[], { wide, high, between, least }: SharedPlace, largestMetre: number): AtOneSize {
  const inLine = Math.min(bands.length, Math.max(1, Math.floor((wide + between) / (least + between))));
  const free = wide - (inLine - 1) * between;
  const columnsAt = (metre: number) => Array.from({ length: inLine }, (_, column) => Math.max(least, ...bands.filter((_, index) => index % inLine === column).map((band) => narrowest(band, high / metre) * metre)));
  const total = (columns: readonly number[]) => columns.reduce((sum, column) => sum + column, 0);
  let fits = 0;
  let tooLarge = largestMetre + NEAR_ENOUGH;
  while (tooLarge - fits > NEAR_ENOUGH) {
    const metre = (fits + tooLarge) / 2;
    if (total(columnsAt(metre)) <= free) fits = metre;
    else tooLarge = metre;
  }
  const taken = columnsAt(fits);
  const more = Math.min(Math.max(0, free - total(taken)) / inLine, ELBOW_ROOM * fits);
  const columns = taken.map((column) => column + more);
  return { metre: fits, columns, portraits: bands.map((band, index) => largestIn(band, columns[index % inLine] ?? wide, high)) };
}

/** How wide a band is at its narrowest, in metres, where it may be so many of them high. */
const narrowest = (portraits: readonly GroupPortrait[], high: number) => Math.min(...portraits.filter((portrait) => portrait.high <= high).map((portrait) => portrait.wide));
