import { standsBy } from "../placesRound";
import { goesDown, isLow, standsUp } from "../upAndDown";
import type { Posture } from "./posture";
import { stepsBehind } from "./stepsBehind";

/** Sitting or kneeling: they stand up right by it, and come to stand there before they go down. Where what they take up as they go leaves them no room to turn there, as before a fence they knelt at, they may step back first. */
export const NEAR_THE_GROUND: Posture = {
  isShownBy: isLow,
  moves: [],
  isBeside: true,
  on: null,
  getsUp(from, _bound, around) {
    const { place } = standsBy(from, around.room, around.taken);
    const acts = [standsUp(from, place)];
    const { atOnce, behind } = stepsBehind(place, { ...around, room: around.walking });
    return [{ by: place, acts }, ...(atOnce ? [] : behind.slice(0, 1)).map(({ far }) => ({ by: place, acts, stepsBack: far }))];
  },
  standsUpThere: (from, at) => [standsUp(from, at)],
  goesDown: (place, _from, { room, taken }) => [{ by: standsBy(place, room, taken).place, acts: (there) => [goesDown(there, place)] }],
};
