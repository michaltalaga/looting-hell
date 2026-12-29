import type { BoardScreenModel } from "../../application/view/viewModel";
import type { LaidBoard, MissionBoardView } from "../dom/board/missionBoardView";
import type { Emit } from "../dom/elements";
import { el } from "../dom/elements";
import type { CampTarget, SheetsOver, StandingBoard } from "./campScene";
import type { Room } from "./road/missionBoard";

/**
 * Where the missions are read. On `planks`, painted ones that fill the screen, while there is no camp with a board
 * standing in it; in one that has it, the player is `coming` up to that board, and once `there` the camp is seen round
 * the sheets, which follow them for a while as they are `leaving`.
 */
type Reading = "planks" | "coming" | "there" | "leaving";

/** The missions as they are read in the camp: laid over its screen, before the board that stands in the scene there, if it has one. That board is come up to and left as any building is; the missions are what it has to offer. */
export class BoardReading {
  private readonly screen: HTMLElement;
  /** What the missions are laid in, those read now and those just read: always the same, however often they are laid out anew. */
  private readonly over = el("div", { className: "camp-missions" });
  private readonly missions: MissionBoardView;
  private readonly standing: () => StandingBoard | null | undefined;
  /** The missions laid out to be read, and where; null while the player is about the camp. */
  private laid: LaidBoard | null = null;
  /** The missions just read, on their way back to the board that stands in the camp. */
  private left: LaidBoard | null = null;
  private back: () => void = () => undefined;
  private reading: Reading = "planks";

  /** `standing`: the board in the scene there is now. */
  constructor(screen: HTMLElement, missions: MissionBoardView, standing: () => StandingBoard | null | undefined) {
    this.screen = screen;
    this.missions = missions;
    this.standing = standing;
    screen.append(this.over);
  }

  get isOpen(): boolean {
    return this.laid !== null;
  }

  /** Lays the missions out, in place of those that are laid out already. */
  lay(board: BoardScreenModel, emit: Emit): void {
    if (!this.laid) this.reading = "planks";
    this.laid?.element.remove();
    this.putAwayLeft();
    this.laid = this.missions.board(board, emit);
    this.back = () => emit(board.back.intent);
    this.over.append(this.laid.element);
    this.show();
  }

  /** Leaves the missions for the camp, as their own button does. */
  goBack(): void {
    if (this.laid) this.back();
  }

  /** Brings the viewer up to the board standing in the camp, if it has one, right behind the sheets. */
  comeUp(walks: boolean): void {
    const board = this.laid && this.standing();
    if (!board) return;
    if (walks) this.reading = "coming";
    this.show();
    const sheets: SheetsOver = {
      element: this.over,
      room: () => this.roomForSheets(),
      follow: (nailed, way) => (this.laid ?? this.left)?.follow(nailed, way) ?? false,
      leave: () => this.goBack(),
    };
    board.comeUp(sheets, !walks).then(() => {
      if (!this.laid) return;
      this.reading = "there";
      this.show();
      if (walks) this.laid.element.focus({ preventScroll: true });
    }).catch((error: unknown) => console.warn("The mission board couldn't be come up to", error));
  }

  /** The sheets go back to the board they hang on in the camp, if it has one; at once, unless the player was just reading them. */
  leave(): void {
    if (!this.laid) return;
    const walks = this.screen.isConnected;
    const { laid } = this;
    const board = this.standing();
    this.laid = null;
    if (board && walks && this.reading !== "planks") {
      this.left = laid;
      laid.keepPlaces();
      laid.element.inert = true;
      laid.element.dataset["reading"] = "leaving" satisfies Reading;
    } else {
      laid.element.remove();
    }
    this.reading = "planks";
    board?.goBack(!walks).then(() => {
      if (this.left === laid) this.putAwayLeft();
    }).catch((error: unknown) => console.warn("The mission board couldn't be left", error));
    this.show();
  }

  /** The scene is gone: missions being read stay before the player, on planks until there is a board behind them again, and sheets on their way back have none left to go back to. */
  loseBoard(): void {
    this.putAwayLeft();
    this.reading = "planks";
    this.show();
  }

  /** Takes the missions away at once. */
  end(): void {
    this.laid?.element.remove();
    this.laid = null;
    this.loseBoard();
  }

  /**
   * The player picks something in the camp round the sheets, or nothing, where there is nothing to pick. Says whether that
   * leads them away from the missions: not from the board to itself, nor from what lies open of a mission, which is put away
   * first, nor on the way to the board, as the second click of two would have them turn round.
   */
  isLeftFor(target: CampTarget | null): boolean {
    if (target && target.kind !== "missions") return true;
    return this.laid?.closeOpen() === false && target === null && this.reading === "there";
  }

  private putAwayLeft(): void {
    this.left?.element.remove();
    this.left = null;
  }

  private show(): void {
    this.screen.classList.toggle("reading", this.laid !== null);
    if (this.laid) this.laid.element.dataset["reading"] = this.reading;
  }

  /** The part of the view the sheets take, as much of them as is in sight. */
  private roomForSheets(): Room {
    const view = this.screen.getBoundingClientRect();
    const sheets = this.laid?.sheets.getBoundingClientRect() ?? view;
    const [left, top] = [Math.max(sheets.left, view.left), Math.max(sheets.top, view.top)];
    return { left: left - view.left, top: top - view.top, wide: Math.min(sheets.right, view.right) - left, high: Math.min(sheets.bottom, view.bottom) - top };
  }
}
