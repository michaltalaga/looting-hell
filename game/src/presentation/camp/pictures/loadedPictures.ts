import type { CampPictures } from "../campScene";
import { picturesThrough } from "./picturesThrough";

/** Pictures handed on only once the browser has loaded them, so that they show whole the moment they are put on the page. */
export function loadedPictures(from: CampPictures, load: (url: string) => Promise<unknown> = loadPicture): CampPictures {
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

/** Loads a picture, and gives it to be held on to: a browser shows one at once only for as long as it still has it. */
async function loadPicture(url: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = url;
  try {
    await picture.decode();
  } catch {
    // One that can't be loaded is shown as the browser shows such.
  }
  return picture;
}
