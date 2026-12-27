import { apart } from "../../battle/room/lines";
import type { GroundPoint } from "../road/ground";

/** Places nearer to each other than this are one, in metres. */
const SAME_PLACE = 0.2;

export const isSamePlace = (one: GroundPoint, other: GroundPoint): boolean => apart(one, other) < SAME_PLACE;

/** Whether one of these places is this one. */
export const isAmong = (places: readonly GroundPoint[], place: GroundPoint): boolean => places.some((other) => isSamePlace(other, place));
