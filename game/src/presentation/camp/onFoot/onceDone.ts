import { eased } from "../../../domain/shares";
import type { Standing } from "../road/ground";
import type { Limb, Pose, PoseLayer } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act } from "./performer";
import { standing } from "./walking";

/** The arm that goes on holding what it holds while the other one does something. */
export const RIGHT_ARM: Limb = { from: "clavicle_r", on: "spine_03" };
/** The head, with the neck it turns on. */
const HEAD: Limb = { from: "neck_01", on: "spine_03" };
/** How long a move takes to be laid over how somebody is, and to be left again, in seconds. */
const OVERLAID = 0.18;

/** A move that takes so long, laid over how somebody is, so many seconds after it began. */
const laidOver = (clip: string, lasts: number, seconds: number, limb: Pick<PoseLayer, "keeps" | "only"> = {}): PoseLayer => ({ clip, at: seconds / lasts, share: eased(Math.min(seconds, lasts - seconds) / OVERLAID), ...limb });

/** Does something once with one arm and the body, standing: it is laid over how they stand, while the other arm holds what it holds. */
export function standingDoes(clip: string, lasts: number, keeps?: Limb): (at: Standing) => Act {
  return (at) => ({
    lasts,
    at: (seconds) => standing(at, { ...POSES.stand, over: [laidOver(clip, lasts, seconds, keeps && { keeps })] }),
  });
}

/** Does something once with the head alone, whatever all the rest of them is at, such as walking or carrying something: what is laid over that, so many seconds after it began; null before and after. */
export const headDoes = (clip: string, lasts: number) => (seconds: number): PoseLayer | null => (seconds > 0 && seconds < lasts ? laidOver(clip, lasts, seconds, { only: HEAD }) : null);

/** Does something once with all of their body, standing there. */
export const doesOnce = (pose: Pose, lasts: number) => (at: Standing): Act => ({ lasts, at: (seconds) => standing(at, { ...pose, at: seconds / lasts }) });
