import type { BattleMemory, Fought } from "../../balance/memory/battleMemory.ts";
import { nameOf } from "../../balance/memory/nameOf.ts";

/** What all the page's databases are called by, before the name of the program whose battles each holds. */
const BATTLES = "balance-battles-";
/** The one table in each. */
const TABLE = "battles";

/** Where the battles are that this program fought, by the name of the database. Those of any other program, of older code or other content, are forgotten. */
export async function battlesFoughtBy(program: string): Promise<string> {
  const own = `${BATTLES}${await nameOf(program)}`;
  for (const { name } of await indexedDB.databases()) if (name?.startsWith(BATTLES) && name !== own) indexedDB.deleteDatabase(name);
  return own;
}

/** Remembers battles in a database of this browser that all threads of the page share, and the page when it is opened again too. */
export function battlesInBrowser(database: string): BattleMemory {
  const opened = open(database);
  const table = async (mode: IDBTransactionMode) => (await opened).transaction(TABLE, mode, { durability: "relaxed" }).objectStore(TABLE);
  return {
    recall: async (name) => ((await answerOf((await table("readonly")).get(name))) as Fought | undefined) ?? null,
    keep: async (name, fought) => {
      await answerOf((await table("readwrite")).put(fought, name));
    },
  };
}

function open(name: string): Promise<IDBDatabase> {
  const asked = indexedDB.open(name);
  asked.onupgradeneeded = () => void asked.result.createObjectStore(TABLE);
  return answerOf(asked);
}

function answerOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
