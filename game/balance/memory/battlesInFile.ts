import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { BattleMemory, Fought } from "./battleMemory.ts";

/** How long one thread waits for another that is just writing, in milliseconds. */
const WAITS = 10_000;

/** Remembers battles in a file that all threads share, and the next run too. Losing the last of them as the computer breaks down does no harm, so nobody waits for the disk. */
export function battlesInFile(file: string): BattleMemory {
  mkdirSync(dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  database.exec(`PRAGMA busy_timeout = ${WAITS}; PRAGMA journal_mode = WAL; PRAGMA synchronous = OFF; CREATE TABLE IF NOT EXISTS battles (name TEXT PRIMARY KEY, fought TEXT NOT NULL) WITHOUT ROWID`);
  const [find, add] = [database.prepare("SELECT fought FROM battles WHERE name = ?"), database.prepare("INSERT OR IGNORE INTO battles VALUES (?, ?)")];
  return {
    async recall(name) {
      const found = find.get(name)?.["fought"];
      return typeof found === "string" ? (JSON.parse(found) as Fought) : null;
    },
    async keep(name, fought) {
      add.run(name, JSON.stringify(fought));
    },
  };
}
