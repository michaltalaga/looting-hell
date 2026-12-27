// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { campPictureStore } from "../../../src/composition/pictureStores";

/** Names a picture as the camp's are, by the figure in it. */
const NAME = JSON.stringify([{ body: "models/rioter.glb", held: [{ model: "models/pan.glb" }] }, "300x200@1"]);
const held = new Map<string, Response>();
const cache = { match: (address: string) => Promise.resolve(held.get(address)?.clone()), put: (address: string, picture: Response) => Promise.resolve(void held.set(address, picture)), keys: () => Promise.resolve([]) };
/** The page of a version of the site, whose code and models have been served so. */
const storeOf = (edition: string | null, models: Readonly<Record<string, string>>) => {
  document.head.innerHTML = edition === null ? "" : `<meta name="camp-edition" content="${edition}">`;
  return campPictureStore({ document, caches: { open: () => Promise.resolve(cache) } as unknown as CacheStorage }, (model) => models[model] ?? model);
};
const MODELS = { "models/rioter.glb": "assets/rioter-1.glb", "models/pan.glb": "assets/pan-1.glb" };

afterEach(() => held.clear());

describe("the camp's pictures kept between visits", () => {
  it("are those of this version of the code that takes them and of the models in them", async () => {
    await storeOf("one", MODELS)?.keep(NAME, "picture");
    expect(await storeOf("one", { ...MODELS, "models/hag.glb": "assets/hag-2.glb" })?.read(NAME)).toBe("picture");
    expect(await storeOf("two", MODELS)?.read(NAME)).toBeNull();
    expect(await storeOf("one", { ...MODELS, "models/pan.glb": "assets/pan-2.glb" })?.read(NAME)).toBeNull();
  });

  it("are none where the page doesn't say which version it is", () => {
    expect(storeOf(null, MODELS)).toBeNull();
  });
});
