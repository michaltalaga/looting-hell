import type { Room } from "../../../battle/room/room";
import type { GroundPoint, Standing } from "../../road/ground";
import type { Pose } from "../../road/poses";
import type { Act, Stance } from "../performer";
import type { Gait } from "../rooms";
import type { Obstacle } from "../wayRound";

/** Where somebody stands once they have got to their feet, and how they do that. */
export interface GetsUp {
  readonly by: Standing;
  readonly acts: readonly Act[];
  /** How far they step back before they turn, in metres, where what they stand right before leaves no room for that. */
  readonly stepsBack?: number;
}

/** Where somebody's walk ends, and what they do from there to be in their place. */
export interface GoesDown {
  readonly by: Standing;
  readonly acts: (there: Standing) => readonly Act[];
  /** The place they step up to from there, straight ahead, where what stands right before it leaves no room to turn in it. */
  readonly stepsUpTo?: Standing;
}

/** What getting up somewhere, or going down there, has to reckon with: the room somebody needs to turn, and as they walk, with all they hold, what takes room there already, where nobody walks, and how they go about. */
export interface Around {
  readonly room: Room;
  readonly walking: Room;
  readonly taken: readonly Room[];
  readonly fences?: readonly Obstacle[] | undefined;
  readonly gait: Gait;
}

/** A way to be somewhere, such as on one's feet or in a bed: how one gets away from there, and how one comes to be so. Whoever goes about knows no more of it than this. */
export interface Posture {
  /** Whether somebody in this pose is so. */
  readonly isShownBy: (pose: Pose) => boolean;
  /** The moves it takes to get so and up again, besides standing and walking. */
  readonly moves: readonly string[];
  /** Whether one gets up, or goes down, right beside the place, and turns there with empty hands. */
  readonly isBeside: boolean;
  /** The room of what somebody is on there, such as a bed, which takes it whether or not they are there, while they take none of their own; null where they are on the ground. */
  readonly on: ((place: Standing) => Room) | null;
  /** How somebody may get to their feet who is bound for somewhere, clear of everything, the likeliest first. */
  readonly getsUp: (from: Stance, bound: GroundPoint, around: Around) => readonly GetsUp[];
  /** How they get to their feet where there is nowhere to go, as they are to be otherwise on the very spot. */
  readonly standsUpThere: (from: Stance, at: Standing) => readonly Act[];
  /** Where somebody may walk to who is to be so in this place, the likeliest first. */
  readonly goesDown: (place: Stance, from: GroundPoint, around: Around) => readonly GoesDown[];
}
