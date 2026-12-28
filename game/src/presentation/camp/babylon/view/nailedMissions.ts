import type { MissionCardModel } from "../../../../application/view/missionCardModel";
import type { SheetStrip } from "../../../dom/board/missionBoardView";
import type { SheetMaker } from "../../campScene";

/** Has the missions' sheets drawn that hang on the board, whenever they are others than before. */
export class NailedMissions {
  private readonly draw: SheetMaker;
  /** Hangs them up; null where they couldn't be drawn. */
  private readonly nail: (strip: SheetStrip | null) => void;
  private readonly isWanted: () => boolean;
  /** Which they are, and on which board. */
  private nailed = "";
  private isDrawing = false;

  /** `isWanted`: whether anybody still looks by the time they are drawn. */
  constructor(draw: SheetMaker, nail: (strip: SheetStrip | null) => void, isWanted: () => boolean) {
    this.draw = draw;
    this.nail = nail;
    this.isWanted = isWanted;
  }

  /** Whether they are still being drawn. */
  get loading(): boolean {
    return this.isDrawing;
  }

  /** `board` is another once the board was set up anew, with nothing on it. */
  show(board: string, missions: readonly MissionCardModel[]): void {
    const key = JSON.stringify([board, missions]);
    if (key === this.nailed) return;
    this.nailed = key;
    this.isDrawing = true;
    this.draw(missions).catch((error: unknown) => {
      console.warn("The missions' sheets couldn't be drawn", error);
      return null;
    }).then((strip) => {
      if (key !== this.nailed || !this.isWanted()) return;
      this.isDrawing = false;
      this.nail(strip);
    }).catch((error: unknown) => console.warn("The missions' sheets couldn't be nailed up", error));
  }
}
