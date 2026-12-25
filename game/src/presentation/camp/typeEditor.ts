import type { RosterRowModel } from "../../application/view/viewModel";

/** Changes the type of one of the band's fighters, such as what every Rioter wears, from the camp itself: there only where the content editor runs beside the game. */
export interface FighterTypeEditor {
  open(warbandTypeId: string, fighter: RosterRowModel): void;
}
