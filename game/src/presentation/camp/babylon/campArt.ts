import type { CampDrawingMaker } from "./campDrawing";
import { pixelCamp } from "./pixelCamp";
import { pixelStudio } from "./pixelStudio";
import { smoothCamp } from "./smoothCamp";
import { smoothStudio } from "./smoothStudio";
import type { StudioArt } from "./studioArt";

/** One way of drawing the camp, both as a place to walk and as pictures of what is in it. */
export interface CampArt {
  readonly camp: CampDrawingMaker;
  readonly studio: StudioArt;
}

/** Ordinary 3D. */
export const smoothArt: CampArt = { camp: smoothCamp, studio: smoothStudio };
/** Pixel art, its pixels this many page pixels wide. */
export const pixelArt = (pixelSize: number): CampArt => ({ camp: pixelCamp(pixelSize), studio: pixelStudio(pixelSize) });
