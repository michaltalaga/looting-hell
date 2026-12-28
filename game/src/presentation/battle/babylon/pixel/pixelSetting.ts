import type { Mesh, Scene, Vector3 } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalHighlights";
import type { Board } from "../../../../domain/battle/board";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { StoreysInView } from "../../storeysInView";
import type { PixelBeyond } from "./pixelBeyond";
import type { PixelCamera } from "./pixelCamera";
import type { PixelLamp } from "./pixelLight";
import type { PixelMaterials } from "./pixelMaterials";

/** The ground under a pixel board's scenery, with the liquids on it, whose cells light up one by one. */
export interface PixelBoardGround {
  /** What of it is in the picture now. */
  readonly drawn: readonly Mesh[];
  /** Draws this board's ground, for a battle in this space, in place of the one before. */
  show(board: Board, space: GridSpace, props: readonly PropDefinition[]): void;
  /** Shows the storey in view. Says whether there are other meshes for it than before. */
  follow(space: GridSpace, storeys: StoreysInView): boolean;
  /** Lights these cells, and puts out the rest; shows the grid's lines, or not. */
  light(highlights: TacticalHighlights): void;
  dispose(): void;
}

/** What burns and shines on a pixel board. */
export interface PixelBoardFires {
  readonly drawn: readonly Mesh[];
  /** What the fires, and whatever else shines, light round them. */
  readonly lamps: readonly PixelLamp[];
  /** Lights this board's glowing props in place of those before. */
  show(board: Board, props: readonly PropDefinition[]): void;
  /** Turns those in view to the viewer. */
  draw(camera: PixelCamera, shows: (at: Vector3) => boolean): void;
  dispose(): void;
}

/** What lies under and round a board in pixel art, as `StageLooks` says it of one in smooth 3D: the composition root chooses it. */
export interface PixelSetting {
  /** What the picture shows where nothing stands. */
  readonly beyond: PixelBeyond;
  /** The way to the sun, for whoever looks this way (0 is along +z), in radians, as the board opens. */
  readonly sunFor: (yaw: number) => Vector3;
  readonly ground: (scene: Scene, materials: PixelMaterials) => PixelBoardGround;
  readonly fires: (scene: Scene, materials: PixelMaterials) => PixelBoardFires;
}
