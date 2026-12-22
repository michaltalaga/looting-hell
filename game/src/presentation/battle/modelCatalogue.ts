/** The kinds of model the pipeline makes, each in its own folder. */
export type ModelCollection = "bodies" | "parts" | "props" | "pixel-fighters";

const COLLECTIONS: readonly ModelCollection[] = ["bodies", "parts", "props", "pixel-fighters"];

/** Reads the made models: each folder's list of what it holds (made.json), and a model's bytes. */
export interface ModelFiles {
  /** The ids of the models made in a folder; none when the folder has no list. */
  made(collection: ModelCollection): Promise<ReadonlySet<string>>;
  read(url: string): Promise<ArrayBufferView>;
}

/** Where a made model can be read, or null when it hasn't been made: then a stand-in is drawn. */
export type ModelUrl = (collection: ModelCollection, id: string) => string | null;

/** Where every made model is, learned once from the folders' lists: models/<folder>/<id>.glb. */
export async function modelCatalogue(files: ModelFiles): Promise<ModelUrl> {
  const made = new Map(await Promise.all(COLLECTIONS.map(async (collection) => [collection, await files.made(collection)] as const)));
  return (collection, id) => (made.get(collection)?.has(id) ? modelPath(collection, id) : null);
}

export function modelPath(collection: ModelCollection, id: string): string {
  return `models/${collection}/${id}.glb`;
}
