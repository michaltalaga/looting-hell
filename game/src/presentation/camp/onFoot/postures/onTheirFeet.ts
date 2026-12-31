import { turning } from "../../../battle/room/room";
import type { GroundPoint, Standing } from "../../road/ground";
import { besideOf, turnedBetween, turnToward } from "../../road/ground";
import { POSES } from "../../road/poses";
import type { Act, Stance } from "../performer";
import { firstFree } from "../placesRound";
import type { FreePlace } from "../placesRound";
import { HANDS_COME_DOWN, standing, stays, STEPS_BACK } from "../walking";
import type { Around, Posture } from "./posture";

/** Whoever turns on the spot comes so far out of where they stand, in metres. */
const SHUFFLES = 0.05;
/** Whoever has to turn no further than this for where they are bound, in degrees, does so as they walk, and needs no room to turn on the spot, as long as their first step, in metres, takes them into nothing. */
const AHEAD = { within: 30, step: 0.5 } as const;

/** A place so far behind another, in metres. */
interface Behind {
  readonly by: Standing;
  readonly far: number;
}

/** Whether somebody may turn right where they stand, or in their place, as they have no more room a step behind it; and how far such a step may take them, the likeliest first: no further than they need to, or as far as they have room, or anything between. */
function stepsBehind(at: Standing, { room, taken, fences }: Around): { readonly atOnce: boolean; readonly behind: readonly Behind[] } {
  const steps = STEPS_BACK.map((far) => ({ far, by: besideOf(at, { x: 0, out: -far, turn: 0 }) }));
  const places = steps.map(({ by }) => by);
  const [here, near, furthest] = [[at], places, places.toReversed()].map((all) => firstFree(all, turning(room, SHUFFLES), taken, fences)) as [FreePlace, FreePlace, FreePlace];
  const likely = [near, furthest].map(({ place }) => steps.find(({ by }) => by === place) as Behind);
  return { atOnce: here.free >= 0 || near.free <= here.free, behind: [...new Set([...likely, ...steps])] };
}

/** Whether somebody only has to walk on ahead: what they work at, right before them, is no way to go. */
function goesAhead(from: Standing, bound: GroundPoint, { room, taken, fences }: Around): boolean {
  const turn = turnToward(from, bound);
  if (Math.abs(turnedBetween(from.turn, turn)) > AHEAD.within) return false;
  const next = besideOf({ x: from.x, z: from.z, turn }, { x: 0, out: AHEAD.step, turn: 0 });
  return (firstFree([next], room, taken, fences)?.free ?? 0) >= 0;
}

/** Whoever had their hands full and takes up what they hold as they go lets them come down first; what they were after, as a dog, they have in their mouth from the start. */
function emptiesHands(from: Stance, { gait: { stands } }: Around): readonly Act[] {
  if (from.pose.holds || !stands.holds) return [];
  return [stays(standing(from, { ...POSES.stand, holds: false, ...(stands.inMouth !== undefined && { inMouth: stands.inMouth }) }), HANDS_COME_DOWN)];
}

/** Standing, whatever they do meanwhile. They set off at once, unless they have to turn and have more room for it a step back: then that step comes first, as it does where they would walk into something otherwise. And they walk right to their place, or to a step behind it, and up to it from there. */
export const ON_THEIR_FEET: Posture = {
  isShownBy: () => true,
  moves: [],
  isBeside: false,
  on: null,
  getsUp(from, bound, around) {
    const { atOnce, behind } = stepsBehind(from, around);
    const acts = emptiesHands(from, around);
    return [...(atOnce || goesAhead(from, bound, around) ? [{ by: from, acts }] : []), ...behind.map(({ far }) => ({ by: from, acts, stepsBack: far }))];
  },
  standsUpThere: () => [],
  goesDown: (place, _from, around) => [{ by: place, acts: () => [] }, ...stepsBehind(place, around).behind.map(({ by }) => ({ by, acts: () => [], stepsUpTo: place }))],
};
