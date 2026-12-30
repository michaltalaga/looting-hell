import type { Bearers } from "../stretcher";

type Bearer = keyof Bearers<unknown>;
type Moves = Readonly<Record<"standing" | "walking" | "aside" | "lowering", string>>;

/** The moves one of the two who carry a stretcher needs whatever comes of it: how they stand and walk with it, step aside, and bend down to it. */
export function movesOf(bearer: Bearer): Moves & { readonly all: readonly string[] } {
  const standing = `bear-${bearer}`;
  const moves: Moves = { standing, walking: `${standing}-walk`, aside: `${standing}-aside`, lowering: `${standing}-lower` };
  return { ...moves, all: Object.values(moves) };
}

/** Those of the one in front once they have turned round to the stretcher: what the one behind does, the other way round. */
export const FACING_IT = { standing: "bear-facing", aside: "bear-facing-aside", lowering: "bear-facing-lower" } as const;

/** The moves that take them along their way. */
export const BEARERS_WALKS: readonly string[] = [movesOf("front").walking, movesOf("rear").walking];
