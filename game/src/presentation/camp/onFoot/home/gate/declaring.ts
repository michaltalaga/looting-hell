import type { Doing } from "../../../road/gathering";
import type { Pose } from "../../../road/poses";
import { POSES } from "../../../road/poses";
import type { Standing } from "../../../road/ground";
import { LASTS as HANDING } from "../../../loot/handing";
import { doesOnce, headDoes } from "../../onceDone";
import type { Act } from "../../performer";
import { LADEN } from "../../rooms";
import { standing } from "../../walking";

/** How long a move takes that is played once, in seconds. */
const LASTS = { lookUp: 3.4, stamp: 1.8 } as const;
/** When, in the move that stamps something, the stamp comes down on it, in seconds. */
export const STAMP_FALLS = 0.72;
const LOOK_UP = "look-up";
/** What whoever sits at the desk does while they have somebody before them, whatever they do there otherwise. */
export const ATTENDS: Doing = "keep-desk";
const STAMPS: Pose = { ...POSES[ATTENDS], clip: "stamp" };

/** Looks up at the sky, one way and the other, as if there were anything there, whatever they do meanwhile and have in their arms. */
export const looksUp = headDoes(LOOK_UP, LASTS.lookUp);
/** Shakes their head over what they have in both arms. */
const shakesHead = headDoes(POSES.refuse.clip, HANDING.refuse);
export const refusesLaden = (at: Standing): Act => ({
  lasts: HANDING.refuse,
  at: (seconds) => {
    const shakes = shakesHead(seconds);
    return standing(at, { ...LADEN.stands, ...(shakes && { over: [shakes] }) });
  },
});
/** Brings a stamp down on what lies on the desk. */
export const stamps = doesOnce(STAMPS, LASTS.stamp);

/** All that is seen of them meanwhile. */
export const AT_THE_DESK: readonly Pose[] = [POSES[ATTENDS], STAMPS];
/** The moves it takes to know of nothing, to say that there is nothing to declare, and to stamp it. */
export const DECLARING_MOVES = { looksAway: [LOOK_UP], answers: [POSES.refuse.clip], stamps: AT_THE_DESK.map(({ clip }) => clip) } as const;
