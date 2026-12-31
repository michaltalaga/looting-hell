import { eased, shareOf } from "../../../../domain/shares";
import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Act, Stance } from "../performer";
import { LADEN, posesIn } from "../rooms";
import { standing } from "../walking";

/** Where a thing is to stand for good: the middle of its foot, which way its front looks, and how high it stands in the world, in metres. */
export interface Lies extends Standing {
  readonly height: number;
}

/** How they set it down: the move, how long it takes, from when to when the thing comes to where it is to stand, when their hands are off it, in seconds, and how far before their feet that is, in metres. The move is made for it (`pipeline/handling/loot.py`). */
const { clip, lasts, comesDown, letsGo, ahead } = { clip: "carry-set-down", lasts: 2.4, comesDown: [0.55, 1.05], letsGo: 1.4, ahead: 0.68 } as const;
/** They stand before it as far as the move reaches, or a little further, in metres. */
const BEFORE_IT = [0, 0.05, 0.1].map((more) => ahead + more);
/** It is as large there as it was in their arms. */
const AS_IT_IS = { wide: Infinity, tall: Infinity, deep: Infinity } as const;

/** The move it takes. */
export const SETS_DOWN: readonly string[] = [clip];

/** Where somebody may stand to set a thing down there with its front to them, the best place first. */
export const beforeIt = (lies: Lies): readonly Standing[] => BEFORE_IT.map((out) => besideOf(lies, { x: 0, out, turn: 180 }));

/** Bends down from where they stand with a thing in both arms, sets it down there and gets up without it; and after how long it stands there, in seconds. */
export function setsDown(stands: Standing, lies: Lies): Act & { readonly letsGo: number } {
  const poseAt = (seconds: number): Pose => ({ ...LADEN.stands, clip, at: Math.min(1, seconds / lasts), loaded: seconds < letsGo });
  const onItsWay = (seconds: number): NonNullable<Stance["setIn"]> => {
    const share = eased(shareOf(seconds, ...comesDown));
    return { ...lies, over: 0, fits: AS_IT_IS, clears: 0, juts: 0, risen: share, share };
  };
  return { lasts, letsGo, at: (seconds) => ({ ...standing(stands, poseAt(seconds)), ...(seconds < letsGo && { setIn: onItsWay(seconds) }) }) };
}

const SOMEWHERE: Lies = { x: 0, z: 0, turn: 0, height: 0 };
/** All that they show as they do so. */
export const POSES_OF_SETTING_DOWN: readonly Pose[] = [LADEN.stands, ...posesIn(setsDown(SOMEWHERE, SOMEWHERE))];
