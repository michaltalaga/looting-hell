import { LIE_IN_SIGHT } from "../routes";
import type { Bearers } from "../stretcher";

/** Somebody who fell in battle and is brought home. Where to is said by the kind of place they are bound for (`restingPlace.ts`), whose own word for them holds more. */
export interface Brought {
  readonly id: string;
}

/** Those who can carry, by their ids: some come out of the gate of Hell with whoever they carry, others fetch them from there. */
export interface Hands {
  readonly inHell: readonly string[];
  readonly inCamp: readonly string[];
  /** Whether those from the camp stand ready at the gate, as somebody was expected home; or else they walk up there first. */
  readonly areReady: boolean;
}

/** So many are carried at once, at most: as many as can lie in sight at the gate of Hell. */
export const AT_ONCE = LIE_IN_SIGHT;
/** How many hands it takes to bring so many home. */
export const handsFor = (brought: number): number => 2 * Math.min(brought, AT_ONCE);
export const BEARERS = ["front", "rear"] as const;

/** Somebody brought home by two: whether those fetch them from the gate of Hell, and stand ready there already. */
export interface Trip {
  readonly brought: Brought;
  readonly bearers: Bearers<string>;
  readonly isFetched: boolean;
  readonly isExpected: boolean;
}

/** Who is brought home by whom, in the order they go down the road: first those whose bearers stand ready at the gate of Hell. Those bound for the same kind of place stay in the order given, as nobody can be carried past whoever lies before them. */
export function tripsOf(brought: readonly Brought[], hands: Hands, areBoundAlike: (one: Brought, other: Brought) => boolean): readonly Trip[] {
  const pairs = pairsOf(hands).slice(0, Math.min(brought.length, AT_ONCE));
  const carried = brought.slice(brought.length - pairs.length);
  const trips = carried.map((each, index): Trip => {
    const bearers = pairs[index] as Bearers<string>;
    const isFetched = BEARERS.some((bearer) => hands.inCamp.includes(bearers[bearer]));
    return { brought: each, bearers, isFetched, isExpected: isFetched && hands.areReady };
  });
  const inTurn = [...trips.filter(({ isExpected }) => isExpected), ...trips.filter(({ isExpected }) => !isExpected)];
  return inTurn.map((trip, index) => {
    const before = inTurn.slice(0, index).filter((other) => areBoundAlike(other.brought, trip.brought));
    return { ...trip, brought: carried.filter((each) => areBoundAlike(each, trip.brought))[before.length] ?? trip.brought };
  });
}

/** Two for each stretcher: those in Hell together, and those in the camp; last of all one of each, where both are left over. */
function pairsOf({ inHell, inCamp }: Hands): readonly Bearers<string>[] {
  const inTwos = (ids: readonly string[]) => Array.from({ length: Math.floor(ids.length / 2) }, (_, pair) => ({ front: ids[pair * 2] as string, rear: ids[pair * 2 + 1] as string }));
  const leftOver = (ids: readonly string[]) => ids.slice(ids.length - (ids.length % 2));
  return [...inTwos(inHell), ...inTwos(inCamp), ...inTwos([...leftOver(inHell), ...leftOver(inCamp)])];
}
