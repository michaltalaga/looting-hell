import type { WaySpot } from "./wayOver";

/** Something done on the map with a tool. */
export interface Work {
  /** Seconds it takes. */
  readonly takes: number;
  /** Where on the picture the tool is after so many seconds, and whether it is lifted there; null where that can't be told. */
  spotAt(seconds: number): WaySpot | null;
}

/** One work after another with the same tool. */
export function oneAfterAnother(works: readonly Work[]): Work {
  return {
    takes: works.reduce((sum, { takes }) => sum + takes, 0),
    spotAt(seconds) {
      let since = seconds;
      for (const work of works) {
        if (since < work.takes || work === works.at(-1)) return work.spotAt(since);
        since -= work.takes;
      }
      return null;
    },
  };
}

/** The same work, so much further down. */
export function lower(work: Work, by: number): Work {
  return {
    takes: work.takes,
    spotAt(seconds) {
      const spot = work.spotAt(seconds);
      return spot && { ...spot, y: spot.y + by };
    },
  };
}
