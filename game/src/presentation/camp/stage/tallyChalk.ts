import type { Hanging, Sheet, ThingEngine } from "../../engine/thingEngine";
import { Matrix, spotsIn } from "../../space/matrix";
import type { Canvas } from "../../ui/piece";
import type { Standing } from "../road/ground";
import { LID } from "../road/tallyBoard";
import { turnOf } from "../road/thing";

/** The corners of what is written, by rows, from the top left one as one looks at it: how far to the left and up from its middle each is, in halves of its size. */
const CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
/** The same corners in the picture, and the two triangles between them. */
const PICTURED = CORNERS.flatMap(([left, up]) => [(1 - left) / 2, (1 + up) / 2]);
const FACES = [0, 2, 1, 1, 2, 3];

/** The number chalked on the board that counts missions without a death, where it stands. */
export class TallyChalk {
  private readonly engine: Pick<ThingEngine, "hang">;
  private readonly changed: () => void;
  private readonly corners: readonly number[];
  private hanging: Hanging | null = null;

  /** `height`: how high the ground is where the board stands; `changed` is told whenever something else is written there. */
  constructor(engine: Pick<ThingEngine, "hang">, board: Standing, height: number, changed: () => void) {
    this.engine = engine;
    this.changed = changed;
    this.corners = Array.from(spotsIn(roomOnLid(), Matrix.RotationY(turnOf(board.turn)).multiply(Matrix.Translation(board.x, height, board.z))));
  }

  /** Writes this there in place of what was; nothing without a picture. */
  write(picture: Canvas | null): void {
    this.hanging?.remove();
    const sheet: Sheet = { corners: this.corners, pictured: PICTURED, faces: FACES };
    this.hanging = picture && this.engine.hang("tally", sheet, picture);
    this.changed();
  }
}

/** The room for a number, on the board's own axes: its front looks along +Z there, and its right, as one looks at it, is -X. */
function roomOnLid(): readonly number[] {
  const lean = (LID.leans * Math.PI) / 180;
  return CORNERS.flatMap(([left, up]) => {
    const along = LID.middle + (up * LID.high) / 2;
    return [(left * LID.wide) / 2, LID.foot + along * Math.cos(lean) + LID.out * Math.sin(lean), LID.out * Math.cos(lean) - along * Math.sin(lean)];
  });
}
