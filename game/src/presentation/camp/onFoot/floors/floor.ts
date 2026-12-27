import type { Steps } from "../../../battle/babylon/bitByBit";
import type { Room } from "../../../battle/room/room";
import type { Ladder } from "../../road/gathering";
import type { Pose } from "../../road/poses";
import type { Act, Stance } from "../performer";
import type { Walker } from "../walking";

/** Somebody who gets onto something, or down from it: how they find their steps, the room they take as they walk with empty hands, and what there is on a loft to walk into. */
export interface Climber {
  readonly walker: Walker;
  readonly id: string;
  readonly room: Room;
  readonly onLoft: (ladder: Ladder) => readonly Room[];
}

/** What somebody is on: the ground, or something one gets onto from there. Whoever goes about knows no more of it than this. */
export interface Floor {
  /** The moves it takes to get onto it and down again, besides walking. */
  readonly moves: readonly string[];
  /** What somebody shows on it whose room has to be known before they go there. */
  readonly shows: readonly Pose[];
  /** How somebody on it is for all others: where they set off from once they are down, or go up. Nobody else is to come by there meanwhile. */
  readonly fromTheGround: (stance: Stance) => Stance;
  /** Gets down from it to there. */
  readonly getsDown: (from: Stance, climber: Climber) => Steps<readonly Act[]>;
  /** Gets from there to a place on it. */
  readonly getsOnto: (place: Stance, climber: Climber) => Steps<readonly Act[]>;
}
