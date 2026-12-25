import type { Mesh } from "@babylonjs/core";
import type { PixelCanvas } from "../../battle/babylon/pixel/pixelCanvas";
import type { CampDress, SoulDress } from "./campDrawing";
import { SOUL_COLOUR } from "./soulLook";

/** The camp's things in pixel art, dressed as the battle's fighters and scenery are; their shadows fall on the ground by themselves. */
export function pixelDress({ fighters, scenery, materials }: PixelCanvas): CampDress {
  const still = (mesh: Mesh) => scenery.dress(mesh, "building");
  const soul: SoulDress = {
    body(mesh) {
      mesh.material = materials.faint("soul", SOUL_COLOUR);
    },
    show: (share) => materials.faint("soul", SOUL_COLOUR).setFloat("seen", share),
  };
  return { fighters, soul, footSpot: null, still, paper: still };
}
