import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import type { GroundPoint } from "../../camp/road/ground";
import { apart } from "./wayRound";

/** Somebody's way to a place, what they do there for so many seconds, and their way back. */
export interface Trip {
  readonly id: string;
  readonly there: readonly Footing[];
  readonly stays: number;
  readonly back: readonly Footing[];
}

/** People on the move come no nearer to each other than this, in metres. */
const NEAREST = 0.45;
/** Whether they do is looked at this many times a second. */
const LOOKS = 10;
/** They set off one after another, so far apart, and each waits this much longer until the way is clear, up to a longest, in seconds. */
const APART = 0.25;
const WAITS = 0.25;
const LONGEST = 60;

/** Where somebody is at each look, from when they set off until they are back. */
type Track = readonly GroundPoint[];

/** When each of them sets off, in seconds from the first, so that nobody walks into anybody: whoever has a clear way goes before those who still wait for theirs. */
export function takingTurns(trips: readonly Trip[]): readonly number[] {
  const going: { readonly track: Track; readonly from: number }[] = [];
  return trips.map((trip, index) => {
    const track = trackOf(trip);
    let from = index * APART;
    const latest = from + LONGEST;
    while (from < latest && going.some((other) => meets(track, from, other.track, other.from))) from += WAITS;
    going.push({ track, from });
    return from;
  });
}

function trackOf({ there, stays, back }: Trip): Track {
  const every = FOOTINGS_A_SECOND / LOOKS;
  const looks = (footings: readonly Footing[]) => footings.filter((_, index) => index % every === 0);
  const place = there.at(-1) ?? back[0];
  return [...looks(there), ...(place ? Array.from({ length: Math.round(stays * LOOKS) }, () => place) : []), ...looks(back)];
}

/** Whether two come too near to each other while both are on their way. Each has nobody in their way at either end. */
function meets(one: Track, oneFrom: number, other: Track, otherFrom: number): boolean {
  const later = Math.round((oneFrom - otherFrom) * LOOKS);
  return one.some((at, look) => {
    const with_ = other[look + later];
    return with_ !== undefined && apart(at, with_) < NEAREST;
  });
}
