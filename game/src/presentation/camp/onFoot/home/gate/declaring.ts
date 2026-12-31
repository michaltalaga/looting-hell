import type { Doing } from "../../../road/gathering";
import type { Pose } from "../../../road/poses";
import { POSES } from "../../../road/poses";
import { doesOnce, RIGHT_ARM, standingDoes } from "../../onceDone";
import { LADEN } from "../../rooms";

/** How long a move takes that is played once, in seconds. */
const LASTS = { lookUp: 3.4, stamp: 1.8 } as const;
/** When, in the move that stamps something, the stamp comes down on it, in seconds. */
export const STAMP_FALLS = 0.72;
/** Finding something to look at in the sky, with free arms and with both round something. */
const LOOK_UP = "look-up";
const LOOKS_UP_LADEN: Pose = { ...LADEN.stands, clip: "carry-look-up" };
/** What whoever sits at the desk does while they have somebody before them, whatever they do there otherwise. */
export const ATTENDS: Doing = "keep-desk";
const STAMPS: Pose = { ...POSES[ATTENDS], clip: "stamp" };

/** Looks up at the sky, one way and the other, as if there were anything there. */
export const looksUp = standingDoes(LOOK_UP, LASTS.lookUp, RIGHT_ARM);
export const looksUpLaden = doesOnce(LOOKS_UP_LADEN, LASTS.lookUp);
/** Brings a stamp down on what lies on the desk. */
export const stamps = doesOnce(STAMPS, LASTS.stamp);

/** All that is seen of them meanwhile. */
export const AT_THE_DESK: readonly Pose[] = [POSES[ATTENDS], STAMPS];
/** The moves it takes to have nothing to declare, with free arms and with both full, to say so, and to stamp it. */
export const DECLARING_MOVES = { free: [LOOK_UP], laden: [LOOKS_UP_LADEN.clip], answers: [POSES.refuse.clip], stamps: AT_THE_DESK.map(({ clip }) => clip) } as const;
