import { eased, shareOf } from "../../../../domain/shares";
import type { GroundPoint, Standing } from "../../road/ground";
import { turnedBetween, turnToward } from "../../road/ground";
import type { Bearer } from "../stretcher";

/** Their moves turn them so far to a side, in degrees, from the feet up to the eyes (`pipeline/handling/spilling.py`): whatever is less far round they turn to by as much less. */
const TURNS = 104;

/** From where to where along a way somebody can't take their eyes off something, in metres: from where they begin to turn to it and are quite turned to it, and from where to where they turn away again. */
export interface Stares {
  readonly from: number;
  readonly whole: number;
  readonly until: number;
  readonly back: number;
}

const stareOf = (bearer: Bearer, side: "left" | "right") => `bear-${bearer}-stare-${side}`;
export const staresOf = (bearer: Bearer): readonly string[] => [stareOf(bearer, "left"), stareOf(bearer, "right")];

/** How one with a stretcher who walks here is turned to something at the waist, so far along the way. */
export function turnedTo(what: GroundPoint, bearer: Bearer, at: Standing, along: number, { from, whole, until, back }: Stares): { readonly clip: string; readonly share: number } {
  const round = turnedBetween(at.turn, turnToward(at, what));
  const looks = eased(shareOf(along, from, whole)) * (1 - eased(shareOf(along, until, back)));
  return { clip: stareOf(bearer, round > 0 ? "left" : "right"), share: looks * Math.min(1, Math.abs(round) / TURNS) };
}
