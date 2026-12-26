import type { CampDrawingMaker } from "./campDrawing";
import { pixelCamp } from "./pixelCamp";
import { pixelStudio } from "./pixelStudio";
import { drawnForTheViewer } from "../../battle/babylon/drawnFighters";
import { smoothCamp } from "./smoothCamp";
import type { SmoothStyle } from "./smoothDress";
import { AS_MODELLED } from "./smoothDress";
import { smoothStudio } from "./smoothStudio";
import type { StudioArt } from "./studioArt";

/** One way of drawing the camp, both as a place to walk and as pictures of what is in it. */
export interface CampArt {
  readonly camp: CampDrawingMaker;
  readonly studio: StudioArt;
}

/** Ordinary 3D. */
export const smoothArt: CampArt = in3D(AS_MODELLED);
/** Fighters drawn by an AI on their 3D models, everything in squares of this many page pixels, as in the games of the 1990s. */
export const drawnArt = (squares: number): CampArt => in3D({ fighterLight: drawnForTheViewer, squares });
/** Pixel art, its pixels this many page pixels wide. */
export const pixelArt = (pixelSize: number): CampArt => ({ camp: pixelCamp(pixelSize), studio: pixelStudio(pixelSize) });

function in3D(style: SmoothStyle): CampArt {
  return { camp: smoothCamp(style), studio: smoothStudio(style) };
}
