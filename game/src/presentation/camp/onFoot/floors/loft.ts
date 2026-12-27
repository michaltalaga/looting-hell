import type { Ladder } from "../../road/gathering";
import { beforeLadder, climbsDown, climbsTo, LADDER_MOVES } from "../ladders";
import { TURNS } from "../rooms";
import { standing } from "../walking";
import type { Floor } from "./floor";

/** The loft a ladder leads up to, and the ladder itself. */
export const loftOf = (ladder: Ladder): Floor => ({
  moves: LADDER_MOVES,
  shows: TURNS,
  fromTheGround: () => standing(beforeLadder(ladder)),
  getsDown: (from, climber) => climbsDown(climber, ladder, from),
  getsOnto: (place, climber) => climbsTo(climber, ladder, place),
});
