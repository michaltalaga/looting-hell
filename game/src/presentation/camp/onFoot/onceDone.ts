import { eased } from "../../../domain/shares";
import type { Standing } from "../road/ground";
import type { Limb, Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act } from "./performer";
import { standing } from "./walking";

/** The arm that goes on holding what it holds while the other one does something. */
export const RIGHT_ARM: Limb = { from: "clavicle_r", on: "spine_03" };
/** How long a move takes to be laid over how somebody stands, and to be left again, in seconds. */
const OVERLAID = 0.18;

/** Does something once with one arm and the body, standing: it is laid over how they stand, while the other arm holds what it holds. */
export function standingDoes(clip: string, lasts: number, keeps?: Limb): (at: Standing) => Act {
  return (at) => ({
    lasts,
    at: (seconds) => standing(at, { ...POSES.stand, over: [{ clip, at: seconds / lasts, share: eased(Math.min(seconds, lasts - seconds) / OVERLAID), ...(keeps && { keeps }) }] }),
  });
}

/** Does something once with all of their body, standing there. */
export const doesOnce = (pose: Pose, lasts: number) => (at: Standing): Act => ({ lasts, at: (seconds) => standing(at, { ...pose, at: seconds / lasts }) });
