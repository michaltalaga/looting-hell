import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import type { GroundPoint } from "../road/ground";
import { apart } from "./wayRound";

/** Somebody's way to a place, what they do there for so many seconds, and their way back; before they set off they may take so long to get to their feet. */
export interface Trip {
  readonly id: string;
  readonly rises?: number;
  readonly there: readonly Footing[];
  readonly stays: number;
  readonly back: readonly Footing[];
}

/** People on the move come no nearer to each other than this, in metres. */
const NEAREST = 0.45;
/** Whether they do is looked at this many times a second. */
const LOOKS = 10;
/** They set off one after another, so far apart, and each waits this much longer until the way is clear, up to a longest, in seconds. */
export const APART = 0.25;
const WAITS = 0.25;
const LONGEST = 60;

/** Where somebody is at each look, from when they set off until they are back. */
type Track = readonly GroundPoint[];

/** When somebody gets to their feet, and when they set off, in seconds. */
export interface Turn {
  readonly rises: number;
  readonly setsOff: number;
}

/** Everybody on their way, so that nobody walks into anybody: whoever has a clear way goes before those who still wait for theirs. */
export class Turns {
  private going: readonly { readonly id: string; readonly track: Track; readonly from: number }[] = [];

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
      if (this.isClear(way, turn.setsOff)) found = ways.find((each) => this.isClear(upUntil(trip, each), each.rises)) ?? null;
    }
    const taken = found ?? turn;
    this.going = [...this.going, { id: trip.id, track: [...upUntil(trip, taken), ...way], from: taken.rises }];
    return taken;
  }

  private isClear(track: Track, from: number): boolean {
    return !this.going.some((other) => meets(track, from, other.track, other.from));
  }
}

/** When each of them sets off, in seconds from the first. */
export function takingTurns(trips: readonly Trip[]): readonly number[] {
  const turns = new Turns();
  return trips.map((trip, index) => turns.after(index * APART, trip).setsOff);
}

function trackOf({ there, stays, back }: Trip): Track {
  const every = FOOTINGS_A_SECOND / LOOKS;
  const looks = (footings: readonly Footing[]) => footings.filter((_, index) => index % every === 0);
  return [...looks(there), ...waiting(stays, there.at(-1) ?? back[0]), ...looks(back)];
}

/** Where somebody is from when they get up until they set off. */
const upUntil = ({ there }: Trip, { rises, setsOff }: Turn): Track => waiting(setsOff - rises, there[0]);

const waiting = (seconds: number, place: GroundPoint | undefined): Track => (place ? Array.from({ length: Math.round(seconds * LOOKS) }, () => place) : []);

/** Whether two come too near to each other while both are on their way. Each has nobody in their way at either end. */
function meets(one: Track, oneFrom: number, other: Track, otherFrom: number): boolean {
  const later = Math.round((oneFrom - otherFrom) * LOOKS);
  return one.some((at, look) => {
    const with_ = other[look + later];
    return with_ !== undefined && apart(at, with_) < NEAREST;
  });
}
