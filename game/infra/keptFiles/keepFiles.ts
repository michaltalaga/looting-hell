/** A file of the built site, by its path there. */
export interface SiteFile {
  readonly path: string;
  read(): Uint8Array<ArrayBuffer>;
}

/** Where every version's files are kept, for the Worker to serve what its own version lacks. */
export interface FileStore {
  /** The paths of all the files kept. */
  paths(): Promise<ReadonlySet<string>>;
  put(path: string, content: Uint8Array<ArrayBuffer>): Promise<void>;
}

/** Few enough at once for Cloudflare's API, many enough for a first version of several hundred files. */
const UPLOADS_AT_ONCE = 8;

/** Puts the files that aren't kept yet in the store, and says how many those were. A file's name changes with its content, so one that is there is the same. */
export async function keepFiles(files: readonly SiteFile[], store: FileStore): Promise<number> {
  const kept = await store.paths();
  const missing = files.filter(({ path }) => !kept.has(path));
  for (let from = 0; from < missing.length; from += UPLOADS_AT_ONCE) {
    await Promise.all(missing.slice(from, from + UPLOADS_AT_ONCE).map((file) => store.put(file.path, file.read())));
  }
  return missing.length;
}
