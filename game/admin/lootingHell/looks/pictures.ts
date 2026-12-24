import type { ItemPictures } from "../../editor/itemPictures.ts";
import type { FigurePictures } from "../../stage/figurePictures.ts";
import { fighterAlone } from "./scenes.ts";

/** Pictures of a warband's fighter types, as its 3D view shows them. */
export function fighterPictures(pictures: FigurePictures): ItemPictures {
  return { pictureOf: (list, item, record) => (record.collection === "warbands" && list === "recruits" ? pictures.of(fighterAlone(item, record)) : Promise.resolve(null)) };
}
