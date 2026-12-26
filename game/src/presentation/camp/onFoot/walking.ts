import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import type { GroundPoint, Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act, Stance } from "./performer";

/** Works out how somebody may step along a way, the likeliest first, each as it is asked for, and null each time none has been found yet: how many rounds of steps they take in a second, which way they turn at its end, in degrees, and where they pass before they come to it, with nothing in the way there. */
export type Walker = (id: string, from: Standing, way: readonly GroundPoint[], how: { readonly rounds: number; readonly turn: number; readonly past: readonly GroundPoint[] }) => Iterable<readonly Footing[] | null>;

export const standing = ({ x, z, turn }: Standing, pose: Pose = POSES.stand): Stance => ({ x, z, turn, pose });

/** Stands, or stays in any other pose, for so long. */
export const stays = (stance: Stance, lasts: number): Act => ({ lasts, at: () => stance });

/** Walks where these footings say. */
export function walks(footings: readonly Footing[]): Act {
  return {
    lasts: footings.length / FOOTINGS_A_SECOND,
    at(seconds) {
      const footing = footings[Math.min(footings.length - 1, Math.floor(seconds * FOOTINGS_A_SECOND))] as Footing;
      return standing(facing(footing), { ...POSES.stand, over: [{ clip: "walk", at: footing.round, share: footing.share }] });
    },
  };
}

/** Where a footing is, as things stand in the camp. */
export function facing({ x, z, heading }: Pick<Footing, "x" | "z" | "heading">): Standing {
  return { x, z, turn: 180 - (heading * 180) / Math.PI };
}

/** Where a walk ends. */
export function endOf(footings: readonly Footing[], bound: Standing): Standing {
  const last = footings.at(-1);
  return last ? facing(last) : bound;
}

/** From 0 to 1, slow at both ends. */
export const smooth = (share: number): number => share * share * (3 - 2 * share);
export const within = (share: number): number => Math.min(1, Math.max(0, share));

/** Part of the way from one place to another, turning the short way round. */
export function between(from: Standing, to: Standing, share: number): Standing {
  const turned = ((((to.turn - from.turn) % 360) + 540) % 360) - 180;
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, turn: from.turn + turned * share };
}
