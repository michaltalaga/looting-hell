import { distanceTo } from "../../battle/room/lines";
import { between, nearTo, reachOf } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, turnToward, wayOf } from "../road/ground";
import { FREE, roomThere } from "./rooms";
import type { Obstacle } from "./wayRound";
import { apart } from "./wayRound";

/** Places are looked for this much further out at a time, and no further than this, in metres. */
const STEP = 0.03;
const FURTHEST = 4;
/** Somebody looks at what is this share of the way from the middle of a thing to themselves: whoever stands at its end looks at that end. */
const LOOKS_AT = 0.3;
/** One who would have to wait for another at their place would rather go this much further to one that is free, in metres; and nobody goes where somebody is all the while, as long as there is any other place. */
const RATHER_FREE = 1.4;
const NEVER = 100;
/** Whoever gets up from a seat stands no further from it than so many times so far, in metres, on one of these sides of it, in degrees: the likeliest first. */
const BY = { step: 0.08, steps: 12, ways: [0, 45, -45, 90, -90, 135, -135, 180] } as const;

/** A thing people gather round, the ways from its middle they may stand, in degrees, as things stand: 180 is behind it, and what else takes room about it, whose it is if somebody's. */
export interface Gathered {
  readonly room: Room;
  readonly middle: GroundPoint;
  readonly ways: readonly number[];
  readonly about: readonly { readonly of?: string; readonly room: Room }[];
}

/** Somebody who has something to do there: from where, and how much room they take as they do it. */
export interface Comer {
  readonly id: string;
  readonly from: GroundPoint;
  readonly room: Room;
}

/** Where somebody does it, and the room they take there. */
export interface PlaceTaken {
  readonly id: string;
  readonly place: Standing;
  readonly room: Room;
}

/**
 * Gives everybody a place round a thing, as near to it as their own size lets them, looking at it: none stands in it, and
 * each takes a free place on their own side if there is one. Where there are more people than room, places are given out
 * again, and those whose places meet have to take turns.
 */
export function placesRound(thing: Gathered, comers: readonly Comer[]): readonly PlaceTaken[] {
  const taken: PlaceTaken[] = [];
  for (const { id, from, room } of comers) {
    const places = thing.ways.map((way) => {
      const place = nearestTo(thing, way, room);
      const there = roomThere(room, place);
      const meets = (others: readonly { readonly room: Room }[]) => others.filter((other) => between(other.room, there) < FREE).length;
      return { place, room: there, far: apart(from, place) + RATHER_FREE * meets(taken) + NEVER * meets(thing.about.filter((other) => other.of !== id)) };
    });
    const best = places.reduce((one, other) => (other.far < one.far ? other : one));
    taken.push({ id, place: best.place, room: best.room });
  }
  return taken;
}

/** A place, and how much is left free round somebody who stands there, in metres: less than 0 where they are in something. */
export interface FreePlace {
  readonly place: Standing;
  readonly free: number;
}

/** The first of these places where somebody of this size is in nothing that takes these rooms, nor too near to these `fences`, or else the one where they are in it the least. */
export function firstFree(places: readonly Standing[], room: Room, taken: readonly Room[], fences: readonly Obstacle[] = []): FreePlace | null {
  const reach = reachOf(room);
  let best: FreePlace | null = null;
  for (const place of places) {
    const free = Math.min(between(roomThere(room, place), nearTo(taken, place, reach + FREE)), ...fences.map((fence) => distanceTo(fence, place) - fence.clear));
    if (free >= FREE) return { place, free };
    if (!best || free > best.free) best = { place, free };
  }
  return best;
}

/** The nearest place to a seat or a bed's side where somebody stands clear of everything who gets up from there or is about to go down: ahead of it if they can. `steps`: how far from there it may be, each step so far. */
export function standsBy(at: Standing, room: Room, taken: readonly Room[], steps: number = BY.steps): FreePlace {
  const places = Array.from({ length: steps }, (_, step) => (step + 1) * BY.step).flatMap((far) => BY.ways.map((way) => ({ ...besideOf(at, { x: far * Math.sin((way * Math.PI) / 180), out: far * Math.cos((way * Math.PI) / 180), turn: 0 }) })));
  return firstFree([at, ...places], room, taken) ?? { place: at, free: -Infinity };
}

/** The nearest place to a thing on one side of it where somebody of this size isn't in it. */
function nearestTo({ room, middle }: Gathered, way: number, takes: Room): Standing {
  const out = wayOf(way);
  const at = (far: number): Standing => {
    const place = { x: middle.x + out.x * far, z: middle.z + out.z * far };
    return { ...place, turn: turnToward(place, { x: middle.x + out.x * far * LOOKS_AT, z: middle.z }) };
  };
  let far = STEP;
  while (far < FURTHEST && between(roomThere(takes, at(far)), room) < FREE) far += STEP;
  return at(far);
}
