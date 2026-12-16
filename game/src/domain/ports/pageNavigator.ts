/** The game's pages a screen can send the player to. */
export type GamePage = "title" | "camp" | "skirmish" | "account";

/** Takes the player to another page of the game. */
export interface PageNavigator {
  open(page: GamePage): void;
}
