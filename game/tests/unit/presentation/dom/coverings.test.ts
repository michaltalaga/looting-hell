// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { coverSpots, coveringFor, outlineOf } from "../../../../src/presentation/dom/coverings";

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

  it("has its light round a part of it where that alone lights up, and all over it again after", () => {
    const covering = document.createElement("div");
    const all = [{ x: 10, y: 20 }, { x: 110, y: 20 }, { x: 110, y: 120 }, { x: 10, y: 120 }];
    const lit = () => covering.style.getPropertyValue("--lit-part").match(/[\d.]+(?=px)/g)?.map(Number);
    coverSpots(covering, all, [{ x: 50, y: 80 }, { x: 70, y: 80 }, { x: 60, y: 120 }]);
    const [wide, high, x, y] = lit()!;
    expect([x, y]).toEqual([50, 80]);
    // Its corners are lit too.
    expect((10 / wide!) ** 2 + (20 / high!) ** 2).toBeCloseTo(1, 1);
    coverSpots(covering, all);
    expect(lit()).toBeUndefined();
  });

  it("lights up with its button while either is pointed at, and a click on it is one on the button", () => {
    const button = document.createElement("button");
    const clicked = vi.fn();
    button.addEventListener("click", clicked);
    const covering = coveringFor(button, "fighter a");
    const lit = () => [button, covering].map(({ classList }) => classList.contains("pointed"));
    for (const element of [button, covering]) {
      element.dispatchEvent(new Event("pointerenter"));
      expect(lit()).toEqual([true, true]);
      element.dispatchEvent(new Event("pointerleave"));
      expect(lit()).toEqual([false, false]);
    }
    covering.click();
    expect(clicked).toHaveBeenCalledOnce();
  });
});
