import { apart, distanceTo } from "../../battle/room/lines";
import type { Room } from "../../battle/room/room";
import { between, nearTo, reachOf, roomAt } from "../../battle/room/room";
import type { Steps } from "../../figures/bitByBit";
import { atOnce } from "../../figures/bitByBit";
import type { Footing } from "../../figures/footwork";
import { FOOTINGS_A_SECOND } from "../../figures/footwork";
import type { GroundPoint, Standing } from "../road/ground";
import type { Gait } from "./rooms";
import { inTheWayOf } from "./rooms";
import type { Walker } from "./walking";
import { backwards, endOf, STEPS_BACK } from "./walking";
import type { Obstacle } from "./wayRound";
import { waysRound } from "./wayRound";

/**
 * How much further off everything somebody keeps than they must by how far they reach to their sides, in metres, tried in
 * turn: less where their shape allows it, as when what sticks out of one is on the far side of the other, and more where
 * their legs, which don't follow a line, would brush against something.
 */
const FURTHER_OFF = [-0.2, 0, 0.1, 0.2, 0.35] as const;
const NEAREST_TRIED = -FURTHER_OFF[0];
/** On each way, so many ways to step along it are tried: feet stray from it where they turn, each time to another side. */
const STEPS_TRIED = 5;
/** Touching no more than this, in metres at every look together, is as good as clear; and after so many ways in a row that are no better than one before, the next won't be either. */
export const HARDLY = 0.01;
const GIVES_UP = 20;
/** A way that takes a second longer is only better than one that touches something where it touches this much less, in metres at every look together: nobody goes round the whole cemetery for a sleeve. */
const A_SECOND_LONGER = 0.005;
/** Whatever they are in as they stand where they set off, and where they are bound, is none of their way's doing: they come out of it bit by bit, and are out for good so far from there, in metres. */
const WHERE_THEY_STAND = 0.5;
/** Whether somebody walks into something is looked at this many times a second; coming this near to it is walking into it, in metres, as they get a little nearer between two looks. */
const LOOKS = 10;
const BETWEEN_LOOKS = FOOTINGS_A_SECOND / LOOKS;
export const TOO_NEAR = 0.04;
/** And in between in a quick turn, where they are the deepest, so that nothing of them swings further than this unseen, in metres: whoever has a chest before them comes a good part of the way round with it between two looks. */
const SWINGS = 0.15;
/** Feet stray a little from a way along a fence or the edge of a grave where they turn, and that is no harm up to here, in metres. */
const STRAYS = 0.1;

/** Somebody who sets out: who, the room they take as they walk, and how they go about. */
export interface Goer {
  readonly id: string;
  readonly room: Room;
  readonly gait: Gait;
}

/** Steps somebody may take, and how deep they walk into anything, in metres, at every look together, `since` that footing: up to there they are the same whatever is tried, so no other try is any better for them; and how much further off everything their way `keeps` than it must (`FURTHER_OFF`). */
export interface Tried {
  readonly footings: readonly Footing[];
  readonly since: number;
  readonly touches: number;
  readonly keeps: number;
}

/** Somebody's steps to a place, clear of everything that takes these rooms: straight there, or else a step back first, from what they stand right before. Where there is no such way, those that come through the least. */
export const clearSteps = (...to: Parameters<typeof clearStepsTo>): readonly Footing[] => atOnce(clearStepsTo(...to));

/** The same, found bit by bit. */
export function* clearStepsTo(walker: Walker, goer: Goer, stands: Standing, to: Standing, taken: readonly Room[], on: OnTheWay = {}): Steps<readonly Footing[]> {
  const straight = yield* bestOf(stepsTried(walker, goer, stands, to, taken, on));
  if (straight && straight.touches <= HARDLY) return straight.footings;
  return (yield* bestOf(steppingBackFirst(walker, goer, stands, to, taken, on), straight))?.footings ?? [];
}

/** The same a step back from where somebody stands, no further than they need to. */
function* steppingBackFirst(walker: Walker, goer: Goer, stands: Standing, to: Standing, taken: readonly Room[], on: OnTheWay): Generator<Tried | null, void> {
  for (const far of STEPS_BACK) yield* stepsTried(walker, goer, stands, to, taken, { ...on, first: backwards(walker, goer.id, stands, far, goer.gait) });
}

/** The first steps that are clear of everything, or else those that touch the least; no more are worked out than that takes, and it may be left for later after each, and whenever none has been found yet. Once it `isDue`, the best so far will do. */
export function* bestOf<T extends Tried>(all: Iterable<T | null>, likeliest: T | null = null, isDue = () => false, givesUp = GIVES_UP): Steps<T | null> {
  let best = likeliest;
  let inVain = 0;
  if (best && (best.touches <= HARDLY || isDue())) return best;
  for (const tried of all) {
    if (!tried) {
      yield;
      continue;
    }
    inVain += 1;
    if (!best || badOf(tried) < badOf(best)) [best, inVain] = [tried, 0];
    if (best.touches <= HARDLY || inVain === givesUp || isDue()) break;
    yield;
  }
  return best;
}

const badOf = ({ footings, touches }: Tried): number => touches + (A_SECOND_LONGER * footings.length) / FOOTINGS_A_SECOND;

/** What is known of the way somebody is to go: what nobody walks through, however much room they take; places with nothing in the way between them, to be passed first; steps that come before all others, such as back from where they stand; those that come after, from wherever the others end, such as up to what they are to stand right before; and how much further off everything than it must a way there from somewhere near `keeps`, the best so far: that is tried first, as most of the way is the same. */
interface OnTheWay {
  readonly fences?: readonly Obstacle[] | undefined;
  readonly past?: readonly GroundPoint[];
  readonly first?: readonly Footing[];
  readonly last?: (from: Standing) => readonly Footing[];
  readonly keeps?: number | undefined;
}

/** Steps to a place that are worth a try, the likeliest first, each worked out as it is asked for, as that takes a while; null each time none has been found yet. */
export function* stepsTried(walker: Walker, { id, room, gait }: Goer, stands: Standing, to: Standing, taken: readonly Room[], { fences = [], past = [], first = [], last = () => [], keeps = FURTHER_OFF[0] }: OnTheWay = {}): Generator<Tried | null, void> {
  const from = endOf(first, stands);
  // A fence has no shape to come nearer to.
  const ways = waysRound(past.at(-1) ?? from, to, [...fences.map((fence) => ({ ...fence, clear: fence.clear + NEAREST_TRIED })), ...taken.flatMap((each) => inTheWayOf(room, each))]);
  let before: readonly GroundPoint[] = [];
  let touchedBefore = Infinity;
  for (const more of new Set([keeps, ...FURTHER_OFF])) {
    const way = ways(more);
    if (isAlike(way, before)) continue;
    before = way;
    let tried = 0;
    for (const steps of walker(id, from, way, { gait, turn: to.turn, past })) {
      const footings = steps && [...first, ...steps, ...last(endOf(steps, to))];
      const since = footings ? whereTheyPass(footings, past.at(-1)) : 0;
      const touches = footings ? touchesOn(footings, room, taken, since, fences) : 0;
      yield footings && { footings, since, touches, keeps: more };
      if (!footings) continue;
      tried += 1;
      // Two ways hardly apart are stepped along alike, and nothing is gained by going through all of that again.
      if (tried === STEPS_TRIED || (tried === 1 && Math.abs(touches - touchedBefore) < HARDLY)) break;
      if (tried === 1) touchedBefore = touches;
    }
  }
}

/** Which of these footings comes nearest to a place; the first when there is none to pass. */
function whereTheyPass(footings: readonly Footing[], place: GroundPoint | undefined): number {
  if (!place) return 0;
  return footings.reduce((nearest, at, index) => (apart(at, place) < apart(footings[nearest] as Footing, place) ? index : nearest), 0);
}

const isAlike = (one: readonly GroundPoint[], other: readonly GroundPoint[]): boolean => one.length === other.length && one.every(({ x, z }, index) => x === other[index]?.x && z === other[index].z);

/** How deep somebody walks into whatever takes these rooms, and past these fences, in metres, at every look together: a tight place can't be helped, but it is no reason to walk into something else on the way. */
export const touchesOn = (...on: Parameters<typeof touchedOn>): number => touchedOn(...on).reduce((sum, { deep }) => sum + deep, 0);

/** Where somebody walks into whatever takes these rooms, or nearer to one of these fences than one may, `since` that footing, and how deep at each look, in metres. */
export function touchedOn(footings: readonly Footing[], room: Room, taken: readonly Room[], since = 0, fences: readonly Obstacle[] = []): readonly { readonly at: Footing; readonly deep: number }[] {
  const [first, last] = [footings[0], footings.at(-1)];
  if (!first || !last) return [];
  const reach = reachOf(room);
  const past = (at: Footing) => fences.reduce((most, fence) => Math.max(most, fence.clear - STRAYS - distanceTo(fence, at)), 0);
  const deepAt = (at: Footing) => Math.max(past(at), TOO_NEAR - between(roomAt(room, at), nearTo(taken, at, reach + TOO_NEAR)));
  const looked = [...footings.keys()].filter((index) => index >= since && index % BETWEEN_LOOKS === 0);
  const looks = looked.map((index) => footings[index] as Footing);
  const [leaves, comes] = [excusedOnTheWayOut(first, deepAt(first), looks), excusedOnTheWayOut(last, deepAt(last), looks.toReversed()).toReversed()];
  return looks.map((at, index) => {
    const deep = Math.max(deepAt(at), ...swingsAfter(footings, looked[index] as number, reach).map(deepAt)) - Math.max(0, leaves[index] as number, comes[index] as number);
    return { at, deep: Math.max(0, deep) };
  }).filter(({ deep }) => deep > 0);
}

/** The footings between one look and the next that somebody who reaches so far to their sides is looked at as well, as they turn quickly there. */
function swingsAfter(footings: readonly Footing[], look: number, reach: number): readonly Footing[] {
  let swung = 0;
  return footings.slice(look + 1, look + BETWEEN_LOOKS).filter((at, index) => {
    swung += 2 * reach * Math.abs(Math.sin((at.heading - (footings[look + index] as Footing).heading) / 2));
    if (swung < SWINGS) return false;
    swung = 0;
    return true;
  });
}

/** How deep somebody may still be, at each look, in what they were in where they stood: less the further away they have been, so that nobody who has stepped back from it turns round into it again. */
function excusedOnTheWayOut(stood: GroundPoint, deep: number, looks: readonly GroundPoint[]): readonly number[] {
  let away = 0;
  return looks.map((at) => {
    away = Math.max(away, apart(stood, at));
    return deep * (1 - away / WHERE_THEY_STAND);
  });
}
