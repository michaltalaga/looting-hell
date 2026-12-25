import type { Scene } from "@babylonjs/core";
import type { Standpoint } from "../../battle/babylon/pixel/pixelCamera";
import type { PictureSize } from "../campScene";
import type { CampBand } from "./campBand";
import type { CampDress } from "./campDrawing";

/** One picture being taken: a figure against nothing at all, dressed and drawn one way. */
export interface StudioDrawing extends CampDress {
  /** Looks from here, `opening` radians of it from the picture's top to its bottom. */
  look(from: Standpoint, opening: number): void;
  /** Draws whoever stands there, once all of them can be drawn. */
  draw(band: CampBand): Promise<void>;
}

/** How one way of drawing the camp takes pictures of its band. */
export interface StudioArt {
  /** How many times as much room its fighters need from head to toe as those of ordinary 3D. */
  readonly headroom: number;
  /** How many points a picture has: `usual`, or what the room it goes in asks for, in page pixels. */
  sizeFor(usual: PictureSize, room: PictureSize | null): PictureSize;
  on(scene: Scene): StudioDrawing;
}
