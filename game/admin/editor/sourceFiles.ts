/**
 * Files kept with the content's sources on the local server, such as a model to import: added from the
 * user's computer, each named by a path in the sources folder that a record stores.
 */
export interface SourceFiles {
  /** Keeps a file for a record, and gives the path it is kept at. */
  add(collectionId: string, recordId: string, file: Blob, name: string): Promise<string>;
  /** Where a kept file can be read. */
  url(path: string): string;
}

/** A file's own name, from its path in the sources folder. */
export function fileName(path: string): string {
  return path.split("/").at(-1) ?? path;
}
