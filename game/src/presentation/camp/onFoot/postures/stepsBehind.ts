import { turning } from "../../../battle/room/room";
import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import { firstFree } from "../placesRound";
import type { FreePlace } from "../placesRound";
import { STEPS_BACK } from "../walking";
import type { Around } from "./posture";

/** Whoever turns on the spot comes so far out of where they stand, in metres. */
const SHUFFLES = 0.05;

/** A place so far behind another, in metres. */
interface Behind {
  readonly by: Standing;
  readonly far: number;
}

/** Whether somebody may turn right where they stand, or in their place, as they have no more room a step behind it; and how far such a step may take them, the likeliest first: no further than they need to, or as far as they have room, or anything between. */
export function stepsBehind(at: Standing, { room, taken, fences }: Around): { readonly atOnce: boolean; readonly behind: readonly Behind[] } {
  const steps = STEPS_BACK.map((far) => ({ far, by: besideOf(at, { x: 0, out: -far, turn: 0 }) }));
  const places = steps.map(({ by }) => by);
  const [here, near, furthest] = [[at], places, places.toReversed()].map((all) => firstFree(all, turning(room, SHUFFLES), taken, fences)) as [FreePlace, FreePlace, FreePlace];
  const likely = [near, furthest].map(({ place }) => steps.find(({ by }) => by === place) as Behind);
  return { atOnce: here.free >= 0 || near.free <= here.free, behind: [...new Set([...likely, ...steps])] };
}
