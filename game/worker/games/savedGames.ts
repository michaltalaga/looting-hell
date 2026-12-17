// One player's saved games, in their own Durable Object's SQLite database. The Worker knows no game: a saved
// game is a small summary for the list of games and the state the game saved, both kept as the game sent them.

/** A value SQLite keeps. */
export type SqlValue = string | number | null;

/** The part of a Durable Object's SQL storage that the saved games use, so tests can run them on node:sqlite. */
export interface SqlRunner {
  exec(query: string, ...bindings: SqlValue[]): { toArray(): Record<string, SqlValue>[] };
}

/** A saved game as the list of games shows it. Times are milliseconds since 1970. */
export interface GameListing {
  readonly id: string;
  readonly summary: unknown;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** A saved game with its state. */
export interface StoredGame extends GameListing {
  readonly state: unknown;
}

/** What the game sends to save: both parts already checked as JSON. */
export interface GameWrite {
  readonly summary: unknown;
  readonly state: unknown;
}

/** The most games one player keeps, so a script can't fill the store; far more than anyone plays. */
export const MAX_GAMES_PER_PLAYER = 100;

const LISTING_COLUMNS = "id, summary, created_at, updated_at";

export class SavedGames {
  readonly #sql: SqlRunner;
  readonly #now: () => number;
  readonly #newId: () => string;

  constructor(sql: SqlRunner, now: () => number, newId: () => string) {
    this.#sql = sql;
    this.#now = now;
    this.#newId = newId;
    sql.exec("CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, summary TEXT NOT NULL, state TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
  }

  /** Every game, the one played last first. */
  list(): GameListing[] {
    return this.#sql.exec(`SELECT ${LISTING_COLUMNS} FROM games ORDER BY updated_at DESC, id`).toArray().map(listingOf);
  }

  /** Keeps a new game; null when the player already keeps as many as allowed. */
  create(game: GameWrite): GameListing | null {
    if (this.#count() >= MAX_GAMES_PER_PLAYER) return null;
    const now = this.#now();
    const stored: StoredGame = { id: this.#newId(), summary: game.summary, state: game.state, createdAt: now, updatedAt: now };
    this.#put(stored);
    return { id: stored.id, summary: stored.summary, createdAt: now, updatedAt: now };
  }

  load(id: string): StoredGame | null {
    const [row] = this.#sql.exec(`SELECT ${LISTING_COLUMNS}, state FROM games WHERE id = ?`, id).toArray();
    return row === undefined ? null : { ...listingOf(row), state: JSON.parse(String(row["state"])) };
  }

  /** Replaces a game's summary and state; false when there is no such game. */
  save(id: string, game: GameWrite): boolean {
    const updated = this.#sql.exec("UPDATE games SET summary = ?, state = ?, updated_at = ? WHERE id = ? RETURNING id", JSON.stringify(game.summary), JSON.stringify(game.state), this.#now(), id).toArray();
    return updated.length > 0;
  }

  /** Forgets a game; false when there was none. */
  remove(id: string): boolean {
    return this.#sql.exec("DELETE FROM games WHERE id = ? RETURNING id", id).toArray().length > 0;
  }

  /** Every game, forgotten here: for moving them to another player. */
  takeAll(): StoredGame[] {
    const games = this.#sql.exec(`SELECT ${LISTING_COLUMNS}, state FROM games`).toArray().map((row) => ({ ...listingOf(row), state: JSON.parse(String(row["state"])) }));
    this.#sql.exec("DELETE FROM games");
    return games;
  }

  /** Keeps games moved from another player, as they were; one already kept under the same id is replaced. */
  putAll(games: readonly StoredGame[]): void {
    for (const game of games) this.#put(game);
  }

  #put(game: StoredGame): void {
    this.#sql.exec("INSERT OR REPLACE INTO games (id, summary, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", game.id, JSON.stringify(game.summary), JSON.stringify(game.state), game.createdAt, game.updatedAt);
  }

  #count(): number {
    const [row] = this.#sql.exec("SELECT COUNT(*) AS count FROM games").toArray();
    return Number(row?.["count"] ?? 0);
  }
}

function listingOf(row: Record<string, SqlValue>): GameListing {
  return { id: String(row["id"]), summary: JSON.parse(String(row["summary"])), createdAt: Number(row["created_at"]), updatedAt: Number(row["updated_at"]) };
}
