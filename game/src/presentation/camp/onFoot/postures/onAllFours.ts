import { besideOf } from "../../road/ground";
import type { GroundPoint, Standing } from "../../road/ground";
import type { Act } from "../performer";
import { ON_THEIR_FEET } from "./onTheirFeet";
import type { Around, GetsUp, GoesDown } from "./posture";

/** A dog is longer than anybody is wide, so it steps further back than people before it has room to turn, in metres. */
const FURTHER_BACK = [0.8, 1, 1.2] as const;

/** How a dog may leave that has something before it, once it is on all fours there: it backs off first, as far as it has room to, since its head hangs right over that and would brush it in a turn, with whatever it has in its mouth, and does as whoever stands at a counter only where it has no room behind it. */
export function backsOff(by: Standing, bound: GroundPoint, around: Around, comesOntoAllFours: Act): readonly GetsUp[] {
  const { stands } = around.gait;
  const furthestFirst = FURTHER_BACK.toReversed().map((stepsBack) => ({ by, acts: [], stepsBack }));
  return [...furthestFirst, ...ON_THEIR_FEET.getsUp({ ...by, pose: stands }, bound, around)].map((up) => ({ ...up, acts: [comesOntoAllFours, ...up.acts] }));
}

/** How it may come to stand there on all fours that has something before it, and goes on with these `acts`: it turns further back where there is no room to, and steps up to it. */
export function comesUpTo(before: Standing, from: GroundPoint, around: Around, acts: GoesDown["acts"]): readonly GoesDown[] {
  const further = FURTHER_BACK.map((far) => ({ by: besideOf(before, { x: 0, out: -far, turn: 0 }), stepsUpTo: before }));
  return [...ON_THEIR_FEET.goesDown({ ...before, pose: around.gait.stands }, from, around), ...further].map((down) => ({ ...down, acts }));
}
