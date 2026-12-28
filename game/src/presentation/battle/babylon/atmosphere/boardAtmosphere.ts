import type { ArcRotateCamera, Color3, DirectionalLight, PointLight, Scene } from "@babylonjs/core";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Spot } from "../../../space/vector3";

/** A fire on a piece of scenery, or the shine of one where nothing burns, such as a pool of lava: where it is, how big it is, and the light it casts, if any. */
export interface Glow {
  /** The prop it belongs to: fires of one prop look alike. */
  readonly propId: string;
  readonly at: Spot;
  /** How wide its fire is, in metres; 0 where nothing burns. */
  readonly width: number;
  readonly colour: Color3;
  readonly light: PointLight | null;
}

/** What the atmosphere works with: the stage's scene, its camera and the moon. */
export interface AtmosphereStage {
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  readonly moon: DirectionalLight;
}

/**
 * The air over a board, only for show: its sky, fire and smoke on its lamps, ash and mist, fires far off, and how the
 * camera grades the picture.
 */
export interface BoardAtmosphere {
  /** Fills a newly drawn board's air, in place of the last board's. */
  show(board: BoardPicture, glows: readonly Glow[]): void;
  /** Moves on what flickers and drifts by this many seconds. In a cellar, under all of it, nothing of it is seen. */
  update(seconds: number, isUnderground: boolean): void;
  dispose(): void;
}

/** Makes the atmosphere for a stage: the composition root chooses which. */
export type AtmosphereFactory = (stage: AtmosphereStage) => BoardAtmosphere;

/** Clear, still air: nothing added to the board. */
export const stillAir: AtmosphereFactory = () => ({
  show() {
    // Nothing to fill.
  },
  update() {
    // Nothing moves.
  },
  dispose() {
    // Nothing was made.
  },
});
