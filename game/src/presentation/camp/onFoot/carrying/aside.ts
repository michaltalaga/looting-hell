import { eased } from "../../../../domain/shares";
import type { Standing } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Act } from "../performer";
import { aside } from "../stretcher";
import { standing } from "../walking";

/** How far a round of steps aside gets the two with a stretcher, in metres, as the move was made, and how long each takes, in seconds. */
export const ASIDE = { step: 0.3, lasts: 0.9 } as const;

/** How they are who have come so many metres aside by this move. */
export const steppedAside = (clip: string, by: number): Pose => roundsOf(clip, Math.abs(by) / ASIDE.step);

/** Steps aside by this move, so many metres to their left, or to their right for less than 0. */
export function stepsAside(at: Standing, clip: string, by: number): Act {
  const lasts = (Math.abs(by) / ASIDE.step) * ASIDE.lasts;
  return {
    lasts,
    at(seconds) {
      const come = by * eased(seconds / lasts);
      return standing({ ...at, ...aside(at, come) }, steppedAside(clip, come));
    },
  };
}

/** A move that goes round and round, after so many rounds of it. */
export const roundsOf = (clip: string, rounds: number): Pose => ({ clip, holds: false, raised: 0, at: ((rounds % 1) + 1) % 1 });
