import type { BattleFighter, BattleFighterId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import { metresBetween } from "../../domain/battle/point";
import type { Spot } from "../dom/coverings";
import type { SeenAt } from "./uprightUnder";
import { uprightUnder } from "./uprightUnder";

/** How tall a fighter is to the pointer, and how far to either side of them it still finds them, in metres: a little more than they fill, as nobody aims to the pixel. */
const TALL = 1.8;
const REACH = 0.45;
/** So near to the line up their middle it is on them, whoever else is near: then whoever stands in front is meant. The line ends as far under the top of their head, or somebody right behind them would be taken for them. */
const ON_THEM = 0.2;
/** How far from their feet the ground still counts as theirs, in metres: half a hex. */
const OWN_GROUND = 0.6;

/** Whoever of these is seen at a spot of the picture, anywhere from their soles to the top of their head, or stands on the ground there; null for nobody. */
export function fighterUnder(spot: Spot, ground: Point | null, fighters: readonly BattleFighter[], seenAt: SeenAt): BattleFighterId | null {
  const standing = fighters.filter(isStanding);
  const pointedAt = standing.flatMap(({ id, at }) => {
    const seen = uprightUnder(spot, { at, line: TALL - ON_THEM, reach: REACH }, seenAt);
    return seen ? [{ id, beside: Math.max(0, seen.beside - ON_THEM * seen.foot.perMetre), feet: seen.foot }] : [];
  });
  const [seen] = pointedAt.toSorted((one, other) => one.beside - other.beside || other.feet.y - one.feet.y);
  if (seen || !ground) return seen?.id ?? null;
  const metres = ({ at }: BattleFighter) => metresBetween(at, ground);
  const [nearest] = standing.toSorted((one, other) => metres(one) - metres(other));
  return nearest && metres(nearest) <= OWN_GROUND ? nearest.id : null;
}
