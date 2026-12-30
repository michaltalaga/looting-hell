import type { CampLook } from "../road/campLook";
import type { CampFigures } from "./campFigures";
import type { Relics } from "./relics";
import type { Shovels } from "./shovels";
import { shovelFor } from "./shovels";
import type { WalkHome } from "../onFoot/home/walkHome";

/** Who has to do with a relic that is brought home. */
export interface RelicsWay {
  readonly look: CampLook;
  readonly walkHome: WalkHome;
  readonly figures: CampFigures;
  readonly relics: Relics;
  readonly shovels: Shovels;
}

/** A relic brought home is in the arms of whoever brings it, and from when they let go of it in its place. */
export class RelicInArms {
  private readonly way: RelicsWay;

  constructor(way: RelicsWay) {
    this.way = way;
  }

  /** Has it where it is now. */
  handOver(): void {
    const { look, walkHome: { bringer, relicOut }, figures, relics, shovels } = this.way;
    const model = bringer && look.relicModel(bringer.lootId);
    figures.bring(bringer && model ? { id: bringer.bearerId, model } : null);
    relics.keepOut(relicOut);
    shovels.bear(bringer && shovelFor(relics.windowOf(bringer.lootId)) ? relics.buildingOf(bringer.lootId) : null);
  }
}
