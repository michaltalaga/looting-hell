import type { Footing, Placed } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import { between, reachOf, roomAt, roundRoom } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { GroundPoint } from "../road/ground";
import { FREE } from "./rooms";
import { apart } from "./wayRound";

/** Somebody's way to a place, what they do there for so many seconds, and their way back; before they set off they may take so long to get to their feet. */
export interface Trip {
  readonly id: string;
  readonly rises?: number;
  readonly there: readonly Footing[];
  readonly stays: number;
  readonly back: readonly Footing[];
  /** The room they take on their way, and there; as much as anybody's when left out. */
  readonly rooms?: { readonly walking: Room; readonly there: Room };
}

/** Nobody whose room isn't known comes nearer to another such one than this, in metres. */
const NEAREST = 0.45;
const ANYBODY = roundRoom((NEAREST - FREE) / 2, 1.8);
/** Whether they do is looked at this many times a second. */
export const LOOKS = 10;
/** They set off one after another, so far apart, and each waits this much longer until the way is clear, up to a longest, in seconds. */
export const APART = 0.25;
const WAITS = 0.25;
const LONGEST = 120;

/** Where somebody is at each look, `LOOKS` of them a second, from when they set off until they are back. */
export type Track = readonly GroundPoint[];
/** The room somebody takes at each look. */
export type Takes = readonly Taken[];

/** When somebody gets to their feet, and when they set off, in seconds. */
export interface Turn {
  readonly rises: number;
  readonly setsOff: number;
}

/** Everybody on their way, so that nobody walks into anybody: whoever has a clear way goes before those who still wait for theirs. */
export class Turns {
  private going: readonly { readonly id: string; readonly track: Takes; readonly from: number }[] = [];

  /** When it is somebody's turn, no sooner than `from`: once nobody already on their way comes too near. Until then they wait on their feet, or, where they would be in somebody's way, as they are. */
  after(from: number, trip: Trip): Turn {
    const { rises = 0 } = trip;
    const way = trackOf(trip);
    this.going = this.going.filter((other) => other.id !== trip.id && other.from + other.track.length / LOOKS > from);
    let turn: Turn = { rises: from, setsOff: from + rises };
    let found: Turn | null = null;
    for (let waits = 0; waits < LONGEST && !found; waits += WAITS) {
      turn = { rises: from + waits, setsOff: from + waits + rises };
      const ways = [{ rises: from, setsOff: turn.setsOff }, turn];
      if (this.isClear(way, turn.setsOff) && this.isClearOnceThere(way, turn.setsOff)) found = ways.find((each) => this.isClear(upUntil(trip, each), each.rises)) ?? null;
    }
    const taken = found ?? turn;
    this.going = [...this.going, { id: trip.id, track: [...upUntil(trip, taken), ...way], from: taken.rises }];
    return taken;
  }

  /** Has whoever sets off from now on keep clear of something that takes so much room and goes these ways from `from` on, and waits for nobody. */
  giveWayTo(id: string, tracks: readonly Track[], room: Room, from: number): void {
    this.going = [...this.going.filter((other) => other.id !== id), ...tracks.map((track) => ({ id, track: takesAlong(track, room), from }))];
  }

  /** Whether somebody could set off at once, from then on, and come too near to nobody on their way. */
  isClearFor(from: number, trip: Trip): boolean {
    return this.isClear(trackOf(trip), from, trip.id);
  }

  private isClear(track: Takes, from: number, but?: string): boolean {
    return !this.going.some((other) => other.id !== but && meets(track, from, other.track, other.from));
  }

  private isClearOnceThere(track: Takes, from: number): boolean {
    return !this.going.some((other) => endsInTheWay(track, from, other.track, other.from));
  }
}

/** When each of them sets off, in seconds from the first. */
export function takingTurns(trips: readonly Trip[]): readonly number[] {
  const turns = new Turns();
  return trips.map((trip, index) => turns.after(index * APART, trip).setsOff);
}

/** The room somebody takes at a moment of their way, worked out once somebody else comes near them there. */
class Taken {
  readonly at: Placed;
  private readonly own: Room;
  private readonly reach: number;
  private placed: Room | null = null;

  constructor(at: Placed, own: Room, reach: number) {
    this.at = at;
    this.own = own;
    this.reach = reach;
  }

  meets(other: Taken): boolean {
    return apart(this.at, other.at) < this.reach + other.reach + FREE && between(this.room, other.room) < FREE;
  }

  private get room(): Room {
    return this.placed ??= roomAt(this.own, this.at);
  }
}

export const taking = (room: Room): (at: Placed) => Taken => {
  const reach = reachOf(room);
  return (at) => new Taken(at, room, reach);
};

/** What something takes along its way that has neither front nor back. */
export const takesAlong = (track: Track, room: Room): Takes => track.map((at) => ({ ...at, heading: 0 })).map(taking(room));

/** Whether two who are both looked at from now on ever come too near to each other; whoever is done stays where they are. */
export const willMeet = (one: Takes, other: Takes): boolean => one.some((at, look) => (other[look] ?? other.at(-1))?.meets(at) ?? false);

function trackOf({ there, stays, back, rooms = { walking: ANYBODY, there: ANYBODY } }: Trip): Takes {
  const every = FOOTINGS_A_SECOND / LOOKS;
  const looks = (footings: readonly Footing[]) => footings.filter((_, index) => index % every === 0).map(taking(rooms.walking));
  return [...looks(there), ...waiting(stays, there.at(-1) ?? back[0]).map(taking(rooms.there)), ...looks(back)];
}

/** Where somebody is from when they get up until they set off. */
const upUntil = ({ there, rooms }: Trip, { rises, setsOff }: Turn): Takes => waiting(setsOff - rises, there[0]).map(taking(rooms?.walking ?? ANYBODY));

const waiting = (seconds: number, place: Footing | undefined): readonly Footing[] => (place ? Array.from({ length: Math.round(seconds * LOOKS) }, () => place) : []);

/** Whether two come too near to each other while both are on their way. Each has nobody in their way at either end. */
function meets(one: Takes, oneFrom: number, other: Takes, otherFrom: number): boolean {
  const later = Math.round((oneFrom - otherFrom) * LOOKS);
  return one.some((at, look) => other[look + later]?.meets(at));
}

/** Whether somebody who comes to stand where this way ends is in the way of one who set off before them, and passes there later. */
function endsInTheWay(one: Takes, oneFrom: number, other: Takes, otherFrom: number): boolean {
  const end = one.at(-1);
  const arrived = Math.max(0, Math.round((oneFrom - otherFrom) * LOOKS) + one.length);
  return end !== undefined && other.slice(arrived).some((at) => at.meets(end));
}
