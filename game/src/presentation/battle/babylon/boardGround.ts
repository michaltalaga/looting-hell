import type { Scene } from "@babylonjs/core";
import type { BoardCells, BoardPicture } from "../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../domain/model/scenery";
import type { SurfaceLook } from "./surfaceLook";

/** The cells that the ground of a board as large as this is cut along, each covered with one kind of it. */
export type TilesOf = (size: Pick<BoardPicture, "width" | "depth">) => BoardCells;

/** The ground under a board's scenery, with the water, or worse, that lies on it and in its scenery. */
export interface BoardGround {
  /** Draws this board's ground in place of the one before. */
  show(board: BoardPicture, props: readonly PropLook[]): void;
  /** Whether it is seen at all: it isn't from the cellars under it. */
  setShown(isShown: boolean): void;
  dispose(): void;
}

/** Makes the ground for a scene, drawn in the look's materials: the composition root chooses which. */
export type BoardGroundFactory = (scene: Scene, look: SurfaceLook) => BoardGround;
