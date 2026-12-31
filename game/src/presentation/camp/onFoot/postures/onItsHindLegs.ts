import { besideOf } from "../../road/ground";
import type { Standing } from "../../road/ground";
import type { Pose } from "../../road/poses";
import { POSES } from "../../road/poses";
import type { Stance } from "../performer";
import { goesDown, standsUp } from "../upAndDown";
import { backsOff, comesUpTo } from "./onAllFours";
import type { Posture } from "./posture";

/** So far behind that place a dog stands on all fours before it, in metres: its head reaches further ahead than its body does once it is up. */
const BEHIND = 0.45;
const UP: ReadonlySet<string> = new Set([POSES.steal, POSES["steal-high"]].map(({ clip }) => clip));

export const isRearedUp = ({ clip }: Pick<Pose, "clip">): boolean => UP.has(clip);

/** Where it stands on all fours whose forepaws are on something in this place. */
const onAllFours = (place: Standing): Standing => besideOf(place, { x: 0, out: -BEHIND, turn: 0 });

/** What it was after is in its mouth from the moment it lets itself down. */
const withItsTakings = (from: Stance, inMouth: string | undefined): Stance => (inMouth === undefined ? from : { ...from, pose: { ...from.pose, inMouth } });

/** A dog up on its hind legs, with its forepaws on a table or a counter: it comes to stand before that and rears up, and drops back there before it goes. */
export const ON_ITS_HIND_LEGS: Posture = {
  isShownBy: isRearedUp,
  moves: [],
  isBeside: false,
  on: null,
  getsUp(from, bound, around) {
    const by = onAllFours(from);
    return backsOff(by, bound, around, standsUp(withItsTakings(from, around.gait.stands.inMouth), by));
  },
  standsUpThere: (from, at) => [standsUp(from, at)],
  goesDown: (place, from, around) => comesUpTo(onAllFours(place), from, around, (there) => [goesDown(there, place)]),
};
