import type { BattlePicture, FighterShown } from "../../../../application/view/battle/battlePicture";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { PieceOf } from "../../../ui/piece";
import { live } from "../../../ui/pieces";
import type { Turned } from "../../shownStorey";
import { ROOFS, ShownStorey, turnsOf } from "../../shownStorey";
import type { StoreysInView } from "../../storeysInView";
import { GROUND_IN_VIEW } from "../../storeysInView";
import { storeyPicker } from "../storeyPicker";

/** Which floor of the houses is seen on the board, and the buttons that turn to another. */
export class Floors {
  private readonly shown = new ShownStorey();
  /** The buttons, which change as the board does. */
  readonly picker: PieceOf<"live">;
  private changed: () => void = () => undefined;
  /** What the buttons show: what can be turned to, and what it is turned to. */
  private offered: { readonly turns: readonly Turned[]; readonly turned: Turned } = { turns: [], turned: ROOFS };
  private view = GROUND_IN_VIEW;

  constructor() {
    const listen = (changed: () => void) => {
      this.changed = changed;
      return () => (this.changed = () => undefined);
    };
    this.picker = live(listen, () => storeyPicker(this.offered.turns, this.offered.turned, (turned) => this.shown.turnTo(turned)));
  }

  /** What of the board the last frame showed. */
  get inView(): StoreysInView {
    return this.view;
  }

  /** Opens the houses to these fighters, unless the player has turned them otherwise since. */
  openTo(fighters: readonly Pick<FighterShown, "id" | "at">[], { board, fighters: inSight }: Pick<BattlePicture, "board" | "fighters">): void {
    this.shown.follow(fighters);
    this.view = this.shown.inView(board, inSight);
    this.offer(turnsOf(board), this.shown.turned);
  }

  /** Shows somebody the player goes to. */
  goTo(fighter: FighterShown): void {
    this.shown.goTo(fighter);
  }

  /** Whoever is picked has been picked by hand just now, the same as before or not: their floor is shown again, whatever the player turned to since. */
  followAnew(): void {
    this.shown.followAnew();
  }

  /** Whether a board has any floors to turn to. */
  areOn(board: BoardPicture): boolean {
    return turnsOf(board).length > 0;
  }

  /** Turns to the next storey up or down that a house has, or to the roofs; false where there is none further that way. */
  turn(way: 1 | -1, board: BoardPicture): boolean {
    const turns = turnsOf(board);
    const next = turns[turns.indexOf(this.shown.turned) - way];
    if (next !== undefined) this.shown.turnTo(next);
    return next !== undefined;
  }

  /** Shows the buttons anew once they are others; asked at every frame. */
  private offer(turns: readonly Turned[], turned: Turned): void {
    if (turned === this.offered.turned && turns.join() === this.offered.turns.join()) return;
    this.offered = { turns, turned };
    this.changed();
  }
}
