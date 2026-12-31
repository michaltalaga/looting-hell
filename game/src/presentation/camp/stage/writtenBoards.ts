import type { ThingEngine } from "../../engine/thingEngine";
import type { CampLook } from "../road/campLook";
import { missionBoardOf } from "../road/gathering";
import type { Standing } from "../road/ground";
import { tallyBoardOf } from "../road/sceneryNow";
import { MissionSheets } from "./missionSheets";
import { TallyChalk } from "./tallyChalk";

/** What there is to read on the boards that stand in a camp, each null where that board isn't. */
export class WrittenBoards {
  /** The missions' sheets. */
  readonly sheets: MissionSheets | null;
  /** The missions without a death, stroke by stroke. */
  readonly tally: TallyChalk | null;

  /** `heightAt`: how high the ground is under what stands there; `changed` is told whenever something else is to be read. */
  constructor(engine: Pick<ThingEngine, "hang">, look: Pick<CampLook, "gathering" | "roadside">, heightAt: (at: Standing) => number, changed: () => void) {
    const [missions, tally] = [missionBoardOf(look.gathering), tallyBoardOf(look)];
    this.sheets = missions ? new MissionSheets(engine, missions, heightAt(missions), changed) : null;
    this.tally = tally ? new TallyChalk(engine, tally, heightAt(tally), changed) : null;
  }
}
