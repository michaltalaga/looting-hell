import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { CampStyle } from "../presentation/camp/campStyles";
import { KeptPictures } from "../presentation/camp/keptPictures";
import { MadePictures } from "../presentation/camp/madePictures";
import { CAMP_PICTURES } from "../themes/lootingHell/campPictures";
import { campLooks } from "./campLooks";
import { PIXEL_SIZES, pixelStyleId } from "./pixelSizes";
import { TRIAL_FIGURES } from "./trialFigures";

/** The 3D engine and what the camp draws with it, loaded when first needed. */
const campIn3D = () => import("../presentation/camp/babylon/webglRoadCamp");

/** How the camp is drawn in each of the game's looks: in ordinary 3D, and as pixel art in each pixel size. */
export function campStyles(read: ReadModel): readonly CampStyle[] {
  return [
    {
      id: "3d",
      looks: campLooks(TRIAL_FIGURES.smooth),
      pictures: new MadePictures(CAMP_PICTURES, new KeptPictures(() => campIn3D().then(({ webglCampPictures, smoothArt }) => webglCampPictures(read, smoothArt)))),
      camp: () => campIn3D().then(({ webglRoadCamp, smoothArt }) => webglRoadCamp(read, smoothArt)),
      muster: () => campIn3D().then(({ webglMuster, smoothArt }) => webglMuster(read, smoothArt)),
      afterBattle: () => campIn3D().then(({ webglAfterBattle, smoothArt }) => webglAfterBattle(read, smoothArt)),
    },
    ...PIXEL_SIZES.map((size): CampStyle => ({
      id: pixelStyleId(size),
      looks: campLooks(TRIAL_FIGURES.pixel),
      pictures: new KeptPictures(() => campIn3D().then(({ webglCampPictures, pixelArt }) => webglCampPictures(read, pixelArt(size))), "made to fit"),
      camp: () => campIn3D().then(({ webglRoadCamp, pixelArt }) => webglRoadCamp(read, pixelArt(size))),
      muster: () => campIn3D().then(({ webglMuster, pixelArt }) => webglMuster(read, pixelArt(size))),
      afterBattle: () => campIn3D().then(({ webglAfterBattle, pixelArt }) => webglAfterBattle(read, pixelArt(size))),
    })),
  ];
}
