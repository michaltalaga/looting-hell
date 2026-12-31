import type { Pose } from "../../road/poses";
import { AT_ITS_FIND } from "./atItsFind";
import { IN_BED } from "./inBed";
import { NEAR_THE_GROUND } from "./nearTheGround";
import { ON_ITS_HIND_LEGS } from "./onItsHindLegs";
import { ON_THEIR_FEET } from "./onTheirFeet";
import type { Posture } from "./posture";

/** All the ways to be somewhere in the camp; whoever is so in none of the others is on their feet. A new one is a line here. */
const POSTURES: readonly Posture[] = [IN_BED, AT_ITS_FIND, ON_ITS_HIND_LEGS, NEAR_THE_GROUND];

export const postureOf = (pose: Pose): Posture => POSTURES.find(({ isShownBy }) => isShownBy(pose)) ?? ON_THEIR_FEET;
