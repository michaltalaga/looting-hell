import type { Emit } from "../../application/view/intent";
import type { BoardScreenModel } from "../../application/view/viewModel";
import type { LaidBoard, MissionBoardView, Reading } from "../board/missionBoardView";
import type { Box } from "../space/spot";
import type { Piece } from "../ui/piece";
import { box } from "../ui/pieces";
import { Place } from "../ui/place";
import type { CampTarget, SheetsOver, StandingBoard } from "./campScene";
import type { Room } from "./road/missionBoard";

/** What the missions need of the camp they are read in. */
export interface ReadingHost {
  /** The screen they are laid over. */
  readonly screen: Place;
  /** The board in the scene there is now. */
  readonly standing: () => StandingBoard | null | undefined;
  /** Something came to lie over the screen, or went. */
  readonly changed: () => void;
}

/** The missions laid out once, known by a key. */
interface Laid extends LaidBoard {
  readonly key: string;
}

const NO_ROOM: Box = { left: 0, right: 0, top: 0, bottom: 0 };

/** The missions as they are read in the camp: laid over its screen, before the board that stands in the scene there, if it has one. That board is come up to and left as any building is; the missions are what it has to offer. */
export class BoardReading {
  private readonly missions: MissionBoardView;
  private readonly host: ReadingHost;
  /** Where the missions are laid, those read now and those just read. */
  private readonly over = new Place();
  /** The missions laid out to be read, and where; null while the player is about the camp. */
  private laid: Laid | null = null;
  /** The missions just read, on their way back to the board that stands in the camp. */
  private left: Laid | null = null;
  private back: () => void = () => undefined;
  private reading: Reading = "planks";
  /** How many times they have been laid out, by which one time is told from another. */
  private times = 0;

  constructor(missions: MissionBoardView, host: ReadingHost) {
    this.missions = missions;
    this.host = host;
  }

  get isOpen(): boolean {
    return this.laid !== null;
  }

  /** What lies over the camp's screen: whatever there is of the missions now, on top last. */
  get piece(): Piece {
    return { ...box({ name: "camp-missions" }, ...[this.left, this.laid].map((each) => each && { ...each.piece, key: each.key })), place: this.over };
  }

  /** Lays the missions out, in place of those that are laid out already. */
  lay(board: BoardScreenModel, emit: Emit): void {
    if (!this.laid) this.reading = "planks";
    this.left = null;
    this.laid = { ...this.missions.board(board, emit), key: `missions ${this.times += 1}` };
    this.back = () => emit(board.back.intent);
    this.show();
  }

  /** Leaves the missions for the camp, as their own button does. */
  goBack(): void {
    if (this.laid) this.back();
  }

  /** Brings the viewer up to the board standing in the camp, if it has one, right behind the sheets. */
  comeUp(walks: boolean): void {
    const board = this.laid && this.host.standing();
    if (!board) return;
    if (walks) this.reading = "coming";
    this.show();
    const sheets: SheetsOver = {
      over: this.over,
      room: () => this.roomForSheets(),
      follow: (nailed, way) => (this.laid ?? this.left)?.follow(nailed, way) ?? false,
      leave: () => this.goBack(),
    };
    board.comeUp(sheets, !walks).then(() => {
      if (!this.laid) return;
      this.reading = "there";
      this.show();
      if (walks) this.laid.takeKeys();
    }).catch((error: unknown) => console.warn("The mission board couldn't be come up to", error));
  }

  /** The sheets go back to the board they hang on in the camp, if it has one; at once, unless the player was just reading them. */
  leave(): void {
    if (!this.laid) return;
    const walks = this.host.screen.isThere;
    const { laid } = this;
    const board = this.host.standing();
    this.laid = null;
    if (board && walks && this.reading !== "planks") {
      this.left = laid;
      laid.keepPlaces();
      laid.read("leaving");
    }
    this.reading = "planks";
    board?.goBack(!walks).then(() => {
      if (this.left !== laid) return;
      this.left = null;
      this.host.changed();
    }).catch((error: unknown) => console.warn("The mission board couldn't be left", error));
    this.show();
  }

  /** The scene is gone: missions being read stay before the player, on planks until there is a board behind them again, and sheets on their way back have none left to go back to. */
  loseBoard(): void {
    this.left = null;
    this.reading = "planks";
    this.show();
  }

  /** Takes the missions away at once. */
  end(): void {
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

  private show(): void {
    this.laid?.read(this.reading);
    this.host.changed();
  }

  /** The part of the view the sheets take, as much of them as is in sight. */
  private roomForSheets(): Room {
    const view = this.host.screen.box ?? NO_ROOM;
    const sheets = this.laid?.sheets.box ?? view;
    const [left, top] = [Math.max(sheets.left, view.left), Math.max(sheets.top, view.top)];
    return { left: left - view.left, top: top - view.top, wide: Math.min(sheets.right, view.right) - left, high: Math.min(sheets.bottom, view.bottom) - top };
  }
}
