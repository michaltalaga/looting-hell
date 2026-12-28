import type { TacticalBattle } from "../../../../application/battle/tactics/tacticalBattle";
import type { BattleFighter } from "../../../../domain/battle/battleState";
import type { Board } from "../../../../domain/battle/board";
import { ShownStorey, turnsOf } from "../../shownStorey";
import type { StoreysInView } from "../../storeysInView";
import { GROUND_IN_VIEW } from "../../storeysInView";
import { StoreyPicker } from "../storeyPicker";

/** Which floor of the houses is seen on the board, and the buttons that turn to another. */
export class Floors {
  private readonly shown = new ShownStorey();
  private readonly picker = new StoreyPicker((turned) => this.shown.turnTo(turned));
  private view = GROUND_IN_VIEW;

  get element(): HTMLElement {
    return this.picker.element;
  }

  /** What of the board the last frame showed. */
  get inView(): StoreysInView {
    return this.view;
  }

  /** Opens the houses to these fighters, unless the player has turned them otherwise since. */
  openTo(fighters: readonly BattleFighter[], { board, fighters: inSight }: TacticalBattle["shown"]): void {
    this.shown.follow(fighters);
    this.view = this.shown.inView(board, inSight);
    this.picker.show(turnsOf(board), this.shown.turned);
  }

  /** Shows somebody the player goes to. */
  goTo(fighter: BattleFighter): void {
    this.shown.goTo(fighter);
  }

  /** Whoever is picked has been picked by hand just now, the same as before or not: their floor is shown again, whatever the player turned to since. */
  followAnew(): void {
    this.shown.followAnew();
  }

  /** Whether a board has any floors to turn to. */
  areOn(board: Board): boolean {
    return turnsOf(board).length > 0;
  }

  /** Turns to the next storey up or down that a house has, or to the roofs; false where there is none further that way. */
  turn(way: 1 | -1, board: Board): boolean {
    const turns = turnsOf(board);
    const next = turns[turns.indexOf(this.shown.turned) - way];
    if (next !== undefined) this.shown.turnTo(next);
    return next !== undefined;
  }
}
