import { bandInPictures } from "../presentation/afterBattle/bandInPictures";
import type { StandIns } from "../presentation/camp/campStyles";
import { plainCampScene } from "../presentation/dom/camp/plainCampScene";
import { musterCards } from "../presentation/muster/musterCards";

/** The camp and the band without any 3D. */
export const PLAIN_VIEWS: StandIns = { camp: plainCampScene, muster: musterCards, afterBattle: bandInPictures };
