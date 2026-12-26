// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { markLook } from "../../../../src/presentation/dom/markLook";
import { twoLooks } from "../camp/campFixtures";

describe("the page's mark of the game's look", () => {
  it("is the look chosen, and changes as another is", () => {
    const look = twoLooks();
    const page = document.createElement("html");
    markLook(page, look);
    expect(page.dataset["gameLook"]).toBe("3d");
    look.choose("pixel");
    expect(page.dataset["gameLook"]).toBe("pixel");
  });
});
