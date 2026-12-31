import type { Footing } from "../../../figures/footwork";
import { FOOTINGS_A_SECOND } from "../../../figures/footwork";

/** How fast somebody goes, as a share of how fast they usually do, and for how many seconds before they go on as usual. */
export interface Pacing {
  readonly pace: number;
  readonly lasts: number;
}

const AS_USUAL: Pacing = { pace: 1, lasts: Infinity };
const OTHER_PACES = [0.9, 0.8, 0.7, 1.1, 1.2, 1.3, 0.6, 0.5] as const;
/** All the way, or, as on a long one where they would only meet somebody else later on, for so many seconds. */
const LASTS = [Infinity, 6, 12, 24] as const;

/** Whoever can't wait for others to be out of their way lets them by as they walk, or goes before them: in the first of these ways in which they meet nobody, so rather a little slower than quicker, and hardly ever at a crawl. */
export const PACINGS: readonly Pacing[] = [AS_USUAL, ...LASTS.flatMap((lasts) => OTHER_PACES.map((pace) => ({ pace, lasts })))];

/** The same steps taken so fast: each foot still stands where it stood, only for longer, or shorter. */
export function atPace(footings: readonly Footing[], { pace, lasts }: Pacing): readonly Footing[] {
  if (pace === 1 || footings.length === 0) return footings;
  const last = footings.length - 1;
  const paced = Math.min(Math.round(lasts * FOOTINGS_A_SECOND), Math.ceil(last / pace));
  const asUsual = Math.max(0, Math.ceil(last - paced * pace));
  return Array.from({ length: paced + asUsual + 1 }, (_, index) => {
    const at = Math.min(last, Math.min(index, paced) * pace + Math.max(0, index - paced));
    const [before, after] = [footings[Math.floor(at)], footings[Math.ceil(at)]] as [Footing, Footing];
    return partWay(before, after, at - Math.floor(at));
  });
}

/** Part of the way from one footing to the next, a moment later. */
function partWay(one: Footing, next: Footing, share: number): Footing {
  const towards = (from: number, to: number) => from + (to - from) * share;
  // A round of steps begins anew at 1, and may go backwards.
  const round = one.round + ((((next.round - one.round) % 1) + 1.5) % 1 - 0.5) * share;
  return { x: towards(one.x, next.x), z: towards(one.z, next.z), heading: towards(one.heading, next.heading), share: towards(one.share, next.share), round: (round + 1) % 1 };
}
