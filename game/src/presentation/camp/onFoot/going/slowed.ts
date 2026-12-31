import type { Footing } from "../../../figures/footwork";

/** Whoever can't wait for others to be out of their way lets them by as they walk, by going so much slower, as a share of how they usually go: the first at which they meet nobody. */
export const PACES = [1, 0.9, 0.8, 0.7] as const;

/** The same steps taken slower, at a share of their pace: each foot still stands where it stood, only for longer. */
export function slowed(footings: readonly Footing[], pace: number): readonly Footing[] {
  if (pace === 1 || footings.length === 0) return footings;
  const last = footings.length - 1;
  return Array.from({ length: Math.ceil(last / pace) + 1 }, (_, index) => {
    const at = Math.min(last, index * pace);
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
