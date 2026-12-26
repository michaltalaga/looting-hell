import { besideOf } from "../road/ground";
import type { Standing } from "../road/ground";
import type { Doing } from "../road/gathering";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act, Stance } from "./performer";
import { between, smooth, standing, within } from "./walking";

/** A side of a bed, as one looks at its foot: 1 for the right, -1 for the left. */
export type Side = 1 | -1;
export const SIDES: readonly Side[] = [1, -1];

/** What is done near the ground: whoever does it has to get to their feet before they can go. */
const LOW: ReadonlySet<string> = new Set(["crouch", "tend", "sit", "sit-talk"] satisfies readonly Doing[]);
/** The moves that getting in and out of a bed is made of. */
export const BED_MOVES: readonly string[] = ["get-up", POSES.sit.clip];
/** Somebody sitting on a bed's edge has their feet this far from its middle, and a step further, in metres, one can walk past its corners. */
const EDGE = 0.56;
const STEP = 0.14;
/** How far through getting up from the ground somebody sits. */
const SITS = 0.22;
/** How long somebody takes to sit up in a bed, to swing their legs over its edge, and to stand up from there or from any seat, in seconds. */
const TAKES = { sittingUp: 0.9, swinging: 0.8, standingUp: 0.65 } as const;

const inBed = (bed: Standing, pose: Partial<Pose>): Stance => standing(bed, { ...POSES.lie, clip: "get-up", at: SITS, ...pose });

export const isLow = ({ clip }: Pick<Pose, "clip">): boolean => LOW.has(clip);
export const isLying = ({ clip }: Pick<Pose, "clip">): boolean => clip === POSES.lie.clip;

/** Where somebody stands who has just got out of a bed on this side, or is about to get into it: with their back to it. */
export const besideBed = (bed: Standing, side: Side): Standing => besideOf(bed, { x: side * EDGE, out: 0, turn: side * 90 });

/** A step from there, clear of the bed. */
export const clearOfBed = (bed: Standing, side: Side): Standing => besideOf(bed, { x: side * (EDGE + STEP), out: 0, turn: side * 90 });

/** Stands up from whatever they do near the ground, and takes up what they hold. */
export function standsUp(from: Stance): Act {
  return {
    lasts: TAKES.standingUp,
    at(seconds) {
      const share = smooth(within(seconds / TAKES.standingUp));
      return { ...from, pose: { ...from.pose, holds: from.pose.holds || share >= 0.5, over: [{ clip: POSES.stand.clip, at: 0, share }] } };
    },
  };
}

/** Comes from where they stand to a place near the ground, laying down what they hold. */
export function goesDown(from: Standing, to: Stance): Act {
  const down = backwards(standsUp(to));
  return { ...down, at: (seconds) => ({ ...down.at(seconds), ...between(from, to, smooth(within(seconds / down.lasts))) }) };
}

/** Sits up in a bed this high, swings their legs over its edge and stands up beside it. */
export function getsOutOf(bed: Standing, side: Side, raised = POSES.lie.raised): readonly Act[] {
  const edge = besideBed(bed, side);
  return [
    { lasts: TAKES.sittingUp, at: (seconds) => inBed(bed, { raised, at: smooth(within(seconds / TAKES.sittingUp)) * SITS }) },
    {
      lasts: TAKES.swinging,
      at(seconds) {
        const share = smooth(within(seconds / TAKES.swinging));
        return inBed(between(bed, edge, share), { raised: raised * (1 - share), over: [{ clip: POSES.sit.clip, at: 0, share }] });
      },
    },
    standsUp(standing(edge, { ...POSES.sit, at: 0 })),
  ];
}

/** Sits down on a bed's edge, having come to stand before it, and lies down in it. */
export function getsInto(bed: Standing, side: Side, from: Standing): readonly Act[] {
  const [sittingDown, ...rest] = getsOutOf(bed, side).toReversed().map(backwards) as [Act, ...Act[]];
  const edge = besideBed(bed, side);
  return [{ ...sittingDown, at: (seconds) => ({ ...sittingDown.at(seconds), ...between(from, edge, smooth(within(seconds / sittingDown.lasts))) }) }, ...rest];
}

/** The same from its end to its start. */
function backwards({ lasts, at }: Act): Act {
  return { lasts, at: (seconds) => at(lasts - seconds) };
}
