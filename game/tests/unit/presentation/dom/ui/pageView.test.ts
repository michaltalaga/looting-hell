// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { elementOf } from "../../../../../src/presentation/dom/ui/pageSurface";
import { pageView } from "../../../../../src/presentation/dom/ui/pageView";
import { HeldKeys } from "../../../../../src/presentation/ui/heldKeys";
import type { View } from "../../../../../src/presentation/ui/view";
import { box } from "../../../../../src/presentation/ui/pieces";
import "../../../support/pageSizes";

let view: View;
let element: HTMLElement;
const press = vi.fn();

beforeEach(() => {
  press.mockClear();
  view = pageView({ name: "scene", tip: "A scene", press, takesKeys: true });
  element = elementOf(view.piece);
  document.body.replaceChildren(element);
});

describe("a view on a page", () => {
  it("has what is laid over its picture over it, and is clicked where nothing is", () => {
    view.layer.lay(box({ name: "tag" }));
    expect([...element.children].map((child) => child.contains(element.querySelector(".tag")))).toEqual([false, true]);
    const send = (type: string) => element.firstElementChild?.dispatchEvent(Object.assign(new Event(type), { offsetX: 30, offsetY: 40, isPrimary: true, button: 0, shiftKey: true }));
    ["pointerdown", "pointerup"].forEach(send);
    expect(press).toHaveBeenCalledWith({ x: 30, y: 40 }, { shift: true });
  });

  it("is hidden behind words while there are any", () => {
    view.hideBehind("Setting up");
    expect(element.textContent).toContain("Setting up");
    expect(element.classList.contains("curtained")).toBe(true);
    view.hideBehind(null);
    expect(element.textContent).not.toContain("Setting up");
    expect(element.classList.contains("curtained")).toBe(false);
  });

  it("hears a key pressed at it, at its picture, which an engine may have take the keys, and while nothing has them, but not one pressed at a button", () => {
    const pressed = vi.fn(() => true);
    const stop = view.hearKeys(new HeldKeys(), { holdable: () => [], pressed });
    const button = document.body.appendChild(document.createElement("button"));
    const pressAt = (target: Element) => target.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
    [element, view.canvas as unknown as HTMLElement, document.body].forEach(pressAt);
    expect(pressed).toHaveBeenCalledTimes(3);
    pressAt(button);
    stop();
    pressAt(element);
    expect(pressed).toHaveBeenCalledTimes(3);
  });

  it("is given the keyboard, says how far it is and goes for good", () => {
    view.focus();
    expect(document.activeElement).toBe(element);
    view.sayState("ready");
    expect(element.dataset["state"]).toBe("ready");
    view.remove();
    expect(element.isConnected).toBe(false);
  });
});
