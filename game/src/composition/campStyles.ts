import type { PictureStore } from "../domain/ports/pictureStore";
import type { ModelSource } from "../presentation/battle/babylon/modelLibrary";
import type { CampArt } from "../presentation/camp/babylon/campArt";
import type { CampStyle } from "../presentation/camp/campStyles";
import { KeptPictures } from "../presentation/camp/keptPictures";
import { MadePictures } from "../presentation/camp/madePictures";
import { loadedPictures } from "../presentation/camp/pictures/loadedPictures";
import { leisure } from "../presentation/dom/leisure";
import { loadPicture } from "../presentation/dom/loadPicture";
import { campLooks } from "./campLooks";
import type { DrawnLook } from "./gameLooks";
import { GAME_LOOKS } from "./gameLooks";
import { renamed } from "./pictureStores";
import { CAMP_PICTURES } from "./theme";
import { FIGURE_SETS } from "./figureSets";

/** The 3D engine and what the camp draws with it, loaded when first needed. */
const campIn3D = () => import("./campIn3D");
type Camp = Pick<Awaited<ReturnType<typeof campIn3D>>, "smoothArt" | "pixelArt" | "drawnArt">;

/** What draws the camp in a look, and takes the pictures of who is in it. */
export const artOf = (look: DrawnLook) => ({ smoothArt, pixelArt, drawnArt }: Camp): CampArt => {
  if (look.manner === "3d") return smoothArt;
  return look.manner === "drawn" ? drawnArt(look.squares) : pixelArt(look.squares);
};

/** How the camp is drawn in each of the game's looks. The pictures taken for it are kept in `store` between visits, where there is one. */
export function campStyles(models: ModelSource, store: PictureStore | null = null): readonly CampStyle[] {
  return GAME_LOOKS.map((look) => {
    const artIn = artOf(look);
    const takePictures = () => campIn3D().then((camp) => camp.webglCampPictures(models.read, artIn(camp)));
    const kept = store ? renamed(store, (name) => `${JSON.stringify(look)} ${name}`) : undefined;
    return {
      id: look.id,
      looks: campLooks(FIGURE_SETS[look.figures]),
      pictures: loadedPictures(look.manner === "3d" ? new MadePictures(CAMP_PICTURES, new KeptPictures(takePictures, "one for all", kept, leisure)) : new KeptPictures(takePictures, "made to fit", kept, leisure), loadPicture),
      camp: () => campIn3D().then((camp) => camp.webglRoadCamp(models, artIn(camp))),
      muster: () => campIn3D().then((camp) => camp.webglMuster(models, artIn(camp))),
      afterBattle: () => campIn3D().then((camp) => camp.webglAfterBattle(models, artIn(camp))),
      ahead: (moves) => {
        for (const asked of moves) models.moves?.ahead(asked);
      },
    };
  });
}
