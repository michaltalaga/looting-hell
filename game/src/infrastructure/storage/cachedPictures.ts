import type { PictureStore } from "../../domain/ports/pictureStore";

/** The part of the browser's Cache this store needs, which goes through what it holds from the oldest on. */
export type PictureCache = Pick<Cache, "match" | "put" | "keys" | "delete">;

/** How many pictures are kept: those of many bands, in a few sizes of the window. */
export const MOST_KEPT = 300;
/** Where the pictures are said to be, as a cache goes by addresses: nothing is served there. */
const ADDRESS = "/kept-pictures?of=";
const addressOf = (name: string) => ADDRESS + encodeURIComponent(name);

/**
 * Keeps pictures in one of the browser's caches, the oldest making room for new ones. A cache that can't be had or
 * refuses (private browsing, a full disk) only means that they are made again.
 */
export class CachedPictures implements PictureStore {
  private readonly open: () => Promise<PictureCache>;
  private cache: Promise<PictureCache> | null = null;

  constructor(open: () => Promise<PictureCache>) {
    this.open = open;
  }

  async read(name: string): Promise<string | null> {
    try {
      const found = await (await this.opened()).match(addressOf(name));
      return found ? await found.text() : null;
    } catch {
      return null;
    }
  }

  async keep(name: string, picture: string): Promise<void> {
    try {
      const cache = await this.opened();
      await cache.put(addressOf(name), new Response(picture));
      const kept = await cache.keys();
      await Promise.all(kept.slice(0, Math.max(0, kept.length - MOST_KEPT)).map((oldest) => cache.delete(oldest)));
    } catch {
      // Not kept: it is made again on the next visit.
    }
  }

  private opened(): Promise<PictureCache> {
    return (this.cache ??= this.open());
  }
}
