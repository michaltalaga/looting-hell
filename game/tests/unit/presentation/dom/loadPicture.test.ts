import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPicture } from "../../../../src/presentation/dom/loadPicture";

afterEach(() => vi.unstubAllGlobals());

describe("loading a picture", () => {
  it.each([
    ["once the browser has it", () => Promise.resolve()],
    ["all the same when the browser can't load it", () => Promise.reject(new Error("not a picture"))],
  ])("gives it to be held on to, %s", async (_, decode) => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode = decode;
      },
    );
    expect((await loadPicture("toe.png")).src).toBe("toe.png");
  });
});
