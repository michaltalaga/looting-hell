import type { Room } from "../../battle/room/room";
import type { CampModels } from "./campModels";

/** Every square of so many metres of a building or a stall takes room of its own, so that one may walk in where nothing stands. */
export const WALKED_INTO = 0.5;

/** The room that everything takes that stands in the camp, each thing measured once, on its own model. */
export class ThingRooms {
  private readonly models: Pick<CampModels, "isMeasured" | "roomOf">;
  private readonly names: () => readonly string[];

  /** `names`: those of what one can't walk through, as it is now. */
  constructor(models: Pick<CampModels, "isMeasured" | "roomOf">, names: () => readonly string[]) {
    this.models = models;
    this.names = names;
  }

  get all(): readonly Room[] {
    return this.names().map((name) => this.models.roomOf(name, WALKED_INTO));
  }

  /** Measures one thing more, as it takes a while: the room that has come to be taken, or null once all is measured. */
  measureNext(): Room | null {
    const next = this.names().find((name) => !this.models.isMeasured(name, WALKED_INTO));
    return next === undefined ? null : this.models.roomOf(next, WALKED_INTO);
  }
}
