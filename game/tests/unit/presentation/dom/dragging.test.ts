// @vitest-environment jsdom
import type { Boxing, Dragged, Rising } from "../../../../src/presentation/dom/dragging";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listenForDrags } from "../../../../src/presentation/dom/dragging";

let element: HTMLElement;
let button: HTMLButtonElement;
let stop: () => void;
const drag = vi.fn<Dragged["drag"]>();
const nearer = vi.fn<Dragged["nearer"]>();
const look = vi.fn<Dragged["look"]>();
const clicked = vi.fn();

/** A mouse's other buttons. */
const MIDDLE = 1;
const RIGHT = 2;
const pointer = (type: string, x: number, y = 0, pointerId = 1, on: EventTarget = button, pressed = 0) => on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: pressed }), { pointerId }));
const menu = (on: EventTarget) => {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  on.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  element = document.createElement("div");
  button = document.createElement("button");
  button.addEventListener("click", clicked);
  element.append(button);
  document.body.append(element);
  stop = listenForDrags(element, { drag, nearer, look });
});

afterEach(() => {
  stop();
  element.remove();
  vi.clearAllMocks();
});

describe("dragging over a 3D view", () => {
  it("follows the pointer, also outside the element, and doesn't press the button it ends on", () => {
    pointer("pointerdown", 100);
    pointer("pointermove", 120, 5, 1, window);
    pointer("pointermove", 130, 5, 1, window);
    pointer("pointerup", 130, 5, 1, window);
    button.click();
    expect(drag.mock.calls).toEqual([[20, 5, { x: 100, y: 0 }], [10, 0, { x: 120, y: 5 }]]);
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
    const wheel = new WheelEvent("wheel", { deltaY: -200, clientX: 30, clientY: 40, bubbles: true, cancelable: true });
    element.dispatchEvent(wheel);
    expect(nearer).toHaveBeenCalledWith(2, { x: 30, y: 40 });
    expect(wheel.defaultPrevented).toBe(true);
  });

  describe("where the wheel raises the view with Ctrl held", () => {
    const rise = vi.fn<Rising["rise"]>();
    let rises = true;
    const wheel = (deltaY: number, more: WheelEventInit = {}) => {
      const event = new WheelEvent("wheel", { deltaY, clientX: 30, clientY: 40, bubbles: true, cancelable: true, ...more });
      element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    };

    beforeEach(() => {
      stop();
      rises = true;
      stop = listenForDrags(element, { drag, nearer, look }, { rising: { begins: () => rises, rise } });
    });

    it("goes up when turned toward the player and down when turned away, also with Command held, and nearer with no key held", () => {
      for (const deltaY of [100, -50]) wheel(deltaY, { ctrlKey: true });
      wheel(250, { metaKey: true });
      expect(rise.mock.calls).toEqual([[1], [-0.5], [2.5]]);
      expect(nearer).not.toHaveBeenCalled();
      wheel(-200);
      wheel(100);
      expect(nearer.mock.calls).toEqual([[2, { x: 30, y: 40 }], [-1, { x: 30, y: 40 }]]);
      expect(rise).toHaveBeenCalledTimes(3);
    });

    it("goes nearer with Ctrl held too while there is no way up", () => {
      rises = false;
      wheel(-100, { ctrlKey: true });
      expect(nearer).toHaveBeenCalledOnce();
      expect(rise).not.toHaveBeenCalled();
    });
  });

  it("goes nearer as two fingers part, without dragging", () => {
    pointer("pointerdown", 100, 0, 1);
    pointer("pointerdown", 140, 0, 2);
    pointer("pointermove", 220, 0, 2);
    expect(nearer).toHaveBeenCalledWith(2, { x: 160, y: 0 });
    expect(drag).not.toHaveBeenCalled();
    pointer("pointercancel", 220, 0, 2);
    pointer("pointermove", 90, 0, 1);
    expect(drag).toHaveBeenCalledWith(-10, 0, { x: 100, y: 0 });
  });

  it("looks round with the right button, and then no menu opens, wherever it is let go", () => {
    pointer("pointerdown", 100, 0, 1, button, RIGHT);
    pointer("pointermove", 180, -40, 1, window);
    pointer("pointerup", 180, -40, 1, window, RIGHT);
    expect(drag).not.toHaveBeenCalled();
    const [turn, tilt] = look.mock.calls[0] ?? [];
    expect(turn).toBeGreaterThan(0);
    expect(tilt).toBeLessThan(0);
    expect(menu(document.body).defaultPrevented).toBe(true);
    // The next press begins anew: beside the view the menu is the browser's again.
    pointer("pointerdown", 100);
    pointer("pointerup", 100);
    expect([menu(document.body).defaultPrevented, menu(button).defaultPrevented]).toEqual([false, true]);
  });

  it("looks round with the middle button too, as most games do, without the browser scrolling by it", () => {
    const press = new MouseEvent("mousedown", { button: MIDDLE, bubbles: true, cancelable: true });
    button.dispatchEvent(press);
    pointer("pointerdown", 100, 0, 1, button, MIDDLE);
    pointer("pointermove", 180, 0, 1, window);
    expect(press.defaultPrevented).toBe(true);
    expect(look).toHaveBeenCalledOnce();
    expect(drag).not.toHaveBeenCalled();
  });

  it("looks round as two fingers turn, the shorter way", () => {
    pointer("pointerdown", 0, 0, 1);
    pointer("pointerdown", -100, 1, 2);
    pointer("pointermove", -100, -9, 2);
    const [turn, tilt] = look.mock.calls[0] ?? [];
    expect(turn).toBeCloseTo(-0.1, 2);
    expect(tilt).toBe(0);
  });

  it("leaves the wheel and the finger to what scrolls by itself, and to nothing that shows all it has", () => {
    const [list, line] = [document.createElement("div"), document.createElement("p")];
    list.append(line);
    element.append(list);
    list.style.overflowY = "auto";
    let holds = 500;
    Object.defineProperties(list, { scrollHeight: { get: () => holds }, clientHeight: { value: 200 } });
    const over = (on: HTMLElement) => {
      const wheel = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
      on.dispatchEvent(wheel);
      pointer("pointerdown", 100, 0, 1, on);
      pointer("pointermove", 130, 0, 1, window);
      pointer("pointerup", 130, 0, 1, window);
      const heard = [wheel.defaultPrevented, nearer.mock.calls.length, drag.mock.calls.length];
      vi.clearAllMocks();
      return heard;
    };
    expect(over(line)).toEqual([false, 0, 0]);
    expect(over(button)).toEqual([true, 1, 1]);
    holds = 200;
    expect(over(line)).toEqual([true, 1, 1]);
  });

  it("ignores a pointer that moves without being pressed, and everything once stopped", () => {
    pointer("pointermove", 300);
    stop();
    pointer("pointerdown", 100);
    pointer("pointermove", 200);
    expect(drag).not.toHaveBeenCalled();
  });

  describe("where boxes can be drawn", () => {
    const draw = vi.fn<Boxing["draw"]>();
    const end = vi.fn<Boxing["end"]>();
    const giveUp = vi.fn<Boxing["giveUp"]>();
    let canBox = true;

    beforeEach(() => {
      stop();
      canBox = true;
      stop = listenForDrags(element, { drag, nearer, look }, { boxing: { begins: () => canBox, draw, end, giveUp } });
    });

    const press = (x: number, y: number, more: MouseEventInit = {}) => button.dispatchEvent(Object.assign(new MouseEvent("pointerdown", { bubbles: true, clientX: x, clientY: y, shiftKey: true, ...more }), { pointerId: 1 }));

    it("draws one from where Shift and the button went down to where the button is let go, and the view stays", () => {
      press(100, 100);
      pointer("pointermove", 160, 130, 1, window);
      pointer("pointermove", 200, 90, 1, window);
      pointer("pointerup", 200, 90, 1, window);
      expect(draw).toHaveBeenLastCalledWith({ x: 100, y: 100 }, { x: 200, y: 90 });
      expect(end.mock.calls).toEqual([[{ x: 100, y: 100 }, { x: 200, y: 90 }]]);
      expect(drag).not.toHaveBeenCalled();
    });

    it("takes a press with Shift that hardly moves for a click, and gives a box up when the pointer is taken away", () => {
      press(100, 100);
      pointer("pointerup", 101, 100, 1, window);
      button.click();
      expect(clicked).toHaveBeenCalledOnce();
      press(100, 100);
      pointer("pointermove", 160, 130, 1, window);
      pointer("pointercancel", 160, 130, 1, window);
      expect(giveUp).toHaveBeenCalledOnce();
      expect(end).not.toHaveBeenCalled();
    });

    it("moves the view without Shift, looks round by another button, and moves it where no box can be drawn now", () => {
      press(100, 100, { shiftKey: false });
      pointer("pointermove", 160, 130, 1, window);
      pointer("pointerup", 160, 130, 1, window);
      expect(drag).toHaveBeenCalledOnce();
      press(100, 100, { button: RIGHT });
      pointer("pointermove", 160, 130, 1, window);
      pointer("pointerup", 160, 130, 1, window);
      expect(look).toHaveBeenCalledOnce();
      canBox = false;
      press(100, 100);
      pointer("pointermove", 160, 130, 1, window);
      pointer("pointerup", 160, 130, 1, window);
      expect(drag).toHaveBeenCalledTimes(2);
      expect(draw).not.toHaveBeenCalled();
    });
  });
});
