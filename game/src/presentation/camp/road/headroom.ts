import { distanceTo } from "../onFoot/wayRound";
import type { Obstacle } from "../onFoot/wayRound";
import type { GroundPoint } from "./ground";

/** Something that stands in the camp: the room it takes on the ground, and how high its top is, in metres. */
export interface TallThing {
  readonly room: readonly Obstacle[];
  readonly top: number;
}

/** The viewer passes this high over the top of a thing, in metres, and rises and sinks again by this much for each metre on the way to it and from it. */
const OVER_TOPS = 0.8;
const CLIMB = 4;

/** How high somebody at a place has to be to go over whatever stands there, in metres; the way up begins some way before each thing, so that nobody jumps. */
export function headroomOver(things: readonly TallThing[], at: GroundPoint): number {
  return Math.max(0, ...things.flatMap(({ room, top }) => room.map((obstacle) => top + OVER_TOPS - CLIMB * Math.max(0, distanceTo(obstacle, at) - obstacle.clear))));
}
