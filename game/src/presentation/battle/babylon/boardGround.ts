import type { Scene } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { SurfaceLook } from "./surfaceLook";

/** The cells that a board's ground is cut along, each covered with one kind of it. */
export type TilesOf = (board: Board) => GridSpace;

/** The ground under a board's scenery, with the water, or worse, that lies on it and in its scenery. */
export interface BoardGround {
  /** Draws this board's ground in place of the one before. */
  show(board: Board, props: readonly PropDefinition[]): void;
  /** Whether it is seen at all: it isn't from the cellars under it. */
  setShown(isShown: boolean): void;
  dispose(): void;
}

/** Makes the ground for a scene, drawn in the look's materials: the composition root chooses which. */
export type BoardGroundFactory = (scene: Scene, look: SurfaceLook) => BoardGround;
