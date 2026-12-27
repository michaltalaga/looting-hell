import type { GroundPoint, Standing } from "../../road/ground";
import { bedRoom } from "../inTheWay";
import { standsBy } from "../placesRound";
import { FREE } from "../rooms";
import { BED_MOVES, besideBed, getsInto, getsOutOf, isLying, SIDES } from "../upAndDown";
import type { Side } from "../upAndDown";
import { apart } from "../wayRound";
import type { Around, Posture } from "./posture";

/** Each metre that somebody has to step aside from a bed's edge, as round whoever kneels there, is as bad as a way so many metres longer. */
const STEPS_ASIDE = 8;

/** The sides of a bed to get in or out on: first the one with more room, or, with room enough on both, where one needn't step far aside, and the one nearer to where one comes from or goes to. */
function sidesOf(bed: Standing, other: GroundPoint, { room, taken }: Around): readonly { readonly side: Side; readonly place: Standing }[] {
  const sides = SIDES.map((side) => {
    const edge = besideBed(bed, side);
    const by = standsBy(edge, room, taken);
    return { side, ...by, far: apart(by.place, other) + STEPS_ASIDE * apart(by.place, edge) };
  });
  return sides.toSorted((one, two) => Math.min(two.free, FREE) - Math.min(one.free, FREE) || one.far - two.far);
}

/** Lying in a bed: they get out over one of its sides, and in as well. */
export const IN_BED: Posture = {
  isShownBy: isLying,
  moves: BED_MOVES,
  isBeside: true,
  on: bedRoom,
  getsUp: (from, bound, around) => sidesOf(from, bound, around).map(({ side, place }) => ({ by: place, acts: getsOutOf(from, side, place, from.pose.raised) })),
  standsUpThere: () => [],
  goesDown: (place, from, around) => sidesOf(place, from, around).map(({ side, place: by }) => ({ by, acts: (there) => getsInto(place, side, there) })),
};
