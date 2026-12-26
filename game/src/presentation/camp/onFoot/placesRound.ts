import { between } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { GroundPoint, Standing } from "../road/ground";
import { turnToward, wayOf } from "../road/ground";
import { FREE, roomThere } from "./rooms";
import { apart } from "./wayRound";

/** Places are looked for this much further out at a time, and no further than this, in metres. */
const STEP = 0.03;
const FURTHEST = 4;
/** Somebody looks at what is this share of the way from the middle of a thing to themselves: whoever stands at its end looks at that end. */
const LOOKS_AT = 0.3;
/** One who would have to wait for another at their place would rather go this much further to one that is free, in metres; and nobody goes where somebody is all the while, as long as there is any other place. */
const RATHER_FREE = 1.4;
const NEVER = 100;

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

/** The first of these places where somebody of this size is in nothing that takes these rooms, or else the one where they are in it the least. */
export function firstFree(places: readonly Standing[], room: Room, taken: readonly Room[]): Standing | null {
  let best: { readonly place: Standing; readonly free: number } | null = null;
  for (const place of places) {
    const there = roomThere(room, place);
    const free = taken.reduce((least, each) => Math.min(least, between(there, each)), Infinity);
    if (free >= FREE) return place;
    if (!best || free > best.free) best = { place, free };
  }
  return best?.place ?? null;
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
