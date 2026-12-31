import type { Fate } from "../../../application/view/viewModel";
import type { Room } from "../../battle/room/room";
import type { Standing } from "../../camp/road/ground";
import type { Pose } from "../../camp/road/poses";

/** Somebody on the field after the battle. */
export interface Member {
  readonly id: string;
  readonly fell: boolean;
  /** What became of one who fell, if it is known from the start. */
  readonly fate: Fate | null;
  readonly spot: Standing;
  /** Whether their body has the camp's moves. */
  readonly hasMoves: boolean;
  /** Whether both their arms are round something they brought. */
  readonly isLaden?: boolean;
  /** Whether they lead the band. */
  readonly leads?: boolean;
  /** What they are there as who are none of the band, but wait for it: whoever had the mission done, to hear of it, or Hell's customs. */
  readonly awaits?: "client" | "customs";
  /** How they hold themselves in their place, if not standing. */
  readonly pose?: Pose;
}

/** A thing that stands there, or that is to lie there: where, and the room it takes. */
export interface Thing {
  readonly at: Standing;
  readonly room: () => Room;
}

/** Somebody's hand opens, and lets go of what was in it: whose, and when. */
export interface Throw {
  readonly by: string;
  readonly at: number;
}
