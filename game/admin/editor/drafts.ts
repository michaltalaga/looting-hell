import type { Json } from "./json.ts";
import type { MakeResult } from "./madeFiles.ts";

/** The task of making a record's drafts. */
export const DRAFTS_TASK = "drafts";

/**
 * A record's drafts on the local server: made several at a time by a job, listed newest first, each
 * named by an id, and one kept as a source file of the record.
 */
export interface Drafts {
  /** The record's drafts, newest first. */
  list(collectionId: string, recordId: string): Promise<readonly string[]>;
  /** Makes more of the record's drafts from what is given, telling each line the tool says as it comes, and the job it runs as once it starts. */
  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult>;
  /** Where a draft can be read. */
  url(collectionId: string, recordId: string, draft: string): string;
  /** Keeps a draft as one of the record's source files, with a note of where it came from, and gives its path in the sources folder. */
  keep(collectionId: string, recordId: string, draft: string): Promise<string>;
}
