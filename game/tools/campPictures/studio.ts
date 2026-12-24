// The page bake.ts takes the camp's pictures on, with the game's own studio.

import { campLooks } from "../../src/composition/campLooks";
import { everyCampPicture } from "../../src/composition/everyCampPicture";
import { siteModelFiles } from "../../src/presentation/battle/siteModelFiles";
import { STUDIO_RECIPE } from "../../src/presentation/camp/babylon/campStudio";
import { smoothArt, webglCampPictures } from "../../src/presentation/camp/babylon/webglRoadCamp";
import { LOOTING_HELL } from "../../src/themes/lootingHell/lootingHellTheme";
import type { Ingredients } from "./madeFrom.ts";

/** What the page offers bake.ts. */
export interface Studio {
  readonly pictures: readonly (Ingredients & { readonly name: string })[];
  /** Takes the picture of this name, as a PNG's data address. */
  readonly take: (name: string) => Promise<string | null>;
}
declare global {
  interface Window {
    studio?: Studio;
  }
}

const pictures = everyCampPicture(LOOTING_HELL, campLooks());
const taker = webglCampPictures((url) => siteModelFiles((address) => fetch(address)).read(url), smoothArt);
window.studio = {
  pictures: pictures.map(({ name, models, posed }) => ({ name, models, posed, recipe: STUDIO_RECIPE })),
  take: (name) => pictures.find((picture) => picture.name === name)?.take(taker) ?? Promise.resolve(null),
};
