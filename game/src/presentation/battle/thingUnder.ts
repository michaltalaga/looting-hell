import type { Point } from "../../domain/battle/point";
import type { PropSize } from "../../domain/model/battlefield";
import type { Spot } from "../dom/coverings";
import type { SeenAt } from "./uprightUnder";
import { uprightUnder } from "./uprightUnder";

/** A thing that lies on the board, as large as it is drawn. */
export interface SeenThing {
  readonly at: Point;
  readonly size: PropSize;
}

/** Where the thing lies that is seen at a spot of the picture, from its foot to its top, which may be over the ground of another cell behind it; null for none. */
export function thingUnder(spot: Spot, things: readonly SeenThing[], seenAt: SeenAt): Point | null {
  const pointedAt = things.flatMap(({ at, size: { width, depth, height } }) => {
    const reach = Math.max(width, depth) / 2;
    const seen = uprightUnder(spot, { at, line: Math.max(0, height - reach), reach }, seenAt);
    return seen ? [{ at, beside: seen.beside }] : [];
  });
  return pointedAt.toSorted((one, other) => one.beside - other.beside)[0]?.at ?? null;
}
