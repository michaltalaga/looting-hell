import type { BoardScreenModel, MissionCardModel } from "../../../application/view/viewModel";
import type { Emit } from "../elements";

/**
 * How the missions on offer look: parchments nailed to a board, for the warbands there are. A band that hears
 * of its missions another way gets a provider of its own.
 */
export interface MissionBoardView {
  /** The screen a mission is picked on. */
  board(model: BoardScreenModel, emit: Emit): HTMLElement;
  /** One mission written up as it is on the board, to keep beside the band while a team is picked. */
  notice(mission: MissionCardModel): HTMLElement;
}

/** Where the picture on each mission's notice is, by the mission's id; a mission with none is written in words alone. */
export type MissionPictures = ReadonlyMap<string, string>;
