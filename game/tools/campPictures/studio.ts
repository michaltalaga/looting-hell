// The page bake.ts takes the pictures of fighters and relics on, with the game's own studio.

import { artOf } from "../../src/composition/campStyles";
import { campLooks } from "../../src/composition/campLooks";
import { everyCampPicture } from "../../src/composition/everyCampPicture";
import { everyPortrait } from "../../src/composition/everyPortrait";
import type { ReadModel } from "../../src/presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "../../src/presentation/battle/siteModelFiles";
import { PORTRAIT_RECIPE, STUDIO_RECIPE } from "../../src/presentation/camp/babylon/campStudio";
import { drawnArt, pixelArt, smoothArt, webglCampPictures } from "../../src/presentation/camp/babylon/webglRoadCamp";
import { LOOTING_HELL } from "../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS } from "../../src/themes/trialBattle/trialBands";
import type { Ingredients } from "./madeFrom.ts";

/** The pictures of one kind, which are kept in a folder of their own. */
export type PictureKind = "camp" | "portraits";
/** What the page offers bake.ts. */
export interface Studio {
  readonly pictures: Readonly<Record<PictureKind, readonly (Ingredients & { readonly name: string })[]>>;
  /** Takes the picture of this kind and name, as a PNG's data address. */
  readonly take: (kind: PictureKind, name: string) => Promise<string | null>;
}
declare global {
  interface Window {
    studio?: Studio;
  }
}

const read: ReadModel = (url) => siteModelFiles((address) => fetch(address)).read(url);
const camp = everyCampPicture(LOOTING_HELL, campLooks());
const portraits = everyPortrait(LOOTING_HELL, TRIAL_BANDS);
const takers: Readonly<Record<PictureKind, (name: string) => Promise<string | null> | undefined>> = {
  camp: (name) => camp.find((picture) => picture.name === name)?.take(webglCampPictures(read, smoothArt)),
  portraits: (name) => {
    const portrait = portraits.find((each) => each.name === name);
    return portrait?.take(webglCampPictures(read, artOf(portrait.look)({ smoothArt, pixelArt, drawnArt })));
  },
};
window.studio = {
  pictures: {
    camp: camp.map(({ name, models, posed }) => ({ name, models, posed, recipe: STUDIO_RECIPE })),
    portraits: portraits.map(({ name, models, posed }) => ({ name, models, posed, recipe: PORTRAIT_RECIPE })),
  },
  take: (kind, name) => takers[kind](name) ?? Promise.resolve(null),
};
