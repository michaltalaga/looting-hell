import type { Json } from "./json.ts";

/** How making a file ended: made, or failed with the reason the tool gave. */
export type MakeResult = { readonly made: true } | { readonly failed: string };

/** The files made from records on the local server: what each was made from, the file itself, and making one. */
export interface MadeFiles {
  /** What each record's file was made from, by record id. Records with no file are left out. */
  madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>>;
  /** Makes a record's file from what is given, telling each line the tool prints as it comes, and the job it runs as once it starts. Whatever goes wrong is how it ended, never a rejection. */
  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult>;
  /** Where a record's file can be read. */
  fileUrl(collectionId: string, recordId: string): string;
}

/** Whether a record's file is there, and whether it was made from what the record gives now. */
export type MadeState = "none" | "current" | "outdated";

export function madeState(from: Json, madeFrom: Json | undefined): MadeState {
  if (madeFrom === undefined) return "none";
  return JSON.stringify(from) === JSON.stringify(madeFrom) ? "current" : "outdated";
}
