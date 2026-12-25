import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { CampStyle } from "../presentation/camp/campStyles";
import { KeptPictures } from "../presentation/camp/keptPictures";
import { MadePictures } from "../presentation/camp/madePictures";
import { CAMP_PICTURES } from "../themes/lootingHell/campPictures";
import { campLooks } from "./campLooks";
import { PIXEL_SIZES, pixelStyleId } from "./pixelSizes";
import { TRIAL_FIGURES } from "./trialFigures";

/** Where the styles' pictures, taken in the camp itself, are served from, beside the page. */
const PICTURE_FOLDER = "textures/camp";

/** The 3D engine and what the camp draws with it, loaded when first needed. */
const campIn3D = () => import("../presentation/camp/babylon/webglRoadCamp");

/** The ways the camp can be drawn: ordinary 3D, which it opens in, and pixel art in each pixel size. */
export function campStyles(read: ReadModel): readonly CampStyle[] {
  return [
    {
      id: "3d",
      name: "3D",
      picture: `${PICTURE_FOLDER}/3d.webp`,
      looks: campLooks(TRIAL_FIGURES.smooth),
      pictures: new MadePictures(CAMP_PICTURES, new KeptPictures(() => campIn3D().then(({ webglCampPictures, smoothArt }) => webglCampPictures(read, smoothArt)))),
      camp: () => campIn3D().then(({ webglRoadCamp, smoothArt }) => webglRoadCamp(read, smoothArt)),
      afterBattle: () => campIn3D().then(({ webglAfterBattle, smoothArt }) => webglAfterBattle(read, smoothArt)),
    },
    ...PIXEL_SIZES.map((size): CampStyle => ({
      id: pixelStyleId(size),
      name: `Pixel ${size}`,
      picture: `${PICTURE_FOLDER}/${pixelStyleId(size)}.webp`,
      looks: campLooks(TRIAL_FIGURES.pixel),
      pictures: new KeptPictures(() => campIn3D().then(({ webglCampPictures, pixelArt }) => webglCampPictures(read, pixelArt(size))), "made to fit"),
      camp: () => campIn3D().then(({ webglRoadCamp, pixelArt }) => webglRoadCamp(read, pixelArt(size))),
      afterBattle: () => campIn3D().then(({ webglAfterBattle, pixelArt }) => webglAfterBattle(read, pixelArt(size))),
    })),
  ];
}
