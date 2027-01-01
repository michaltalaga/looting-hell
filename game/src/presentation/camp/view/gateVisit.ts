import type { CampView } from "../road/campView";
import { COMING_IN } from "../road/campView";
import type { CampStage } from "../stage/campStage";

/** From where the band is seen as it is met at the gate of Hell: near enough to tell who gives what to whom. */
const AT_THE_GATE: CampView = { ...COMING_IN, z: 62, up: 1.2, away: 14, tilt: 0.1 };

/** Where somebody waits for the band at the gate of Hell, the viewer is there as the camp opens, and goes back to where one comes in once that is over, or as soon as the player has seen enough. All of it goes on without them. */
export class GateVisit {
  /** Where they were taken; null once they have gone elsewhere. */
  private taken: CampView | null = null;

  /** The camp is about to open. */
  begin(stage: CampStage): void {
    if (!stage.goodsHome.walkHome.isMet) return;
    stage.camera.cutTo(AT_THE_GATE);
    this.taken = stage.camera.bound;
  }

  /** Keeps them there for as long as there is something to see. */
  update(stage: CampStage): void {
    if (this.taken && !stage.goodsHome.walkHome.isMet) this.leave(stage);
  }

  /** The player has seen enough; says whether they were there at all, and hadn't gone elsewhere by hand. */
  leave(stage: CampStage): boolean {
    const isThere = this.taken !== null && this.taken === stage.camera.bound;
    this.taken = null;
    if (isThere) stage.camera.goTo(stage.camera.home);
    return isThere;
  }
}
