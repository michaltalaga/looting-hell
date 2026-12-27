import type { Sight } from "../../../src/presentation/battle/boardSight";
import type { Placed } from "../../../src/presentation/battle/boardStage";

/** The size of the canvas a map is drawn on, in pixels. */
export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 600;

/** A board looked at straight from above, as many metres of it from top to bottom as the sight says. */
export class MapStage {
  sight: Sight | null;

  constructor(sight: Sight) {
    this.sight = sight;
  }

  lookFrom(sight: Sight): void {
    this.sight = sight;
  }

  screenSpots(things: readonly Placed[]) {
    const { aim, metresHigh } = this.sight as Sight;
    const perMetre = MAP_HEIGHT / metresHigh;
    return things.map(({ id, at }) => ({ fighterId: id, x: MAP_WIDTH / 2 + (at.x - aim.x) * perMetre, y: MAP_HEIGHT / 2 - (at.z - aim.z) * perMetre }));
  }
}
