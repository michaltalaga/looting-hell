// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { PickBox } from "../../../../src/presentation/battle/pickBox";

/** Where the canvas lies on the page. */
const CANVAS = { left: 50, top: 20 };

function pickBox(canBox = true) {
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(CANVAS as DOMRect);
  const [boxed, boxDone] = [vi.fn(), vi.fn()];
  return { box: new PickBox(canvas, () => ({ canBox: () => canBox, boxed, boxDone })), boxed, boxDone };
}

describe("the box drawn round several fighters", () => {
  it("shows while it is drawn, whichever way it is drawn, and tells all the while what part of the canvas it takes in", () => {
    const { box, boxed, boxDone } = pickBox();
    expect(box.element.hidden).toBe(true);
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    expect(box.element.hidden).toBe(false);
    expect(box.element.style.cssText).toContain("left: 100px; top: 200px; width: 100px; height: 40px");
    expect(boxed).toHaveBeenLastCalledWith({ left: 100, top: 200, right: 200, bottom: 240 });
    expect(boxDone).not.toHaveBeenCalled();
    box.end({ x: 250, y: 220 }, { x: 150, y: 270 });
    expect(box.element.hidden).toBe(true);
    expect(boxed).toHaveBeenLastCalledWith({ left: 100, top: 200, right: 200, bottom: 250 });
    expect(boxDone.mock.calls).toEqual([[true]]);
  });

  it("is gone when given up, and says that nothing is to come of it", () => {
    const { box, boxDone } = pickBox();
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    box.giveUp();
    expect(box.element.hidden).toBe(true);
    expect(boxDone.mock.calls).toEqual([[false]]);
  });

  it("begins only where whoever listens takes boxes now", () => {
    expect(pickBox().box.begins()).toBe(true);
    expect(pickBox(false).box.begins()).toBe(false);
    expect(new PickBox(document.createElement("canvas"), () => null).begins()).toBe(false);
  });
});
