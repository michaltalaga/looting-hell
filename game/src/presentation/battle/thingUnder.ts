import type { Point } from "../../domain/battle/point";
import type { PropSize } from "../../domain/model/scenery";
import type { Spot } from "../space/spot";
import type { SeenAt } from "./uprightUnder";
import { uprightUnder } from "./uprightUnder";

/** A thing that lies on the board, as large as it is drawn. */
export interface SeenThing {
  /** Where it is taken up from. */
  readonly at: Point;
  /** Where its foot is seen, where that is another spot. */
  readonly seen?: Point;
  readonly size: PropSize;
}

/** Where the thing is taken up from that is seen at a spot of the picture, from its foot to its top, which may be over the ground of another cell behind it; null for none. */
export function thingUnder(spot: Spot, things: readonly SeenThing[], seenAt: SeenAt): Point | null {
  const pointedAt = things.flatMap(({ at, seen = at, size: { width, depth, height } }) => {
    const reach = Math.max(width, depth) / 2;
    const under = uprightUnder(spot, { at: seen, line: Math.max(0, height - reach), reach }, seenAt);
    return under ? [{ at, beside: under.beside }] : [];
  });
  return pointedAt.toSorted((one, other) => one.beside - other.beside)[0]?.at ?? null;
}
