import type { ThingEngine } from "../../engine/thingEngine";
import type { Gathering } from "../road/gathering";
import { missionBoardOf, tallyBoardOf } from "../road/gathering";
import type { Standing } from "../road/ground";
import { MissionSheets } from "./missionSheets";
import { TallyChalk } from "./tallyChalk";

/** What there is to read on the boards that stand where a band gathers, each null where that board isn't. */
export class WrittenBoards {
  /** The missions' sheets. */
  readonly sheets: MissionSheets | null;
  /** The number of missions without a death. */
  readonly tally: TallyChalk | null;

  /** `heightAt`: how high the ground is under what stands there; `changed` is told whenever something else is to be read. */
  constructor(engine: Pick<ThingEngine, "hang">, gathering: Gathering, heightAt: (at: Standing) => number, changed: () => void) {
    const [missions, tally] = [missionBoardOf(gathering), tallyBoardOf(gathering)];
    this.sheets = missions ? new MissionSheets(engine, missions, heightAt(missions), changed) : null;
    this.tally = tally ? new TallyChalk(engine, tally, heightAt(tally), changed) : null;
  }
}
