// The Durable Object class that keeps one player's saved games: an account's or a guest's. Each player has an
// object of their own, named by players.ts.
import { answerGames, FORGET_AFTER_HEADER } from "./gamesApi.ts";
import { SavedGames, type SqlRunner } from "./savedGames.ts";

/** The Durable Object's state: the part of Cloudflare's type that the games object uses. */
export interface GamesState {
  readonly storage: {
    readonly sql: SqlRunner;
    /** When the object's alarm goes off, in milliseconds since 1970, or null when none is set. */
    getAlarm(): Promise<number | null>;
    setAlarm(at: number): Promise<void>;
  };
}

/** The alarm is put off at most once in this long, so that not every request writes. */
const ALARM_PUT_OFF_MS = 24 * 60 * 60 * 1000;

export class GamesObject {
  readonly #games: SavedGames;
  readonly #storage: GamesState["storage"];

  constructor(state: GamesState) {
    this.#storage = state.storage;
    this.#games = new SavedGames(state.storage.sql, () => Date.now(), () => crypto.randomUUID());
  }

  async fetch(request: Request): Promise<Response> {
    const keptSeconds = Number(request.headers.get(FORGET_AFTER_HEADER) ?? 0);
    if (keptSeconds > 0) await this.#forgetAt(Date.now() + keptSeconds * 1000);
    return answerGames(request, this.#games);
  }

  /** The player has stayed away for as long as their games are kept. */
  alarm(): void {
    this.#games.removeAll();
  }

  async #forgetAt(at: number): Promise<void> {
    const set = await this.#storage.getAlarm();
    if (set === null || set < at - ALARM_PUT_OFF_MS) await this.#storage.setAlarm(at);
  }
}
