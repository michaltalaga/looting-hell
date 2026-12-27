import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import type { CampArt } from "../presentation/camp/babylon/campArt";
import type { CampStyle } from "../presentation/camp/campStyles";
import { KeptPictures } from "../presentation/camp/keptPictures";
import { MadePictures } from "../presentation/camp/madePictures";
import { CAMP_PICTURES } from "../themes/lootingHell/campPictures";
import { campLooks } from "./campLooks";
import type { DrawnLook } from "./gameLooks";
import { GAME_LOOKS } from "./gameLooks";
import { TRIAL_FIGURES } from "./trialFigures";

/** The 3D engine and what the camp draws with it, loaded when first needed. */
const campIn3D = () => import("../presentation/camp/babylon/webglRoadCamp");
type Camp = Pick<Awaited<ReturnType<typeof campIn3D>>, "smoothArt" | "pixelArt" | "drawnArt">;

/** What draws the camp in a look, and takes the pictures of who is in it. */
export const artOf = (look: DrawnLook) => ({ smoothArt, pixelArt, drawnArt }: Camp): CampArt => {
  if (look.manner === "3d") return smoothArt;
  return look.manner === "drawn" ? drawnArt(look.squares) : pixelArt(look.squares);
};

/** How the camp is drawn in each of the game's looks. */
export function campStyles(read: ReadModel): readonly CampStyle[] {
  return GAME_LOOKS.map((look) => {
    const artIn = artOf(look);
    const takePictures = () => campIn3D().then((camp) => camp.webglCampPictures(read, artIn(camp)));
    return {
      id: look.id,
      looks: campLooks(TRIAL_FIGURES[look.figures]),
      pictures: look.manner === "3d" ? new MadePictures(CAMP_PICTURES, new KeptPictures(takePictures)) : new KeptPictures(takePictures, "made to fit"),
      camp: () => campIn3D().then((camp) => camp.webglRoadCamp(read, artIn(camp))),
      muster: () => campIn3D().then((camp) => camp.webglMuster(read, artIn(camp))),
      afterBattle: () => campIn3D().then((camp) => camp.webglAfterBattle(read, artIn(camp))),
    };
  });
}
