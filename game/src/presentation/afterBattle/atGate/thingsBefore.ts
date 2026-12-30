import type { Room } from "../../battle/room/room";
import { roundRoom } from "../../battle/room/room";
import { roomThere } from "../../camp/onFoot/rooms";
import type { CampLook } from "../../camp/road/campLook";
import type { GateStage } from "../../gate/gateStage";
import { HEAP_REACH } from "../heaped";
import type { LineUp } from "../lineUp";
import type { BeforeBand } from "../pictured";
import type { Before } from "../troupe/troupe";

/** Nobody comes nearer to the middle of the pile than this, nor so near over it, in metres. */
const PILE_ROOM = roundRoom(HEAP_REACH + 0.05, 0.5);
/** What the chest and the desk of Hell's customs are placed as. */
const CHEST = "chest";
const DESK = "customs-desk";

/** The things that stand before the band: which there are, as what they are drawn, and how much room they take from whoever walks there. */
export class ThingsBefore {
  private readonly stage: Pick<GateStage, "models" | "heightAt">;
  private readonly look: Pick<CampLook, "models">;
  private readonly there: BeforeBand;

  constructor(stage: Pick<GateStage, "models" | "heightAt">, look: Pick<CampLook, "models">, there: BeforeBand) {
    this.stage = stage;
    this.look = look;
    this.there = there;
  }

  place({ chest, customs }: LineUp): void {
    const { chest: chestModel, customsDesk } = this.look.models;
    if (this.there.chest) this.stage.models.place(CHEST, { ...chest, model: chestModel, height: this.stage.heightAt(chest) });
    if (this.there.customs) this.stage.models.place(DESK, { ...customs, model: customsDesk, height: this.stage.heightAt(customs) });
  }

  inTheWay({ chest, pile, customs }: LineUp): Before {
    const asDrawn = (name: string) => (): Room => this.stage.models.roomOf(name);
    return {
      chest: this.there.chest ? { at: chest, room: asDrawn(CHEST) } : null,
      pile: this.there.pile ? { at: pile, room: () => roomThere(PILE_ROOM, pile) } : null,
      desk: this.there.customs ? { at: customs, room: asDrawn(DESK) } : null,
    };
  }
}
