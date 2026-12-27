import { eased, shareOf } from "../../../domain/shares";
import type { Steps } from "../../battle/babylon/bitByBit";
import type { Footing } from "../../battle/babylon/footwork";
import type { Room } from "../../battle/room/room";
import { besideOf } from "../road/ground";
import type { Standing } from "../road/ground";
import type { Ladder } from "../road/gathering";
import type { Pose } from "../road/poses";
import { EMPTY_HANDED } from "./bearing";
import { clearStepsTo } from "./clearSteps";
import { playedBackwards } from "./performer";
import type { Act, Left, Stance } from "./performer";
import { backwards, standing, stepsUp, walks } from "./walking";
import type { Walker } from "./walking";

/** How every ladder of the camp is made, in metres: how far apart its rungs are, how far it goes in for each metre up, and how far the edge of its loft is behind it (`pipeline/camp/watch.py`). */
const MADE = { rung: 0.3066, slope: 0.2, toEdge: 0.07 } as const;
/** So far under the feet of whoever stands beside a ladder is what it stands on, sunk into the ground as it is, in metres. */
const SUNK_IN = 0.05;

/** The moves somebody climbs with, made for such ladders (`pipeline/handling/climb.py`): taking hold of one, a round up two of its rungs, and stepping off it onto the loft. */
const [TAKES_HOLD, CLIMBS, STEPS_OFF] = ["climb-on", "climb", "climb-off"] as const;
export const LADDER_MOVES: readonly string[] = [TAKES_HOLD, CLIMBS, STEPS_OFF];
/** How long each takes, in seconds. */
const LASTS = { takingHold: 1.9, round: 1.1, steppingOff: 2.5 } as const;
/** Going from where they stand before it, in metres, so near it; and when they let go of what they hold, having leant it against the ladder, and when they step nearer, in seconds. */
const BEFORE_IT = { far: 0.59, near: 0.34, letsGo: 0.8, steps: [0.75, 1.8] } as const;
/** Stepping off begins two rungs, which is one round, under the loft and ends so far in from its edge, in metres; and when they get up to it, and in from its edge, as shares of the whole. */
const OFF_IT = { rounds: 1, into: 0.6, up: [0, 0.68], in: [0.12, 0.92] } as const;
const RUNGS_A_ROUND = 2;
/** Whoever looks out from a loft does so right at its rail: they step up to it straight ahead, and back from it before they turn, so far, in metres. */
const FROM_THE_RAIL = 0.2;

/** Where somebody stands who is about to climb a ladder, or has come down it. */
export const beforeLadder = (ladder: Ladder): Standing => aheadOf(ladder, -BEFORE_IT.far);

/** How high over the ground the loft is that a ladder leads up to, in metres. */
export const highUp = (ladder: Ladder): number => highAt(ladder, ladder.rungs);

/** Somebody on the loft a ladder leads up to: what they hold is left leaning against its foot, so that both hands are free. */
export const upOn = (ladder: Ladder, at: Standing, pose: Pose): Stance => ({ ...standing(at, { ...pose, holds: false, raised: highUp(ladder) }), loft: ladder, left: leantOn(ladder) });

/** Somebody who climbs: how they find their steps, the room they take as they walk with empty hands, and what there is on a loft to walk into. */
export interface Climber {
  readonly walker: Walker;
  readonly id: string;
  readonly room: Room;
  readonly onLoft: (ladder: Ladder) => readonly Room[];
}

/** Climbs a ladder, from right before it, and goes to a place on its loft. */
export function* climbsTo({ walker, onLoft, ...goer }: Climber, ladder: Ladder, place: Standing): Steps<readonly Act[]> {
  const last = (from: Standing) => stepsUp(walker, goer.id, from, place, EMPTY_HANDED);
  const footings = yield* clearStepsTo(walker, { ...goer, gait: EMPTY_HANDED }, atTheEdge(ladder), besideOf(place, { x: 0, out: -FROM_THE_RAIL, turn: 0 }), onLoft(ladder), { last });
  return [takesHold(ladder), goesUp(ladder), stepsOff(ladder), stepsOn(ladder, footings)];
}

/** Comes back down it from there. */
export function* climbsDown({ walker, onLoft, ...goer }: Climber, ladder: Ladder, place: Standing): Steps<readonly Act[]> {
  const first = backwards(walker, goer.id, place, FROM_THE_RAIL, EMPTY_HANDED);
  const footings = yield* clearStepsTo(walker, { ...goer, gait: EMPTY_HANDED }, place, atTheEdge(ladder), onLoft(ladder), { first });
  return [stepsOn(ladder, footings), ...[stepsOff(ladder), goesUp(ladder), takesHold(ladder)].map(playedBackwards)];
}

function takesHold(ladder: Ladder): Act {
  return {
    lasts: LASTS.takingHold,
    at(seconds) {
      const near = easedOver(seconds, BEFORE_IT.steps);
      const holds = seconds < BEFORE_IT.letsGo;
      const at = aheadOf(ladder, -BEFORE_IT.far + (BEFORE_IT.far - BEFORE_IT.near) * near);
      return { ...standing(at, { clip: TAKES_HOLD, at: seconds / LASTS.takingHold, holds, raised: -SUNK_IN * near }), loft: ladder, ...(!holds && { left: leantOn(ladder) }) };
    },
  };
}

function goesUp(ladder: Ladder): Act {
  const rounds = ladder.rungs / RUNGS_A_ROUND - OFF_IT.rounds;
  return {
    lasts: rounds * LASTS.round,
    at(seconds) {
      const round = seconds / LASTS.round;
      const rung = round * RUNGS_A_ROUND;
      return onIt(ladder, CLIMBS, round % 1, inAt(ladder, rung) - BEFORE_IT.near, highAt(ladder, rung));
    },
  };
}

function stepsOff(ladder: Ladder): Act {
  const from = ladder.rungs - OFF_IT.rounds * RUNGS_A_ROUND;
  const [starts, ends] = [{ ahead: inAt(ladder, from) - BEFORE_IT.near, high: highAt(ladder, from) }, { ahead: edgeOf(ladder) + OFF_IT.into, high: highAt(ladder, ladder.rungs) }];
  return {
    lasts: LASTS.steppingOff,
    at(seconds) {
      const share = seconds / LASTS.steppingOff;
      return onIt(ladder, STEPS_OFF, share, starts.ahead + (ends.ahead - starts.ahead) * easedOver(share, OFF_IT.in), starts.high + (ends.high - starts.high) * easedOver(share, OFF_IT.up));
    },
  };
}

/** Takes these steps on a loft. */
function stepsOn(ladder: Ladder, footings: readonly Footing[]): Act {
  const { lasts, at } = walks(footings, EMPTY_HANDED);
  const aloft = ({ pose, ...where }: Stance) => upOn(ladder, where, pose);
  return { lasts, at: (seconds) => aloft(at(seconds)) };
}

const onIt = (ladder: Ladder, clip: string, at: number, ahead: number, raised: number): Stance => ({ ...standing(aheadOf(ladder, ahead), { clip, at, holds: false, raised }), loft: ladder, left: leantOn(ladder) });

/** How far something is that goes on from here to there, slow at both ends. */
const easedOver = (now: number, [from, to]: readonly [from: number, to: number]): number => eased(shareOf(now, from, to));

/** Where they let go of what they held, once it leant against the ladder. */
const leantOn = (ladder: Ladder): Left => ({ ...beforeLadder(ladder), clip: TAKES_HOLD, at: BEFORE_IT.letsGo / LASTS.takingHold });

/** Where whoever has stepped off a ladder stands, their back to it. */
const atTheEdge = (ladder: Ladder): Standing => aheadOf(ladder, edgeOf(ladder) + OFF_IT.into);

/** So far ahead of a ladder's foot, as one climbs it. */
const aheadOf = (ladder: Ladder, metres: number): Standing => besideOf(ladder, { x: 0, out: metres, turn: 0 });
/** How far in and how high a ladder's rungs are, the ground being the first, and how far in the edge of its loft is. */
const inAt = (ladder: Ladder, rung: number): number => rung * MADE.rung * MADE.slope * ladder.scale;
const highAt = (ladder: Ladder, rung: number): number => rung * MADE.rung * ladder.scale - SUNK_IN;
const edgeOf = (ladder: Ladder): number => inAt(ladder, ladder.rungs) + MADE.toEdge * ladder.scale;
