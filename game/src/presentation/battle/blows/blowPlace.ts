import type { Spot } from "../../dom/coverings";
import type { CanvasBox } from "../pickBox";

/** How far this box, laid round a spot, has to be moved to be in sight, within the clear part of the picture. It stays where it is for a spot that is out of sight itself. */
export function broughtInto(clear: CanvasBox, { x, y }: Spot, box: CanvasBox): Spot {
  if (x < clear.left || x > clear.right || y < clear.top || y > clear.bottom) return { x: 0, y: 0 };
  return { x: within(clear.left - x - box.left, clear.right - x - box.right), y: within(clear.top - y - box.top, clear.bottom - y - box.bottom) };
}

/** The least move that is this much at least and this much at most; to its beginning where there is no room for both. */
function within(least: number, most: number): number {
  return Math.max(least, Math.min(most, 0));
}
