import type { Stance } from "../performer";
import { isSamePlace } from "../samePlace";
import type { Floor } from "./floor";
import { loftOf } from "./loft";

const NOTHING_TO_DO: readonly never[] = [];

/** The ground: nobody has to get onto it, or down. */
const THE_GROUND: Floor = {
  moves: [],
  shows: [],
  fromTheGround: (stance) => stance,
  *getsDown() {
    yield* NOTHING_TO_DO;
    return NOTHING_TO_DO;
  },
  *getsOnto() {
    yield* NOTHING_TO_DO;
    return NOTHING_TO_DO;
  },
};

/** What somebody is on. */
export const floorOf = ({ loft }: Stance): Floor => (loft ? loftOf(loft) : THE_GROUND);

/** Whether two are both on the ground, or on one loft. */
export const areOnOneFloor = ({ loft }: Stance, other: Stance): boolean => (loft && other.loft ? isSamePlace(loft, other.loft) : loft === other.loft);
