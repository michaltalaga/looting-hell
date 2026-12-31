import { heightOf } from "../../../../../domain/battle/point";
import type { Mood } from "../../../../../domain/model/scenery";
import type { BoardMoment } from "../../../boardEngine";
import { GroundMistTouch } from "./groundMist";
import { LAMP_GLOW } from "./lampGlow";
import { LitEdgesTouch } from "./litEdges";
import type { PixelTouch } from "./pixelTouch";
import { PlaceColoursTouch } from "./placeColours";
import { FeetKeptClear } from "./surroundings";

/** What is laid over the picture of a battlefield: the lit edges of fighters, the mist, the glow round its lamps, and over all of it the place's own colours. */
export class BoardTouches {
  /** In the order they are laid on. */
  readonly all: readonly PixelTouch[];
  private readonly feet = new FeetKeptClear();
  private readonly edges = new LitEdgesTouch();
  private readonly mist = new GroundMistTouch(this.feet);
  private readonly colours = new PlaceColoursTouch(this.feet);

  constructor() {
    this.all = [this.edges, this.mist, LAMP_GLOW, this.colours];
  }

  /** The picture is of a place that looks like this from now on. */
  showPlace({ colours, mist }: Mood): void {
    this.colours.show(colours);
    this.mist.show(mist);
  }

  follow({ feet, lit }: Pick<BoardMoment, "feet" | "lit">): void {
    this.feet.follow(feet.map(({ at }) => ({ x: at.x, y: heightOf(at), z: at.z })));
    this.edges.follow(lit);
  }
}
