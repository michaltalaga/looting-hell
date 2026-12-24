/** Gets a camp ready before it is opened, while the player is still choosing a game. */
export interface CampHeadStart {
  /** `warbandTypeId`: whose camp the player will most likely open. */
  begin(warbandTypeId: string): void;
}
