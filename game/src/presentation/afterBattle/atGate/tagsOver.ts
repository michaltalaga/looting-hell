import type { Stance } from "../../camp/onFoot/performer";
import type { Overlay } from "../../camp/view/overlay";
import type { GateStage } from "../../gate/gateStage";
import type { Piece } from "../../ui/piece";
import type { Fought } from "../afterBattleView";
import { TAKES } from "../pictured";
import { isDown } from "../troupe/acts";

/** What is read and clicked of those who are before the gate after a battle, laid over each of them wherever they are. */
export class TagsOver {
  private readonly stage: GateStage;
  private readonly fought: readonly Fought[];

  constructor(stage: GateStage, fought: readonly Fought[]) {
    this.stage = stage;
    this.fought = fought;
  }

  /** Lays it over everybody who has a place there now. */
  lay(overlay: Overlay, stances: ReadonlyMap<string, Stance>): void {
    for (const { id, over } of this.fought) {
      const stance = stances.get(id);
      if (!stance) continue;
      const { tall, wide } = isDown(stance.pose) ? TAKES.lying : TAKES.standing;
      overlay.lay(over.tag, this.stage.footOf(stance), tall, wide);
      overlay.cover(over.covering, this.stage.band.roomOf(id));
    }
  }

  /** What has somebody's name over their head just now: it shows while they are pointed at. */
  nameOver(id: string): Piece | null {
    return this.fought.find((each) => each.id === id && each.over.isPointed)?.over.tag ?? null;
  }
}
