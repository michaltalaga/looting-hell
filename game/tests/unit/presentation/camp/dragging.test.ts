// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listenForDrags } from "../../../../src/presentation/camp/road/dragging";

let element: HTMLElement;
let button: HTMLButtonElement;
let stop: () => void;
const drag = vi.fn<(right: number, down: number) => void>();
const nearer = vi.fn<(notches: number) => void>();
const clicked = vi.fn();

const pointer = (type: string, x: number, y = 0, pointerId = 1, on: EventTarget = button) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId }));

beforeEach(() => {
  element = document.createElement("div");
  button = document.createElement("button");
  button.addEventListener("click", clicked);
  element.append(button);
  document.body.append(element);
  stop = listenForDrags(element, { drag, nearer });
});

afterEach(() => {
  stop();
  element.remove();
  vi.clearAllMocks();
});

describe("dragging over the camp", () => {
  it("follows the pointer, also outside the element, and doesn't press the button it ends on", () => {
    pointer("pointerdown", 100);
    pointer("pointermove", 120, 5, 1, window);
    pointer("pointermove", 130, 5, 1, window);
    pointer("pointerup", 130, 5, 1, window);
    button.click();
    expect(drag.mock.calls).toEqual([[20, 5], [10, 0]]);
    expect(clicked).not.toHaveBeenCalled();
    // The next plain click counts again.
    button.click();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("takes a press that hardly moves for a click", () => {
    pointer("pointerdown", 100);
    pointer("pointermove", 102, 1);
    pointer("pointerup", 102, 1);
    button.click();
    expect(drag).not.toHaveBeenCalled();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("goes nearer with the wheel, and doesn't scroll the page", () => {
    const wheel = new WheelEvent("wheel", { deltaY: -200, bubbles: true, cancelable: true });
    element.dispatchEvent(wheel);
    expect(nearer).toHaveBeenCalledWith(2);
    expect(wheel.defaultPrevented).toBe(true);
  });

  it("goes nearer as two fingers part, without dragging", () => {
    pointer("pointerdown", 100, 0, 1);
    pointer("pointerdown", 140, 0, 2);
    pointer("pointermove", 220, 0, 2);
    expect(nearer).toHaveBeenCalledWith(2);
    expect(drag).not.toHaveBeenCalled();
    pointer("pointercancel", 220, 0, 2);
    pointer("pointermove", 90, 0, 1);
    expect(drag).toHaveBeenCalledWith(-10, 0);
  });

  it("ignores a pointer that moves without being pressed, and everything once stopped", () => {
    pointer("pointermove", 300);
    stop();
    pointer("pointerdown", 100);
    pointer("pointermove", 200);
    expect(drag).not.toHaveBeenCalled();
  });
});
