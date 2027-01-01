import type { SheetStrip } from "../../board/missionBoardView";
import type { Hanging, Sheet, ThingEngine } from "../../engine/thingEngine";
import { inThrees } from "../../space/box";
import type { Matrix } from "../../space/matrix";
import { spotsIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { NailedSheet, Planks, StandingBoard } from "../road/missionBoard";
import { nailSheets, planksPlace } from "../road/missionBoard";

/** A sheet is held by its nail and curls away from the planks towards its foot: so far, in metres, in so many steps down. */
const CURL = { out: 0.035, steps: 5 } as const;
/** A sheet's points go down it in pairs, the left one first: how many it has, and which are its corners, clockwise from the top left. */
const POINTS = (CURL.steps + 1) * 2;
const CORNERS = [0, 1, POINTS - 1, POINTS - 2] as const;

/** The missions' sheets on what they are nailed to in the camp, one for each: drawn as one, whatever their number. */
export class MissionSheets {
  private readonly engine: Pick<ThingEngine, "hang">;
  private readonly changed: () => void;
  private readonly planks: Planks;
  /** Where the axes of the side of it are that they hang on. */
  private readonly place: Matrix;
  private hanging: Hanging | null = null;
  private points: readonly Vector3[] = [];

  /** `height`: how high the ground is where the board stands; `changed` is told whenever other sheets hang there. */
  constructor(engine: Pick<ThingEngine, "hang">, board: StandingBoard, height: number, changed: () => void) {
    this.engine = engine;
    this.changed = changed;
    this.planks = board.planks;
    this.place = planksPlace(board, height);
  }

  /** Where each sheet's corners are, clockwise from its top left one as one looks at it. */
  get corners(): readonly (readonly Vector3[])[] {
    return Array.from({ length: this.points.length / POINTS }, (_, index) => CORNERS.map((point) => this.points[index * POINTS + point] as Vector3));
  }

  /** Nails these up in place of those there were; none without a picture of them. */
  nail(strip: SheetStrip | null): void {
    this.hanging?.remove();
    this.hanging = null;
    this.points = [];
    this.changed();
    if (!strip || strip.hangs.length === 0) return;
    const sheet = sheetsOf(nailSheets(strip.hangs.length, this.planks), strip.hangs, this.planks);
    const corners = spotsIn(sheet.corners, this.place);
    this.points = inThrees(corners);
    this.hanging = this.engine.hang("mission sheets", { ...sheet, corners: Array.from(corners) }, strip.picture);
  }

  /** Whether they are seen: not while the same sheets lie over the picture, to be read. */
  setShown(shown: boolean): void {
    this.hanging?.show(shown);
  }
}

/** The sheets as triangles before the planks, on the axes of the side they hang on, each with its own column of the picture. */
function sheetsOf(sheets: readonly NailedSheet[], hangs: SheetStrip["hangs"], { middle, out }: Planks): Sheet {
  const corners: number[] = [];
  const pictured: number[] = [];
  const faces: number[] = [];
  sheets.forEach(({ right, up, wide, high }, index) => {
    const { tilt, drop } = hangs[index] ?? { tilt: 0, drop: 0 };
    const lean = (tilt * Math.PI) / 180;
    const first = corners.length / 3;
    for (let step = 0; step <= CURL.steps; step += 1) {
      const down = step / CURL.steps;
      for (const side of [0, 1]) {
        const [x, y] = [(side - 0.5) * wide, (0.5 - down) * high];
        corners.push(-(right + x * Math.cos(lean) + y * Math.sin(lean)), middle + up - drop * wide - x * Math.sin(lean) + y * Math.cos(lean), out + CURL.out * down ** 2);
        pictured.push((index + side) / sheets.length, 1 - down);
      }
      if (step === 0) continue;
      const corner = first + step * 2;
      faces.push(corner - 2, corner, corner - 1, corner - 1, corner, corner + 1);
    }
  });
  return { corners, pictured, faces };
}
