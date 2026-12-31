import type { AfterBattleViewMaker } from "../presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../presentation/afterBattle/atGate/bandAtGate";
import type { ModelSource, ReadModel } from "../presentation/battle/babylon/modelLibrary";
import { webglStudioCanvas } from "../presentation/battle/babylon/studioCanvas";
import { finestWebglEngine } from "../presentation/battle/babylon/webglEngine";
import { babylonCamps } from "../presentation/camp/babylon/babylonCamp";
import type { CampArt } from "../presentation/camp/babylon/campArt";
import type { CampDrawingMaker } from "../presentation/camp/babylon/campDrawing";
import { CampStudio } from "../presentation/camp/babylon/campStudio";
import type { CampSceneMaker } from "../presentation/camp/campScene";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import type { PictureTaker, PortraitTaker, WeaponIconTaker } from "../presentation/camp/keptPictures";
import type { CampDrawnWith } from "../presentation/camp/view/roadCampScene";
import { roadCampScene } from "../presentation/camp/view/roadCampScene";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import { prefersStillness } from "../presentation/dom/prefersStillness";
import { pageTools } from "../presentation/dom/board/pageTools";
import { pageChalk } from "../presentation/dom/camp/chalk";
import { pageView } from "../presentation/dom/ui/pageView";
import { musterAtGate } from "../presentation/muster/musterAtGate";
import type { MusterViewMaker } from "../presentation/muster/musterView";

export { pixelArt, smoothArt } from "../presentation/camp/babylon/campArt";

/** What the camp, and a view before the gate of Hell, is drawn with. */
const drawnWith = (models: ModelSource, drawn: CampDrawingMaker): CampDrawnWith => ({
  seenIn: pageView,
  drawOn: babylonCamps({ makeEngine: finestWebglEngine, models, drawn }),
  still: () => prefersStillness(window),
  pace: (apart) => (isAutomated(window.navigator) ? keepsTime : neverJumps)(apart),
});

/** The 3D camp drawn with WebGL in this art, loaded only when the player looks at it. */
export function webglRoadCamp(models: ModelSource, { camp }: CampArt): CampSceneMaker {
  return roadCampScene({ ...drawnWith(models, camp), chalk: pageChalk(pageTools()) });
}

/** The band before the gate of Hell once a battle is over, drawn with WebGL in this art. */
export function webglAfterBattle(models: ModelSource, { camp }: CampArt): AfterBattleViewMaker {
  return bandAtGate(drawnWith(models, camp));
}

/** The band before the gate of Hell while a team is picked from it, drawn with WebGL in this art. */
export function webglMuster(models: ModelSource, { camp }: CampArt): MusterViewMaker {
  return musterAtGate(drawnWith(models, camp));
}

/** Pictures of the camp's models taken with WebGL in this art, on a canvas of their own that nobody sees. */
export function webglCampPictures(readModel: ReadModel, { studio }: CampArt): PictureTaker & PortraitTaker & WeaponIconTaker {
  return new CampStudio(webglStudioCanvas, readModel, studio);
}
