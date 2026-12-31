import type { Fate } from "../../../application/view/viewModel";
import type { Standing } from "../../camp/road/ground";

/** Somebody on the field after the battle. */
export interface Member {
  readonly id: string;
  readonly fell: boolean;
  /** What became of one who fell, if it is known from the start. */
  readonly fate: Fate | null;
  readonly spot: Standing;
  /** Whether their body has the camp's moves. */
  readonly hasMoves: boolean;
}
