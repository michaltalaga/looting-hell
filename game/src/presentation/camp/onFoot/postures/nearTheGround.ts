import { standsBy } from "../placesRound";
import { goesDown, isLow, standsUp } from "../upAndDown";
import type { Posture } from "./posture";

/** Sitting or kneeling: they stand up right by it, and come to stand there before they go down. */
export const NEAR_THE_GROUND: Posture = {
  isShownBy: isLow,
  moves: [],
  isBeside: true,
  on: null,
  getsUp(from, _bound, { room, taken }) {
    const { place } = standsBy(from, room, taken);
    return [{ by: place, acts: [standsUp(from, place)] }];
  },
  standsUpThere: (from, at) => [standsUp(from, at)],
  goesDown: (place, _from, { room, taken }) => [{ by: standsBy(place, room, taken).place, acts: (there) => [goesDown(there, place)] }],
};
