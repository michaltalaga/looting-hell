// The page bake.ts takes the pictures of fighters, their weapons and relics on, with the game's own studio.

import { artOf } from "../../src/composition/campStyles";
import { campLooks } from "../../src/composition/campLooks";
import { everyCampPicture } from "../../src/composition/everyCampPicture";
import { everyPortrait } from "../../src/composition/everyPortrait";
import { GAME_LOOKS } from "../../src/composition/gameLooks";
import type { DrawnLook } from "../../src/composition/gameLooks";
import { THEME, TRIAL_BANDS, TRIAL_WEAPONS } from "../../src/composition/theme";
import { everyWeaponIcon } from "../../src/composition/weaponIcons";
import type { ReadModel } from "../../src/presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "../../src/presentation/battle/siteModelFiles";
import { ICON_RECIPE, PORTRAIT_RECIPE, STUDIO_RECIPE } from "../../src/presentation/camp/babylon/campStudio";
import { drawnArt, pixelArt, smoothArt, webglCampPictures } from "../../src/presentation/camp/babylon/webglRoadCamp";
import type { Ingredients } from "./madeFrom.ts";

/** The pictures of one kind, which are kept in a folder of their own. */
export type PictureKind = "camp" | "portraits" | "weaponIcons";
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
const camp = everyCampPicture(THEME, campLooks());
const portraits = everyPortrait(THEME, TRIAL_BANDS);
const weaponIcons = everyWeaponIcon([...THEME.equipment, ...TRIAL_WEAPONS]);

/** The studio of the look a picture was last taken in, which stays set up for the next one in it. */
let open: { readonly look: DrawnLook; readonly studio: ReturnType<typeof webglCampPictures> } | null = null;
function studioIn(look: DrawnLook): ReturnType<typeof webglCampPictures> {
  if (open?.look !== look) {
    open?.studio.rest();
    open = { look, studio: webglCampPictures(read, artOf(look)({ smoothArt, pixelArt, drawnArt })) };
  }
  return open.studio;
}
const takers: Readonly<Record<PictureKind, (name: string) => Promise<string | null> | undefined>> = {
  camp: (name) => camp.find((picture) => picture.name === name)?.take(studioIn(GAME_LOOKS[0])),
  portraits: (name) => {
    const portrait = portraits.find((each) => each.name === name);
    return portrait?.take(studioIn(portrait.look));
  },
  weaponIcons: (name) => {
    const icon = weaponIcons.find((each) => each.name === name);
    return icon?.take(studioIn(icon.look));
  },
};
window.studio = {
  pictures: {
    camp: camp.map(({ name, models, posed }) => ({ name, models, posed, recipe: STUDIO_RECIPE })),
    portraits: portraits.map(({ name, models, posed }) => ({ name, models, posed, recipe: PORTRAIT_RECIPE })),
    weaponIcons: weaponIcons.map(({ name, models, posed }) => ({ name, models, posed, recipe: ICON_RECIPE })),
  },
  take: (kind, name) => takers[kind](name) ?? Promise.resolve(null),
};
