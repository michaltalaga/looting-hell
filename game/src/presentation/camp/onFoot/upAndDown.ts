import { eased } from "../../../domain/shares";
import { besideOf } from "../road/ground";
import type { Standing } from "../road/ground";
import type { Doing } from "../road/gathering";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import { playedBackwards } from "./performer";
import type { Act, Stance } from "./performer";
import { between, standing } from "./walking";

/** A side of a bed, as one looks at its foot: 1 for the right, -1 for the left. */
export type Side = 1 | -1;
export const SIDES: readonly Side[] = [1, -1];

/** What is done near the ground: whoever does it has to get to their feet before they can go. */
const LOW: ReadonlySet<string> = new Set((["crouch", "tend", "pray", "sit", "sit-talk", "doze", "after-a-flea"] satisfies readonly Doing[]).map((doing) => POSES[doing].clip));
/** The moves that getting in and out of a bed is made of. */
export const BED_MOVES: readonly string[] = ["get-up", POSES.sit.clip];
/** Somebody sitting on a bed's edge has their feet this far from its middle, in metres. */
const EDGE = 0.56;
/** How far through getting up from the ground somebody sits. */
const SITS = 0.22;
/** How long somebody takes to sit up in a bed, to swing their legs over its edge, and to stand up from there or from any seat, in seconds. */
const TAKES = { sittingUp: 0.9, swinging: 0.8, standingUp: 0.65 } as const;

const inBed = (bed: Standing, pose: Partial<Pose>): Stance => standing(bed, { ...POSES.lie, clip: "get-up", at: SITS, ...pose });

export const isLow = ({ clip }: Pick<Pose, "clip">): boolean => LOW.has(clip);
export const isLying = ({ clip }: Pick<Pose, "clip">): boolean => clip === POSES.lie.clip;

/** Where somebody sits who gets out of a bed on this side, or into it: with their back to it. */
export const besideBed = (bed: Standing, side: Side): Standing => besideOf(bed, { x: side * EDGE, out: 0, turn: side * 90 });

/** Stands up from whatever they do near the ground to a place right by it, and takes up what they hold; `as` they are held at its end, at the start of that move. */
export function standsUp(from: Stance, to: Standing, as = POSES.stand.clip): Act {
  return {
    lasts: TAKES.standingUp,
    at(seconds) {
      const share = eased(seconds / TAKES.standingUp);
      return { ...from, ...between(from, to, share), pose: { ...from.pose, holds: from.pose.holds || share >= 0.5, over: [{ clip: as, at: 0, share }] } };
    },
  };
}

/** Comes from where they stand, held `as` that move begins, to a place near the ground, laying down what they hold. */
export const goesDown = (from: Standing, to: Stance, as?: string): Act => playedBackwards(standsUp(to, from, as));

/** Sits up in a bed this high, swings their legs over its edge and stands up in a place beside it. */
export function getsOutOf(bed: Standing, side: Side, to: Standing, raised = POSES.lie.raised): readonly Act[] {
  const edge = besideBed(bed, side);
  return [
    { lasts: TAKES.sittingUp, at: (seconds) => inBed(bed, { raised, at: eased(seconds / TAKES.sittingUp) * SITS }) },
    {
      lasts: TAKES.swinging,
      at(seconds) {
        const share = eased(seconds / TAKES.swinging);
        return inBed(between(bed, edge, share), { raised: raised * (1 - share), over: [{ clip: POSES.sit.clip, at: 0, share }] });
      },
    },
    standsUp(standing(edge, { ...POSES.sit, at: 0 }), to),
  ];
}

/** Sits down on a bed's edge, having come to stand before it, and lies down in it. */
export const getsInto = (bed: Standing, side: Side, from: Standing): readonly Act[] => getsOutOf(bed, side, from).toReversed().map(playedBackwards);
