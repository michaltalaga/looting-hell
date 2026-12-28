import { describe, expect, it, vi } from "vitest";
import { loadedPictures } from "../../../../../src/presentation/camp/pictures/loadedPictures";
import { LOOK, PICTURES, placeFor, settle } from "../campFixtures";

describe("pictures handed on once they are loaded", () => {
  it("are held back until then, and each is loaded once", async () => {
    let finish: () => void = () => undefined;
    const load = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const pictures = loadedPictures(PICTURES, load);
    const shown = vi.fn();
    void pictures.weapon(LOOK, "ladle", placeFor()).then(shown);
    await settle();
    expect(load.mock.calls).toEqual([["ladle.png"]]);
    expect(shown).not.toHaveBeenCalled();
    finish();
    await settle();
    expect(shown).toHaveBeenCalledWith("ladle.png");
    expect(await pictures.weapon(LOOK, "ladle", placeFor())).toBe("ladle.png");
    expect(load).toHaveBeenCalledOnce();
  });

  it("load nothing where there is no picture", async () => {
    const load = vi.fn(() => Promise.resolve());
    expect(await loadedPictures(PICTURES, load).relic(LOOK, "gold", placeFor())).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("are handed on too when the browser can't load one", async () => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode = () => Promise.reject(new Error("not a picture"));
      },
    );
    expect(await loadedPictures(PICTURES).relic(LOOK, "toe", placeFor())).toBe("toe.png");
    vi.unstubAllGlobals();
  });
});
