/** The game's pages a screen can send the player to. */
export type GamePage = "title" | "games" | "camp" | "skirmish" | "account";

/** What a page is opened with, such as which saved game the camp shows. */
export type PageQuery = Readonly<Record<string, string>>;

/** Takes the player to another page of the game. */
export interface PageNavigator {
  open(page: GamePage, query?: PageQuery): void;
}
