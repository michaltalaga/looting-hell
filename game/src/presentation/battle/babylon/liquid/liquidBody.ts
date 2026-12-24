import type { LiquidKind } from "../../../../domain/model/battlefield";
import type { Point } from "../../../../domain/battle/point";

/** How a liquid lies at a spot of the ground. */
export interface Lie {
  /** How far it is to the nearest shore, in metres: more than 0 in the liquid, less than 0 on the bank. */
  readonly shore: number;
  /** How deep the liquid gets here once well away from the shore, in metres. */
  readonly bed: number;
  /** Which way it runs, and how fast next to the others of its kind: about 1 in the middle of a stream. */
  readonly flow: Point;
}

/** A liquid that lies on the ground, such as a river or a pool. */
export interface LiquidBody {
  readonly kind: LiquidKind;
  /** How high above the ground its surface is, in metres. */
  readonly height: number;
  readonly boils: boolean;
  lieAt(at: Point): Lie;
}

/** How far up its banks a liquid wets the ground, in metres. */
export const WET_BANK = 0.55;

/** From 0 to 1 with no corner at either end. */
export function eased(share: number): number {
  const held = Math.max(0, Math.min(1, share));
  return held * held * (3 - 2 * held);
}
