import type { Point } from "../../domain/battle/point";
import type { Spot } from "../dom/coverings";
import type { SeenSpot } from "./pickOnBoard";

/** Where a spot this many metres over a place on the board is seen in the picture; null behind the viewer. */
export type SeenAt = (at: Point, height: number) => SeenSpot | null;

/** Something on the board that the pointer finds by a line up its middle, in metres: how high that goes, and how far to either side of it is still on it. */
export interface Upright {
  readonly at: Point;
  readonly line: number;
  readonly reach: number;
}

/** Never less than this many pixels to either side, however far off it is. */
const LEAST_REACH = 14;

/** How far a spot of the picture is from the line up this, in pixels, and where that begins; null for a spot that isn't on it, or where it isn't seen. */
export function uprightUnder(spot: Spot, { at, line, reach }: Upright, seenAt: SeenAt): { readonly beside: number; readonly foot: SeenSpot } | null {
  const [foot, top] = [seenAt(at, 0), seenAt(at, line)];
  if (!foot || !top) return null;
  const beside = distanceTo(spot, foot, top);
  return beside <= Math.max(reach * foot.perMetre, LEAST_REACH) ? { beside, foot } : null;
}

/** How far a spot is from the line between two others, which ends at them. */
export function distanceTo(spot: Spot, from: Spot, to: Spot): number {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const along = Math.min(1, Math.max(0, ((spot.x - from.x) * x + (spot.y - from.y) * y) / (x * x + y * y || 1)));
  return Math.hypot(spot.x - from.x - x * along, spot.y - from.y - y * along);
}
