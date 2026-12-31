import type { Footing } from "../../figures/footwork";
import { FOOTINGS_A_SECOND } from "../../figures/footwork";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, turnedBetween } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Goes } from "./carrying/deed";
import type { Act, Stance } from "./performer";
import type { Gait } from "./rooms";
import { placed, STROLL } from "./rooms";

/** Whoever has to step back from something before they turn round goes so far, or further, in metres. */
export const STEPS_BACK = [0.2, 0.3, 0.4, 0.5, 0.6] as const;

/** Whoever had their hands full has them come down to their sides for so long, in seconds, before they take up what they hold: it would swing round with their arms, or come out of what they were at. */
export const HANDS_COME_DOWN = 0.4;

/** Works out how somebody may step along a way, the likeliest first, each as it is asked for, and null each time none has been found yet: how they go about, which way they turn at its end, in degrees, where they pass before they come to it, with nothing in the way there, and whether they go straight ahead, wherever aside of its end that brings them. */
export type Walker = (id: string, from: Standing, way: readonly GroundPoint[], how: { readonly gait: Gait; readonly turn: number; readonly past: readonly GroundPoint[]; readonly isStraight?: boolean }) => Iterable<readonly Footing[] | null>;

export const standing = ({ x, z, turn }: Standing, pose: Pose = POSES.stand): Stance => ({ x, z, turn, pose });

/** Stands, or stays in any other pose, for so long. */
export const stays = (stance: Stance, lasts: number): Act => ({ lasts, at: () => stance });

/** Goes through a move from its beginning to its end where somebody stands, with empty hands, in so many seconds. */
export const plays = (at: Standing, clip: string, lasts: number): Act => ({ lasts, at: (seconds) => standing(at, { clip, holds: false, raised: 0, at: Math.min(1, seconds / lasts) }) });

/** Walks where these footings say. */
export function walks(footings: readonly Footing[], { stands, walk }: Gait = STROLL): Act {
  return {
    lasts: footings.length / FOOTINGS_A_SECOND,
    at(seconds) {
      const footing = footings[Math.min(footings.length - 1, Math.floor(seconds * FOOTINGS_A_SECOND))] as Footing;
      return standing(facing(footing), { ...stands, over: [{ clip: walk, at: footing.round, share: footing.share }] });
    },
  };
}

/** Steps straight back, so many metres, from where somebody stands, who faces the same way all along: those that bring them there from behind, taken the other way round. */
export function backwards(walker: Walker, id: string, from: Standing, far: number, gait: Gait): readonly Footing[] {
  const behind = besideOf(from, { x: 0, out: -far, turn: 0 });
  const forwards = firstOf(walker(id, behind, [from], { gait, turn: from.turn, past: [], isStraight: true }));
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

/** Steps up to a place right before somebody. */
export const stepsUp = (walker: Walker, id: string, from: Standing, to: Standing, gait: Gait): readonly Footing[] => firstOf(walker(id, from, [to], { gait, turn: to.turn, past: [] }));

/** How somebody goes past some places to the last of them. */
export const goesOf = (walker: Walker, id: string): Goes => (from, way, turn, gait, stepsBack = 0) => {
  const back = stepsBack > 0 ? backwards(walker, id, from, stepsBack, gait) : [];
  return walks([...back, ...firstOf(walker(id, endOf(back, from), way, { gait, turn, past: [] }))], gait);
};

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

/** Part of the way from one place to another, turning the short way round. */
export function between(from: Standing, to: Standing, share: number): Standing {
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, turn: from.turn + turnedBetween(from.turn, to.turn) * share };
}
