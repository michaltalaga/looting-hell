import type { RosterRowModel } from "../../application/view/viewModel";

/** Changes the type of one of the band's fighters, such as what every Rioter wears, from the camp itself: there only where the content editor runs beside the game. */
export interface FighterTypeEditor {
  /** Covers the camp until the player saves or closes it; `onClosed` is told then. */
  open(warbandTypeId: string, fighter: RosterRowModel, onClosed?: () => void): void;
}
