// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { coverSpots, outlineOf } from "../../../../src/presentation/dom/coverings";

describe("an outline round spots", () => {
  it("goes from one outer spot to the next, and leaves out those within and those on its sides", () => {
    const outline = outlineOf([{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 2, y: 0 }, { x: 0, y: 4 }, { x: 1, y: 3 }]);
    expect(outline).toEqual([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }]);
  });

  it("has no inside for spots on one line", () => {
    expect(outlineOf([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]).length).toBeLessThan(3);
  });
});

describe("what covers a thing in the picture", () => {
  it("is as large as the thing, cut to its outline, and gone while the thing isn't seen", () => {
    const covering = document.createElement("div");
    expect(coverSpots(covering, [{ x: 10, y: 20 }, { x: 30, y: 20 }, { x: 20, y: 60 }])).toBe(true);
    expect(covering.style.display).toBe("");
    expect([covering.style.width, covering.style.height].map(parseFloat)).toEqual([20, 40]);
    expect(covering.style.transform.match(/[\d.]+(?=px)/g)?.map(Number)).toEqual([10, 20]);
    expect(covering.style.getPropertyValue("--outline").match(/[\d.]+(?=px)/g)?.map(Number)).toEqual([0, 0, 20, 0, 10, 40]);
    expect(coverSpots(covering, [])).toBe(false);
    expect(covering.style.display).toBe("none");
  });
});
