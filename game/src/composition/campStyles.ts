import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { CampArt } from "../presentation/camp/babylon/campArt";
import type { CampStyle } from "../presentation/camp/campStyles";
import { KeptPictures } from "../presentation/camp/keptPictures";
import { MadePictures } from "../presentation/camp/madePictures";
import { CAMP_PICTURES } from "../themes/lootingHell/campPictures";
import { campLooks } from "./campLooks";
import { DRAWN_ID, DRAWN_SQUARES, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";
import { TRIAL_FIGURES } from "./trialFigures";

/** The 3D engine and what the camp draws with it, loaded when first needed. */
const campIn3D = () => import("../presentation/camp/babylon/webglRoadCamp");
type Camp = Awaited<ReturnType<typeof campIn3D>>;

/** How the camp is drawn in each of the game's looks: in ordinary 3D, as pixel art in each pixel size, and with fighters that an AI drew. */
export function campStyles(read: ReadModel): readonly CampStyle[] {
  const drawnWith = (artIn: (camp: Camp) => CampArt): Pick<CampStyle, "camp" | "muster" | "afterBattle"> => ({
    camp: () => campIn3D().then((camp) => camp.webglRoadCamp(read, artIn(camp))),
    muster: () => campIn3D().then((camp) => camp.webglMuster(read, artIn(camp))),
    afterBattle: () => campIn3D().then((camp) => camp.webglAfterBattle(read, artIn(camp))),
  });
  const picturesIn = (artIn: (camp: Camp) => CampArt) => () => campIn3D().then((camp) => camp.webglCampPictures(read, artIn(camp)));
  const smooth = ({ smoothArt }: Camp) => smoothArt;
  const drawn = ({ drawnArt }: Camp) => drawnArt(DRAWN_SQUARES);
  return [
    { id: "3d", looks: campLooks(TRIAL_FIGURES.smooth), pictures: new MadePictures(CAMP_PICTURES, new KeptPictures(picturesIn(smooth))), ...drawnWith(smooth) },
    ...PIXEL_SIZES.map((size): CampStyle => {
      const pixels = ({ pixelArt }: Camp) => pixelArt(size);
      return { id: pixelStyleId(size), looks: campLooks(TRIAL_FIGURES.pixel), pictures: new KeptPictures(picturesIn(pixels), "made to fit"), ...drawnWith(pixels) };
    }),
    { id: DRAWN_ID, looks: campLooks(TRIAL_FIGURES.drawn), pictures: new KeptPictures(picturesIn(drawn), "made to fit"), ...drawnWith(drawn) },
  ];
}
