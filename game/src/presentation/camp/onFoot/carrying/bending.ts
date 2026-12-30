import { eased } from "../../../../domain/shares";
import type { Pose } from "../../road/poses";
import { movesOf } from "./moves";
import type { Bearer, Bearers } from "../stretcher";

/** From when on, as a share of setting it down, the stretcher stands by itself; until then, as they lift it. */
const LETS_GO = 0.8;
/** How long the two take to bend down to a stretcher and to lift it, to set it down, and to stand up again, in seconds. */
export const BENDING = { down: 1.4, lifting: 1.7, lowering: 1.7, up: 1.4 } as const;

/** The two bent down to a stretcher that stands on the ground, or on their way there: from 0, upright, to 1. */
export function bentBy(bent: number): Bearers<Pose> {
  const pose = (bearer: Bearer): Pose => ({ clip: movesOf(bearer).lowering, holds: false, raised: 0, at: bent });
  return { front: pose("front"), rear: pose("rear") };
}

/** How firmly they have hold of it then, as they set it down or lift it. */
export const heldWhile = (bent: number): number => 1 - eased((bent - LETS_GO) / (1 - LETS_GO));
