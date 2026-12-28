import type { CampPictures } from "../campScene";
import { picturesThrough } from "./picturesThrough";

/** Pictures handed on only once `load` has loaded them, so that they show whole the moment they are put on the screen. */
export function loadedPictures(from: CampPictures, load: (url: string) => Promise<unknown>): CampPictures {
  const loaded = new Map<string, Promise<unknown>>();
  return picturesThrough(from, async (room, ask) => {
    const url = await ask(room);
    if (url === null) return null;
    const loading = loaded.get(url) ?? load(url);
    loaded.set(url, loading);
    await loading;
    return url;
  });
}
