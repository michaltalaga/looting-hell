import type { Scene } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { SurfaceLook } from "./surfaceLook";

/** The ground under a board's scenery. */
export interface BoardGround {
  /** Draws this board's ground in place of the one before. */
  show(board: Board): void;
  dispose(): void;
}

/** Makes the ground for a scene, drawn in the look's materials: the composition root chooses which. */
export type BoardGroundFactory = (scene: Scene, look: SurfaceLook) => BoardGround;
