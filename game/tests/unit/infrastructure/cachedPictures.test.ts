import { describe, expect, it, vi } from "vitest";
import { CachedPictures, MOST_KEPT } from "../../../src/infrastructure/storage/cachedPictures";
import type { PictureCache } from "../../../src/infrastructure/storage/cachedPictures";

/** A cache in memory, going by addresses as the browser's does, which lists them from the oldest on. */
function memoryCache(): PictureCache & { readonly held: Map<string, Response> } {
  const held = new Map<string, Response>();
  const address = (request: RequestInfo | URL) => (request instanceof Request ? request.url : new URL(request, "https://game.test").href);
  return {
    held,
    match: (request) => Promise.resolve(held.get(address(request))?.clone()),
    put: (request, response) => Promise.resolve(void held.set(address(request), response)),
    keys: () => Promise.resolve([...held.keys()].map((url) => new Request(url))),
    delete: (request) => Promise.resolve(held.delete(address(request))),
  };
}

describe("pictures in the browser's cache", () => {
  it("are found again under their whole name, on a later visit too, and under no other", async () => {
    const cache = memoryCache();
    const name = '["models/rioter.glb",{"tints":{"cloth":"#a03020"}}] 300x200@1';
    await new CachedPictures(() => Promise.resolve(cache)).keep(name, "data:image/png;base64,cmlvdGVy");
    const later = new CachedPictures(() => Promise.resolve(cache));
    expect(await later.read(name)).toBe("data:image/png;base64,cmlvdGVy");
    expect(await later.read(name.replace("#a03020", "#a03021"))).toBeNull();
  });

  it("make room for new ones, the oldest first", async () => {
    const cache = memoryCache();
    const store = new CachedPictures(() => Promise.resolve(cache));
    for (let number = 0; number < MOST_KEPT + 2; number += 1) await store.keep(`picture ${number}`, `${number}`);
    expect(cache.held.size).toBe(MOST_KEPT);
    expect(await Promise.all(["picture 1", "picture 2", `picture ${MOST_KEPT + 1}`].map((name) => store.read(name)))).toEqual([null, "2", `${MOST_KEPT + 1}`]);
  });

  it("are neither kept nor found where the browser has no cache or refuses, and nothing fails", async () => {
    const full = { ...memoryCache(), put: () => Promise.reject(new Error("the disk is full")) };
    const without = vi.fn(() => Promise.reject(new Error("no cache in private windows")));
    for (const store of [new CachedPictures(without), new CachedPictures(() => Promise.resolve(full))]) {
      await store.keep("rioter", "picture");
      expect(await store.read("rioter")).toBeNull();
    }
  });
});
