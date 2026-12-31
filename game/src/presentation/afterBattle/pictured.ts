import type { Standing } from "../camp/road/ground";
import type { Fought } from "./afterBattleView";
import type { LineUp } from "./lineUp";
import type { BandSeen } from "./wholeBand";

/** The room somebody takes to the viewer and the pointer: how tall they are, in metres, and how wide, as a share of that. */
export const TAKES = { lying: { tall: 0.75, wide: 2.6 }, standing: { tall: 1.85, wide: 0.62 } } as const;

/** Everybody in their places, for a picture of all of them. `reach`: how far to each side of the road's middle they reach by their models, in metres. */
export function everybodyPictured({ spots, halfWide }: LineUp, fought: readonly Fought[], reach: number): BandSeen {
  const those = (areDown: boolean) => {
    const { tall, wide } = areDown ? TAKES.lying : TAKES.standing;
    return fought.filter(({ fell }) => fell === areDown).map(({ id }) => ({ at: spots.get(id) as Standing, tall, wide: tall * wide }));
  };
  return { lying: those(true), standing: those(false), halfWide: Math.max(halfWide, reach) };
}
