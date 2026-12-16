import type { JsonObject } from "./json.ts";

/** Where content is read from and written to: files on disk behind the local server, or memory in tests. */
export interface ContentStore {
  load(collectionId: string): Promise<readonly JsonObject[]>;
  save(collectionId: string, record: JsonObject): Promise<void>;
}
