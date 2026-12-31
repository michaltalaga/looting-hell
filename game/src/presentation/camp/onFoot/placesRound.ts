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
/** Nobody goes where somebody is all the while, as long as there is any other place: as if it were so much further off, in metres. */
const NEVER = 100;
/** No more people than this are ever placed round a thing at once. */
const AT_ONCE = 5;
/** Whoever gets up from a seat stands no further from it than so many times so far, in metres, on one of these sides of it, in degrees: the likeliest first. */
const BY = { step: 0.08, steps: 14, ways: [0, 45, -45, 90, -90, 135, -135, 180] } as const;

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
 * Gives everybody a place round a thing, as near to it as their own size lets them, looking at it: none stands in it, nor
 * where somebody is already. As many as have room there stand there together, the first of them first, each on their own
 * side so that no two cross, and all together as near as can be. The others come after them, and find places anew.
 */
export function placesRound(thing: Gathered, comers: readonly Comer[]): readonly (readonly PlaceTaken[])[] {
  if (comers.length === 0) return [];
  const offered = comers.slice(0, AT_ONCE).map((comer) => placesOf(thing, comer));
  for (let many = offered.length; many > 1; many -= 1) {
    const together = allClear(offered.slice(0, many).toSorted((one, other) => one.side - other.side));
    if (together) return [together, ...placesRound(thing, comers.slice(many))];
  }
  const { places } = offered[0] as Offered;
  return [[places.reduce((one, other) => (other.far < one.far ? other : one))], ...placesRound(thing, comers.slice(1))];
}

/** A place somebody may take, and how far off it is, in metres. */
interface PlaceOffered extends PlaceTaken {
  readonly far: number;
}

/** The places somebody may take, by the way they are from the thing, and the way they come from, in degrees. */
interface Offered {
  readonly side: number;
  readonly places: readonly PlaceOffered[];
}

function placesOf(thing: Gathered, { id, from, room }: Comer): Offered {
  const about = thing.about.filter((other) => other.of !== id);
  const places = thing.ways.toSorted((one, other) => one - other).map((way) => {
    const place = nearestTo(thing, way, room);
    const there = roomThere(room, place);
    return { id, place, room: there, far: apart(from, place) + NEVER * about.filter((other) => between(other.room, there) < FREE).length };
  });
  return { side: (turnToward(thing.middle, from) + 360) % 360, places };
}

/** A place for each of them, one after another round the thing, all of them clear of each other, with the least to walk in all; null where there is no room for that. */
function allClear(comers: readonly Offered[]): readonly PlaceTaken[] | null {
  let best: { readonly taken: readonly PlaceOffered[]; readonly far: number } | null = null;
  const isClear = clearOfEachOther();
  const place = (taken: readonly PlaceOffered[], from: number, far: number): void => {
    const comer = comers[taken.length];
    if (!comer) best = { taken, far };
    for (const [index, next] of comer?.places.entries() ?? []) {
      if (index < from || next.far >= NEVER || far + next.far >= (best?.far ?? Infinity)) continue;
      if (taken.every((other) => isClear(other, next))) place([...taken, next], index + 1, far + next.far);
    }
  };
  place([], 0, 0);
  return (best as { readonly taken: readonly PlaceOffered[] } | null)?.taken ?? null;
}

/** Whether two who stand there come too near to each other, each pair looked at once. */
function clearOfEachOther(): (one: PlaceTaken, other: PlaceTaken) => boolean {
  const known = new Map<PlaceTaken, Map<PlaceTaken, boolean>>();
  return (one, other) => {
    const ofOne = known.get(one) ?? new Map<PlaceTaken, boolean>();
    known.set(one, ofOne);
    const is = ofOne.get(other) ?? between(one.room, other.room) >= FREE;
    ofOne.set(other, is);
    return is;
  };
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
  return firstFree(placesOutFrom(at, steps), room, taken) ?? { place: at, free: -Infinity };
}

/** This place and others on all sides of it, looking the same way, the nearest first and at each distance the one ahead: so many steps out, each step so far. */
export function placesOutFrom(at: Standing, steps: number): readonly Standing[] {
  const around = Array.from({ length: steps }, (_, step) => (step + 1) * BY.step).flatMap((far) => BY.ways.map((way) => besideOf(at, { x: far * Math.sin((way * Math.PI) / 180), out: far * Math.cos((way * Math.PI) / 180), turn: 0 })));
  return [at, ...around];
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
