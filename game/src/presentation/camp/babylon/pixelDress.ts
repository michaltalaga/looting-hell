import type { Mesh } from "@babylonjs/core";
import type { PixelCanvas } from "../../battle/babylon/pixel/pixelCanvas";
import { asParchment } from "../../battle/babylon/pixel/pixelSurfaces";
import type { CampDress } from "./campDrawing";

/** The camp's things in pixel art, dressed as the battle's fighters and scenery are; their shadows fall on the ground by themselves. */
export function pixelDress({ fighters, scenery, materials }: PixelCanvas): CampDress {
  return {
    fighters,
    footSpot: null,
    still: (mesh: Mesh) => scenery.dress(mesh, "building"),
    paper: (mesh: Mesh) => asParchment(mesh, materials),
  };
}
