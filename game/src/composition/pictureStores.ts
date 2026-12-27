import type { PictureStore } from "../domain/ports/pictureStore";
import { CachedPictures } from "../infrastructure/storage/cachedPictures";

/** The browser's cache that the camp's pictures are in. */
const CACHE = "camp-pictures";
/** Where a built page says which version of the code that takes them it has (`tools/site/scriptEdition.ts`). */
const TAKEN_BY = 'meta[name="camp-edition"]';
/** An address of a model in a picture's name, which is written as JSON. */
const MODEL = /(?<=")[^"]+\.glb(?=")/g;

/** The same store under names of another form. */
export const renamed = (store: PictureStore, rename: (name: string) => string): PictureStore => ({
  read: (name) => store.read(rename(name)),
  keep: (name, picture) => store.keep(rename(name), picture),
});

/**
 * Where the camp's pictures are kept between visits. They are named for the code that takes them too, and for the
 * models in them by where these are served, which changes with their content: a new version of the game never shows a
 * picture of the one before. Null on the development server, which can't tell when either has changed.
 */
export function campPictureStore(page: Pick<Window, "document" | "caches">, servedAt: (model: string) => string): PictureStore | null {
  const takenBy = page.document.querySelector<HTMLMetaElement>(TAKEN_BY)?.content;
  return takenBy ? renamed(new CachedPictures(async () => page.caches.open(CACHE)), (name) => `${takenBy} ${name.replace(MODEL, servedAt)}`) : null;
}
