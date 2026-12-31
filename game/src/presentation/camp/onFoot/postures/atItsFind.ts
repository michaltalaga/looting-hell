import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import type { Pose } from "../../road/poses";
import { POSES } from "../../road/poses";
import type { Act } from "../performer";
import { goesDown, standsUp } from "../upAndDown";
import { standing } from "../walking";
import { backsOff, comesUpTo } from "./onAllFours";
import type { Posture } from "./posture";

/** What a dog brought lies so far before the middle of its feet as it lies there itself, in metres: under the end of its muzzle, which then bites it and doesn't sink into it. */
const AT_ITS_PAWS = 0.8;
/** How long it takes to get its jaws to the ground, and to let go, in seconds. */
const TAKES = { stooping: 0.7, lettingGo: 0.25 } as const;
/** A dog has its nose right at the ground as it begins this move. */
const NOSE_DOWN = POSES.sniff.clip;

/** Where that lies which a dog brought to this place. */
export const atItsPaws = (place: Standing): Standing => besideOf(place, { x: 0, out: AT_ITS_PAWS, turn: 0 });

/** Lays down what it has in its mouth before the place it is to lie in, where it stands. */
function laysDown(there: Standing, place: Standing, stands: Pose): readonly Act[] {
  const stooped = (share: number) => standing(there, { ...stands, over: [{ clip: NOSE_DOWN, at: 0, share }] });
  const lies = atItsPaws(place);
  return [
    { lasts: TAKES.stooping, at: (seconds) => stooped(seconds / TAKES.stooping) },
    { lasts: TAKES.lettingGo, at: (seconds) => ({ ...stooped(1), setUp: { ...lies, share: seconds / TAKES.lettingGo } }) },
  ];
}

/** A dog lying at what it brought: it comes to stand right there, lays down what it has in its mouth, and then itself. */
export const AT_ITS_FIND: Posture = {
  isShownBy: ({ clip }) => clip === POSES.gnaw.clip,
  moves: [NOSE_DOWN],
  isBeside: false,
  on: null,
  getsUp: (from, bound, around) => backsOff({ x: from.x, z: from.z, turn: from.turn }, bound, around, standsUp(from, from)),
  standsUpThere: (from, at) => [standsUp(from, at)],
  goesDown(place, from, around) {
    const { stands } = around.gait;
    return comesUpTo(place, from, around, (there) => (stands.inMouth === undefined ? [goesDown(there, place)] : [...laysDown(there, place, stands), goesDown(there, place, NOSE_DOWN)]));
  },
};
