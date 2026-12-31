import type { ItemPictures } from "../../editor/itemPictures.ts";
import type { FigurePictures } from "../../stage/figurePictures.ts";
import type { PixelFigures } from "./pixelFigures.ts";
import { fighterAlone } from "./scenes.ts";

/** Pictures of a warband's fighter types, as its 3D view shows them: one that has no model for pixel art yet shows as it is until that is made. */
export function fighterPictures(pictures: FigurePictures, pixels: PixelFigures): ItemPictures {
  return { pictureOf: (list, item, record) => (record.collection === "warbands" && list === "recruits" ? pictures.of(fighterAlone(item, record, pixels)) : Promise.resolve(null)) };
}
