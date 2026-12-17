// The Durable Object class that keeps one player's saved games: an account's or a guest's. Each player has an
// object of their own, named by players.ts.
import { answerGames } from "./gamesApi.ts";
import { SavedGames, type SqlRunner } from "./savedGames.ts";

/** The Durable Object's state: the part of Cloudflare's type that the games object uses. */
export interface GamesState {
  readonly storage: { readonly sql: SqlRunner };
}

export class GamesObject {
  readonly #games: SavedGames;

  constructor(state: GamesState) {
    this.#games = new SavedGames(state.storage.sql, () => Date.now(), () => crypto.randomUUID());
  }

  fetch(request: Request): Promise<Response> {
    return answerGames(request, this.#games);
  }
}
