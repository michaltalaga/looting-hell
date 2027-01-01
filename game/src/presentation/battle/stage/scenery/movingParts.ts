import type { FieldPicture } from "../../../../application/view/battle/battlePicture";
import { Matrix } from "../../../space/matrix";
import type { StageFrame } from "../../boardStage";
import type { StoreysInView } from "../../storeysInView";
import { GROUND_IN_VIEW } from "../../storeysInView";

/** A part that isn't there is drawn as nothing at all. */
export const GONE = Matrix.Scaling(0, 0, 0);

/** What battles need to know to show what moves on a board: the battle as the player sees it, whether to see into all of its houses, and which of them are open to which storey. */
export interface BoardSeen {
  readonly field: Pick<FieldPicture, "fighters" | "openDoors" | "things" | "barrier">;
  readonly looksInside: boolean;
  readonly storeys: StoreysInView;
}

export const boardSeen = ({ field, looksInside = false, storeys = GROUND_IN_VIEW }: StageFrame): BoardSeen => ({ field, looksInside, storeys });

/** Props on a board that move in a battle, or are there for a part of it only. */
export interface MovingParts {
  /** The props these parts are drawn as. */
  readonly propIds: readonly string[];
  /** Those of them that may be under the ground, in a cellar, where nothing else of the board is seen. */
  readonly cellarIds: readonly string[];
  /** Where every one of this prop stands now: always as many. */
  placesOf(propId: string): readonly Matrix[];
  /** Moves the parts on by so many seconds. Says whether any of them did. */
  follow(seen: BoardSeen, seconds: number): boolean;
}
