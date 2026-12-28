// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { noPageZoom } from "../../../../src/presentation/dom/noPageZoom";

/** Whether the browser is left to do what it does with a turn of the wheel over anything on the page. */
function isLeft(ctrlKey: boolean): boolean {
  const panel = document.body.appendChild(document.createElement("aside"));
  return panel.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, ctrlKey, bubbles: true, cancelable: true }));
}

describe("a page of the game", () => {
  noPageZoom(document);

  it("isn't made larger or smaller by the wheel with Ctrl held, and scrolls by the wheel alone as ever", () => {
    expect(isLeft(true)).toBe(false);
    expect(isLeft(false)).toBe(true);
  });
});
