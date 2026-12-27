// One player's saved games, in their own Durable Object's SQLite database. The Worker knows no game: a saved
// game is a small summary for the list of games, the state the game saved, and the numbered steps that led to it,
// all kept as the game sent them.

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

/** One step of a game, numbered from one in the order they came; the rest of it is the game's own. */
export interface GameStep {
  readonly number: number;
}

/** What the game sends to save, already checked as JSON: how it stands now, and the steps made since the last save. */
export interface GameWrite {
  readonly summary: unknown;
  readonly state: unknown;
  readonly steps: readonly GameStep[];
}

/** A game with its steps, on its way from one player to another. */
export interface MovingGame extends StoredGame {
  readonly steps: readonly GameStep[];
}

/** What came of keeping a game moved from another player: kept, or refused, as this player keeps as many as allowed. */
export type MoveResult = "kept" | "full";

/** What came of a save: kept; no such game; or refused, as other steps were kept in the place of those sent, from another tab. */
export type SaveResult = "saved" | "missing" | "conflict";

/** The most games one player keeps, far more than anyone plays. It bounds one player's object, not how many guests there may be. */
export const MAX_GAMES_PER_PLAYER = 100;
/** The most steps kept of one game, some hundreds of missions; it can be played on past that, but only gone back to these. */
export const MAX_STEPS_PER_GAME = 10_000;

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
    sql.exec("CREATE TABLE IF NOT EXISTS steps (game_id TEXT NOT NULL, number INTEGER NOT NULL, step TEXT NOT NULL, PRIMARY KEY (game_id, number)) WITHOUT ROWID");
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
    this.#keepSteps(stored.id, game.steps);
    return { id: stored.id, summary: stored.summary, createdAt: now, updatedAt: now };
  }

  load(id: string): StoredGame | null {
    const [row] = this.#sql.exec(`SELECT ${LISTING_COLUMNS}, state FROM games WHERE id = ?`, id).toArray();
    return row === undefined ? null : { ...listingOf(row), state: JSON.parse(String(row["state"])) };
  }

  /** Every step kept of a game, in order. */
  steps(id: string): GameStep[] {
    return this.#sql.exec("SELECT step FROM steps WHERE game_id = ? ORDER BY number", id).toArray().map(stepOf);
  }

  /**
   * Replaces a game's summary and state and adds its new steps. A step sent again, as its answer was lost, is no conflict.
   * A save that a later one overtook on its way, as may happen when the page is left, changes nothing.
   */
  save(id: string, game: GameWrite): SaveResult {
    if (game.steps.some((step) => this.#taken(id, step))) return "conflict";
    if (this.#overtaken(id, game.steps)) return "saved";
    const updated = this.#sql.exec("UPDATE games SET summary = ?, state = ?, updated_at = ? WHERE id = ? RETURNING id", JSON.stringify(game.summary), JSON.stringify(game.state), this.#now(), id).toArray();
    if (updated.length === 0) return "missing";
    this.#keepSteps(id, game.steps);
    return "saved";
  }

  /** Forgets a game; false when there was none. */
  remove(id: string): boolean {
    this.#sql.exec("DELETE FROM steps WHERE game_id = ?", id);
    return this.#sql.exec("DELETE FROM games WHERE id = ? RETURNING id", id).toArray().length > 0;
  }

  /** Forgets every game, as the player deleted their account or stayed away for good. */
  removeAll(): void {
    this.#sql.exec("DELETE FROM steps");
    this.#sql.exec("DELETE FROM games");
  }

  /** A game with its steps, to be moved to another player; null when there is none. */
  whole(id: string): MovingGame | null {
    const game = this.load(id);
    return game === null ? null : { ...game, steps: this.steps(id) };
  }

  /**
   * Keeps a game moved from another player, as it was. The same game may be moved twice, by two requests at once or as
   * the first move was cut off: one kept here already, and as new, stays as it is.
   */
  putWhole(game: MovingGame): MoveResult {
    const kept = this.load(game.id);
    if (kept !== null && kept.updatedAt >= game.updatedAt) return "kept";
    if (kept === null && this.#count() >= MAX_GAMES_PER_PLAYER) return "full";
    this.remove(game.id);
    this.#put(game);
    this.#keepSteps(game.id, game.steps);
    return "kept";
  }

  #put(game: StoredGame): void {
    this.#sql.exec("INSERT INTO games (id, summary, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", game.id, JSON.stringify(game.summary), JSON.stringify(game.state), game.createdAt, game.updatedAt);
  }

  #keepSteps(id: string, steps: readonly GameStep[]): void {
    for (const step of steps.filter(({ number }) => number <= MAX_STEPS_PER_GAME)) this.#sql.exec("INSERT OR IGNORE INTO steps (game_id, number, step) VALUES (?, ?, ?)", id, step.number, JSON.stringify(step));
  }

  /** Whether another step is kept under this one's number. */
  #taken(id: string, step: GameStep): boolean {
    const [row] = this.#sql.exec("SELECT step FROM steps WHERE game_id = ? AND number = ?", id, step.number).toArray();
    return row !== undefined && row["step"] !== JSON.stringify(step);
  }

  /** Whether steps later than all of these are kept already. */
  #overtaken(id: string, steps: readonly GameStep[]): boolean {
    const [row] = this.#sql.exec("SELECT MAX(number) AS last FROM steps WHERE game_id = ?", id).toArray();
    return steps.length > 0 && steps.every(({ number }) => number < Number(row?.["last"] ?? 0));
  }

  #count(): number {
    const [row] = this.#sql.exec("SELECT COUNT(*) AS count FROM games").toArray();
    return Number(row?.["count"] ?? 0);
  }
}

function listingOf(row: Record<string, SqlValue>): GameListing {
  return { id: String(row["id"]), summary: JSON.parse(String(row["summary"])), createdAt: Number(row["created_at"]), updatedAt: Number(row["updated_at"]) };
}

function stepOf(row: Record<string, SqlValue>): GameStep {
  return JSON.parse(String(row["step"])) as GameStep;
}
