// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { PickBox } from "../../../../src/presentation/battle/pickBox";

/** Where the canvas lies on the page. */
const CANVAS = { left: 50, top: 20 };

function pickBox(canBox = true) {
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(CANVAS as DOMRect);
  const boxed = vi.fn();
  return { box: new PickBox(canvas, () => ({ canBox: () => canBox, boxed })), boxed };
}

describe("the box drawn round several fighters", () => {
  it("shows while it is drawn, whichever way it is drawn, and tells what part of the canvas it took in", () => {
    const { box, boxed } = pickBox();
    expect(box.element.hidden).toBe(true);
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    expect(box.element.hidden).toBe(false);
    expect(box.element.style.cssText).toContain("left: 100px; top: 200px; width: 100px; height: 40px");
    box.end({ x: 250, y: 220 }, { x: 150, y: 260 });
    expect(box.element.hidden).toBe(true);
    expect(boxed).toHaveBeenCalledWith({ left: 100, top: 200, right: 200, bottom: 240 });
  });

  it("is gone when given up, with nobody picked", () => {
    const { box, boxed } = pickBox();
    box.draw({ x: 250, y: 220 }, { x: 150, y: 260 });
    box.giveUp();
    expect(box.element.hidden).toBe(true);
    expect(boxed).not.toHaveBeenCalled();
  });

  it("begins only where whoever listens takes boxes now", () => {
    expect(pickBox().box.begins()).toBe(true);
    expect(pickBox(false).box.begins()).toBe(false);
    expect(new PickBox(document.createElement("canvas"), () => null).begins()).toBe(false);
  });
});
