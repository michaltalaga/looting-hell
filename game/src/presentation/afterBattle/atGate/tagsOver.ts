import type { Stance } from "../../camp/onFoot/performer";
import type { Overlay } from "../../camp/view/overlay";
import type { GateStage } from "../../gate/gateStage";
import type { Piece } from "../../ui/piece";
import type { Fought } from "../afterBattleView";
import { TAKES } from "../pictured";
import { isDown } from "../troupe/acts";
import type { WhoAwaits } from "./whoAwaits";

/** What is read and clicked of those who are before the gate after a battle, laid over each of them wherever they are. */
export class TagsOver {
  private readonly stage: GateStage;
  private readonly fought: readonly Fought[];
  private readonly awaiting: Pick<WhoAwaits, "words">;

  constructor(stage: GateStage, fought: readonly Fought[], awaiting: Pick<WhoAwaits, "words">) {
    this.stage = stage;
    this.fought = fought;
    this.awaiting = awaiting;
  }

  /** Lays it over everybody who has a place there now. */
  lay(overlay: Overlay, stances: ReadonlyMap<string, Stance>): void {
    const layOver = (id: string, tag: Piece) => {
      const stance = stances.get(id);
      if (!stance) return;
      const { tall, wide } = isDown(stance.pose) ? TAKES.lying : TAKES.standing;
      overlay.lay(tag, this.stage.footOf(stance), tall, wide);
    };
    for (const { id, over } of this.fought) {
      layOver(id, over.tag);
      if (stances.has(id)) overlay.cover(over.covering, this.stage.band.roomOf(id));
    }
    for (const { id, tag, isSeen } of this.awaiting.words) {
      if (isSeen) layOver(id, tag);
      else overlay.take(tag);
    }
  }

  /** What has somebody's name over their head just now: it shows while they are pointed at. */
  nameOver(id: string): Piece | null {
    return this.fought.find((each) => each.id === id && each.over.isPointed)?.over.tag ?? null;
  }
}
