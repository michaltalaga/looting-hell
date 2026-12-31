import type { Vector3 } from "../../space/vector3";
import type { Direction, Way } from "../campMoments";
import type { PiecedPart } from "./piecedPart";
import { strikesAt, strikesGround } from "./ways";

/** A piece that struck the ground or what stands there: what it was, where, and how wide it is, in metres. */
export interface Strike {
  readonly way: Way;
  readonly direction: Direction;
  readonly at: Vector3;
  readonly wide: number;
}

/** What is set down by hand, hung up or lit raises no dust; whatever falls does. */
const DUSTY: ReadonlySet<Way> = new Set(["rise", "stand", "lower"]);
export const raisesDust = ({ way, direction }: Pick<Strike, "way" | "direction">): boolean => (direction === "up" ? DUSTY.has(way) : way !== "kindle");

/** What a piece struck as it went on from being there so much of its way, `before`, to `now`, from 0 to 1; null while it strikes nothing. */
export function strikeBetween(part: PiecedPart, index: number, before: number, now: number): Strike | null {
  if (before === now) return null;
  const { way, room: { low, high } } = part.pieces[index] as PiecedPart["pieces"][number];
  const direction: Direction = now > before ? "up" : "down";
  const strikes = strikesAt(way, direction);
  if (before === strikes || strikes < Math.min(before, now) || strikes > Math.max(before, now)) return null;
  const y = strikesGround(way, direction) ? 0 : low[1];
  return { way, direction, at: part.inWorld([(low[0] + high[0]) / 2, y, (low[2] + high[2]) / 2]), wide: Math.max(high[0] - low[0], high[2] - low[2]) };
}
