import type { Pace } from "../../../domain/battle/pace";

/** Briskly, for one who has to walk. */
export const USUAL_PACE: Pace = { id: "normal", name: "Normal", speed: 1.6, gait: "walking" };

/** The paces on offer. Legs that walked at the faster ones would race, so there fighters run. */
export const PACES: readonly Pace[] = [USUAL_PACE, { id: "fast", name: "Fast", speed: 2.8, gait: "running" }, { id: "very-fast", name: "Very fast", speed: 4.5, gait: "running" }];
