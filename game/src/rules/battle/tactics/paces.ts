import type { Pace } from "../../../domain/battle/pace";

/** Briskly, for one who has to walk. */
export const USUAL_PACE: Pace = { id: "normal", name: "Normal", speed: 1.6, gait: "walking" };

/** The paces on offer. Legs that walked at the faster ones would race, so there fighters run. */
export const PACES: readonly Pace[] = [USUAL_PACE, { id: "fast", name: "Fast", speed: 2.8, gait: "running" }, { id: "very-fast", name: "Very fast", speed: 4.5, gait: "running" }];

/** Whoever strolls, as guards on their round do, goes at this share of the band's pace, so that it can come up to them from behind. */
const STROLLING = 0.6;
/** The fastest that legs still walk, in metres a second. */
const FASTEST_WALK = 1.8;

/** The pace of those who stroll while the others go at this one. */
export function strollBeside({ speed, ...pace }: Pace): Pace {
  const strolling = speed * STROLLING;
  return { ...pace, speed: strolling, gait: strolling > FASTEST_WALK ? "running" : "walking" };
}
