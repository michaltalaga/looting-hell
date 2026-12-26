import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act, Stance } from "./performer";
import { placed } from "./rooms";

/** Whoever has to step back from something before they turn round goes about so far, in metres. */
const STEPS_BACK = 0.6;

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

/** Steps straight back from where somebody stands, who faces the same way all along: those that bring them there from behind, taken the other way round. */
export function backwards(walker: Walker, id: string, from: Standing, rounds: number): readonly Footing[] {
  const behind = besideOf(from, { x: 0, out: -STEPS_BACK, turn: 0 });
  const forwards = firstOf(walker(id, behind, [from], { rounds, turn: from.turn, past: [] }));
  const ends = forwards.at(-1);
  if (!ends) return [];
  // They end about where somebody stands; what they are off by would be a jump.
  const there = placed(from);
  const [cos, sin] = [Math.cos(there.heading - ends.heading), Math.sin(there.heading - ends.heading)];
  return forwards.toReversed().map(({ x, z, heading, ...step }) => {
    const [across, along] = [x - ends.x, z - ends.z];
    return { ...step, x: there.x + across * cos + along * sin, z: there.z - across * sin + along * cos, heading: heading + there.heading - ends.heading };
  });
}

/** The likeliest of the ways to step somewhere. */
function firstOf(steps: ReturnType<Walker>): readonly Footing[] {
  for (const footings of steps) if (footings) return footings;
  return [];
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
