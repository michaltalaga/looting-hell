import type { Room } from "../../battle/room/room";
import { between, reachOf, roomAt, roundRoom } from "../../battle/room/room";
import type { Footing, Placed } from "../../figures/footwork";
import { FOOTINGS_A_SECOND } from "../../figures/footwork";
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
  /** The room taken for good by what they come to lie on, where it stands: they go down onto it from beside it. */
  readonly bed?: Room;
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
/** Once their way is clear they may still wait for the moment when they come to be least in step with others: each so much later is tried, for as long as waiting isn't worse than the best one yet, up to a longest, in seconds. */
const HESITATES = 0.1;
const LONGEST_HESITATION = 3;
/** Two are in step while their rounds of steps are less than this share of one apart: the nearer, the more, and wholly from so near on, where nobody sees a difference any more. Whose steps show less than so much is about to stop, or has only just set off, and whoever is further off than this isn't seen with them, in metres. */
const IN_STEP = 0.2;
const WHOLLY = 0.08;
const STEPS_SHOW = 0.5;
const SEEN_WITH = 5;
/** To be in step with somebody for so many seconds on end is as bad as their cube, so rather with several for a moment than with one all along; each second of waiting is as bad as this. */
const LONGER_IS_WORSE = 3;
const WAITING = 10;

/** Where somebody is at each look, `LOOKS` of them a second, from when they set off until they are back. */
export type Track = readonly GroundPoint[];
/** The room somebody takes at each look. */
export type Takes = readonly Taken[];

/** When somebody gets to their feet, and when they set off, in seconds. */
export interface Turn {
  readonly rises: number;
  readonly setsOff: number;
}

/** The room somebody takes on their way, and since when they are on it. */
interface OnTheWay {
  readonly id: string;
  readonly track: Takes;
  readonly from: number;
}

/** Everybody on their way, so that nobody walks into anybody: whoever has a clear way goes before those who still wait for theirs. */
export class Turns {
  private going: readonly OnTheWay[] = [];
  /** What others keep clear of and that waits for nobody, by its id. */
  private readonly passing = new Map<string, readonly OnTheWay[]>();

  /** When it is somebody's turn, no sooner than `from`: once nobody already on their way comes too near. Until then they wait on their feet, or, where they would be in somebody's way, as they are. */
  after(from: number, trip: Trip): Turn {
    const { rises = 0 } = trip;
    const way = trackOf(trip);
    this.going = this.going.filter((other) => other.id !== trip.id && other.from + other.track.length / LOOKS > from);
    const { waits, turn } = this.firstClear(from, trip, way);
    const taken = turn ? this.outOfStep(turn, from, waits, trip, way) : { rises: from + waits, setsOff: from + waits + rises };
    const until = upUntil(trip, taken);
    // Counted back from when they set off, so that their steps are where they will be, to the moment.
    this.going = [...this.going, { id: trip.id, track: [...until, ...way], from: taken.setsOff - until.length / LOOKS }];
    return taken;
  }

  /** How long they wait until their way is clear, and their turn then; null if it never is, however long they wait. */
  private firstClear(from: number, trip: Trip, way: Takes): { readonly waits: number; readonly turn: Turn | null } {
    let waits = 0;
    let turn = this.clearTurn(from, waits, trip, way);
    while (!turn && waits < LONGEST) turn = this.clearTurn(from, waits += WAITS, trip, way);
    return { waits, turn };
  }

  /** Their turn if they set off after waiting for so long: on their feet, or else as they are. Null where they would come too near to somebody. */
  private clearTurn(from: number, waits: number, trip: Trip, way: Takes): Turn | null {
    const setsOff = from + waits + (trip.rises ?? 0);
    if (!this.isClear(way, setsOff, trip.id) || !this.isClearOnceThere(trip, way, setsOff)) return null;
    return [{ rises: from, setsOff }, { rises: from + waits, setsOff }].find((each) => this.isClear(upUntil(trip, each), each.rises, trip.id)) ?? null;
  }

  /** The turn, or one a moment later, that has them least in step with those already on their way. */
  private outOfStep(turn: Turn, from: number, waits: number, trip: Trip, way: Takes): Turn {
    let [best, least] = [turn, Infinity];
    for (let longer = 0; longer <= LONGEST_HESITATION && longer * WAITING < least; longer += HESITATES) {
      const bad = this.going.reduce((sum, other) => sum + stepsAlike(way, turn.setsOff + longer, other.track, other.from) ** LONGER_IS_WORSE, longer * WAITING);
      const later = bad < least ? (longer === 0 ? turn : this.clearTurn(from, waits + longer, trip, way)) : null;
      if (later) [best, least] = [later, bad];
    }
    return best;
  }

  /** Has somebody who walks already go this way from then on, whoever comes near, as they can't wait for their turn, and their old way until then. */
  goesOn(from: number, trip: Trip): Turn {
    const untilThen = (other: OnTheWay): OnTheWay => (other.id === trip.id ? { ...other, track: other.track.slice(0, Math.max(0, Math.round((from - other.from) * LOOKS))) } : other);
    this.going = [...this.going.map(untilThen), { id: trip.id, track: trackOf(trip), from }];
    return { rises: from, setsOff: from };
  }

  /** Has whoever sets off from now on keep clear of something that takes so much room and goes these ways from `from` on, and waits for nobody. */
  giveWayTo(id: string, tracks: readonly Track[], room: Room, from: number): void {
    const passing = tracks.map((track) => ({ id, track: takesAlong(track, room), from }));
    this.going = [...this.going.filter((other) => other.id !== id), ...passing];
    this.passing.set(id, passing);
  }

  /** Whether something that waits for nobody has still to come by here from then on; not what comes to stand here itself. */
  isToBePassed(room: Room, from: number): boolean {
    const here = taking(room)(HERE);
    return [...this.passing.values()].some((tracks) => {
      return tracks.some((track) => passesBy(here, from, track)) && !tracks.some(({ track }) => track.at(-1)?.meets(here));
    });
  }

  /** For how long, in seconds, somebody who set off at once, from then on, would be too near to somebody on their way, or in anybody's where they come to stay; 0 where their way is clear, and but for those who are about to go another way than is known. */
  nearOthersFor(from: number, trip: Trip, but: readonly string[] = []): number {
    const way = trackOf(trip);
    const [end, arrives] = this.endOf(trip, way, from);
    const looks = this.going.filter(({ id }) => id !== trip.id && !but.includes(id)).reduce((sum, other) => sum + timesMet(way, from, other) + (end ? timesPassed(end, arrives, other) : 0), 0);
    return looks / LOOKS;
  }

  private isClear(track: Takes, from: number, but?: string): boolean {
    return !this.going.some((other) => other.id !== but && meets(track, from, other));
  }

  /** Whether nobody already on their way is still to pass by where somebody who sets off then comes to stay. */
  private isClearOnceThere(trip: Trip, way: Takes, from: number): boolean {
    const [end, arrives] = this.endOf(trip, way, from);
    return !end || !this.going.some((other) => other.id !== trip.id && passesBy(end, arrives, other));
  }

  /** What somebody who sets off then takes where they come to stay, and from when on. */
  private endOf({ bed, stays }: Trip, way: Takes, from: number): readonly [Taken | undefined, number] {
    return [bed ? taking(bed)(HERE) : way.at(-1), from + way.length / LOOKS - (bed ? stays : 0)];
  }
}

/** When each of them sets off, in seconds from the first. */
export function takingTurns(trips: readonly Trip[]): readonly number[] {
  const turns = new Turns();
  return trips.map((trip, index) => turns.after(index * APART, trip).setsOff);
}

/** The room somebody takes at a moment of their way, worked out once somebody else comes near them there. */
class Taken {
  readonly at: Placed & Partial<Footing>;
  private readonly own: Room;
  private readonly reach: number;
  private placed: Room | null = null;

  constructor(at: Placed & Partial<Footing>, own: Room, reach: number) {
    this.at = at;
    this.own = own;
    this.reach = reach;
  }

  meets(other: Taken): boolean {
    return this.isNear(other, 0) && between(this.room, other.room) < FREE;
  }

  /** Whether the two are so near that they might meet, or would if either were nearer by so many metres. */
  isNear(other: Taken, by: number): boolean {
    return apart(this.at, other.at) < this.reach + other.reach + FREE + by;
  }

  private get room(): Room {
    return this.placed ??= roomAt(this.own, this.at);
  }
}

/** Where a room is that is placed already. */
export const HERE: Placed = { x: 0, z: 0, heading: 0 };

export const taking = (room: Room): (at: Placed & Partial<Footing>) => Taken => {
  const reach = reachOf(room);
  return (at) => new Taken(at, room, reach);
};

/** What something takes along its way that has neither front nor back. */
export const takesAlong = (track: Track, room: Room): Takes => track.map((at) => ({ ...at, heading: 0 })).map(taking(room));

/** Whether two who are both looked at from now on ever come too near to each other, or would if one of them were so many looks `late`; whoever is done stays where they are. */
export const willMeet = (one: Takes, other: Takes, late = 0): boolean => everSo(one, other, late, (mine, theirs) => theirs.meets(mine));

/** How far any of several that go along together ever is from the first of them, in metres. */
export const spreadOf = ([first = [], ...others]: readonly Track[]): number => others.reduce((far, track) => track.reduce((most, at, look) => Math.max(most, apart(at, first[look] ?? at)), far), 0);

/** The same of any of several that go along together, which `spread` no further than that. */
export function willMeetAny(together: readonly Takes[], spread: number, other: Takes, late = 0): boolean {
  const [first] = together;
  // Nearly everybody is far off all the time, which one look at the first tells of all.
  return first !== undefined && everSo(first, other, late, (mine, theirs) => theirs.isNear(mine, spread)) && together.some((one) => willMeet(one, other, late));
}

/** After how many looks from now on any of several that go along together comes too near to this other one, whoever is done staying where they are; Infinity where none does within so many. */
export function firstMeeting(together: readonly Takes[], other: Takes, within: number): number {
  const meets = (one: Takes, look: number): boolean => {
    const [mine, theirs] = [one[look] ?? one.at(-1), other[look] ?? other.at(-1)];
    return mine !== undefined && theirs !== undefined && theirs.meets(mine);
  };
  for (let look = 0; look < within; look++) if (together.some((one) => meets(one, look))) return look;
  return Infinity;
}

/** Whether something is ever so of two at the same moment, or if one of them were so many looks early or late. */
function everSo(one: Takes, other: Takes, late: number, isSo: (mine: Taken, theirs: Taken) => boolean): boolean {
  const last = other.at(-1);
  if (!last) return false;
  for (const by of late === 0 ? [0] : [0, late, -late]) if (one.some((mine, look) => isSo(mine, other[Math.max(0, look + by)] ?? last))) return true;
  return false;
}

function trackOf({ there, stays, back, rooms = { walking: ANYBODY, there: ANYBODY } }: Trip): Takes {
  const every = FOOTINGS_A_SECOND / LOOKS;
  const looks = (footings: readonly Footing[]) => footings.filter((_, index) => index % every === 0).map(taking(rooms.walking));
  return [...looks(there), ...waiting(stays, there.at(-1) ?? back[0]).map(taking(rooms.there)), ...looks(back)];
}

/** Where somebody is from when they get up until they set off. */
const upUntil = ({ there, rooms }: Trip, { rises, setsOff }: Turn): Takes => waiting(setsOff - rises, there[0]).map(taking(rooms?.walking ?? ANYBODY));

const waiting = (seconds: number, place: Footing | undefined): readonly Footing[] => (place ? Array.from({ length: Math.round(seconds * LOOKS) }, () => place) : []);

/** Whether two come too near to each other while both are on their way. Each has nobody in their way at either end. */
const meets = (one: Takes, from: number, other: OnTheWay): boolean => beside(from, other, (at) => one.some((mine, look) => at(look)?.meets(mine)));

/** At how many looks they do. */
const timesMet = (one: Takes, from: number, other: OnTheWay): number => beside(from, other, (at) => one.filter((mine, look) => at(look)?.meets(mine)).length);

/** Asks something of where somebody on their way is at each look of whoever sets off then. */
function beside<T>(from: number, other: OnTheWay, asks: (at: (look: number) => Taken | undefined) => T): T {
  const later = Math.round((from - other.from) * LOOKS);
  return asks((look) => other.track[look + later]);
}

/** How long two are in step on end at the most, anywhere on their way, in seconds, those counted less in which they only nearly are. */
function stepsAlike(one: Takes, oneFrom: number, other: Takes, otherFrom: number): number {
  const later = (oneFrom - otherFrom) * LOOKS;
  const before = Math.floor(later);
  let [longest, onEnd] = [0, 0];
  for (const [look, { at }] of one.entries()) {
    const beside = other[look + before]?.at;
    const now = beside ? alike(at, beside, roundBetween(beside, other[look + before + 1]?.at ?? beside, later - before)) : 0;
    onEnd = now > 0 ? onEnd + now : 0;
    longest = Math.max(longest, onEnd);
  }
  return longest / LOOKS;
}

/** How far through their round of steps somebody is at a moment between two looks, which are a tenth of a round apart. */
function roundBetween({ round: before = 0 }: Partial<Footing>, { round: after = 0 }: Partial<Footing>, share: number): number {
  return (before + ((after - before + 1) % 1) * share) % 1;
}

/** How much two who walk beside each other are in step at a moment, from 0, not at all, to 1; the other is so far through their `round` of steps. */
function alike(one: Placed & Partial<Footing>, other: Placed & Partial<Footing>, round: number): number {
  if (Math.min(one.share ?? 0, other.share ?? 0) < STEPS_SHOW || apart(one, other) > SEEN_WITH) return 0;
  const off = Math.abs((one.round ?? 0) - round);
  return Math.min(1, Math.max(0, (IN_STEP - Math.min(off, 1 - off)) / (IN_STEP - WHOLLY)));
}

/** Whether somebody still comes too near to a place on their way from then on. */
const passesBy = (place: Taken, from: number, other: OnTheWay): boolean => stillToGo(other, from).some((at) => at.meets(place));

/** At how many looks they do. */
const timesPassed = (place: Taken, from: number, other: OnTheWay): number => stillToGo(other, from).filter((at) => at.meets(place)).length;

const stillToGo = ({ track, from: since }: OnTheWay, from: number): Takes => track.slice(Math.max(0, Math.round((from - since) * LOOKS)));
