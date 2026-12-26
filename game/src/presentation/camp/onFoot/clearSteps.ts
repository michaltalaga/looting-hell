import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import { between, reachOf, roomAt } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { Standing } from "../road/ground";
import { inTheWayOf } from "./rooms";
import type { Walker } from "./walking";
import { distanceTo, wayRound } from "./wayRound";

/** Legs don't follow a line: whoever would brush against something on the shortest way keeps this much further off, in metres, the least that will do. */
const FURTHER_OFF = [0, 0.1, 0.2, 0.35] as const;
/** Whether somebody walks into something is looked at this many times a second. */
const LOOKS = 10;

/** Somebody who sets out: who, the room they take as they walk, and how many rounds of steps they take in a second. */
export interface Goer {
  readonly id: string;
  readonly room: Room;
  readonly rounds: number;
}

/** Somebody's steps to a place, clear of everything that takes these rooms; where there is no such way, those that come through the least. */
export function clearSteps(walker: Walker, { id, room, rounds }: Goer, from: Standing, to: Standing, taken: readonly Room[]): readonly Footing[] {
  let best: { readonly footings: readonly Footing[]; readonly free: number } | null = null;
  for (const more of FURTHER_OFF) {
    const footings = walker(id, from, wayRound(from, to, taken.flatMap((each) => inTheWayOf(room, each, more))), { rounds, turn: to.turn });
    const free = freeAlong(footings, room, taken);
    if (free >= 0) return footings;
    if (!best || free > best.free) best = { footings, free };
  }
  return best?.footings ?? [];
}

/** How much is left free, at least, between somebody on their way and whatever takes these rooms, in metres: less than 0 once they walk into any. */
function freeAlong(footings: readonly Footing[], room: Room, taken: readonly Room[]): number {
  const reach = reachOf(room);
  const near = (at: Footing) => taken.flatMap((each) => each.filter((slice) => distanceTo(slice, at) < reach + slice.reach));
  const looks = footings.filter((_, index) => index % (FOOTINGS_A_SECOND / LOOKS) === 0);
  return looks.reduce((least, at) => Math.min(least, between(roomAt(room, at), near(at))), Infinity);
}
