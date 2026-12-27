import type { BattleFighter, BattleFighterId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import { metresBetween } from "../../domain/battle/point";
import type { Spot } from "../dom/coverings";
import type { SeenSpot } from "./pickOnBoard";

/** How tall a fighter is to the pointer, and how far to either side of them it still finds them, in metres: a little more than they fill, as nobody aims to the pixel. */
const TALL = 1.8;
const REACH = 0.45;
/** So near to the line up their middle it is on them, whoever else is near: then whoever stands in front is meant. The line ends as far under the top of their head, or somebody right behind them would be taken for them. */
const ON_THEM = 0.2;
/** Never less than this many pixels to either side, however far off they are. */
const LEAST_REACH = 14;
/** How far from their feet the ground still counts as theirs, in metres: half a hex. */
const OWN_GROUND = 0.6;

/** Where a spot this many metres over a place on the board is seen in the picture; null behind the viewer. */
export type SeenAt = (at: Point, height: number) => SeenSpot | null;

/** Whoever of these is seen at a spot of the picture, anywhere from their soles to the top of their head, or stands on the ground there; null for nobody. */
export function fighterUnder(spot: Spot, ground: Point | null, fighters: readonly BattleFighter[], seenAt: SeenAt): BattleFighterId | null {
  const standing = fighters.filter(isStanding);
  const pointedAt = standing.flatMap(({ id, at }) => {
    const [feet, head] = [seenAt(at, 0), seenAt(at, TALL - ON_THEM)];
    if (!feet || !head) return [];
    const { perMetre: metre } = feet;
    const beside = distanceTo(spot, feet, head);
    return beside <= Math.max(REACH * metre, LEAST_REACH) ? [{ id, beside: Math.max(0, beside - ON_THEM * metre), feet }] : [];
  });
  const [seen] = pointedAt.toSorted((one, other) => one.beside - other.beside || other.feet.y - one.feet.y);
  if (seen || !ground) return seen?.id ?? null;
  const metres = ({ at }: BattleFighter) => metresBetween(at, ground);
  const [nearest] = standing.toSorted((one, other) => metres(one) - metres(other));
  return nearest && metres(nearest) <= OWN_GROUND ? nearest.id : null;
}

/** How far a spot is from the line between two others. */
function distanceTo(spot: Spot, from: Spot, to: Spot): number {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const along = Math.min(1, Math.max(0, ((spot.x - from.x) * x + (spot.y - from.y) * y) / (x * x + y * y || 1)));
  return Math.hypot(spot.x - from.x - x * along, spot.y - from.y - y * along);
}
