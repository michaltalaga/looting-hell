// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { el } from "../../../../src/presentation/dom/el";
import { gameTips } from "../../../../src/presentation/dom/tooltip/gameTips";
import { setTip } from "../../../../src/presentation/dom/tooltip/tip";
import { besideWhat, tipPlace } from "../../../../src/presentation/dom/tooltip/tipPlace";
import { Tooltip } from "../../../../src/presentation/dom/tooltip/tooltip";

describe("what an element says of itself", () => {
  it("is never the browser's to show, and is read out where the element doesn't say it already", () => {
    const said = (element: HTMLElement) => [element.dataset["tip"], element.getAttribute("aria-description"), element.hasAttribute("title")];
    expect(said(el("button", { tip: "Too dear" }, "Build"))).toEqual(["Too dear", "Too dear", false]);
    expect(said(el("span", { tip: "Level", attrs: { "aria-label": "Level" } }))).toEqual(["Level", null, false]);
    expect(said(el("span", { tip: "Level" }, "Level"))).toEqual(["Level", null, false]);
  });

  it("goes once there is nothing to say", () => {
    for (const nothing of [null, ""]) {
      const button = el("button", { tip: "Too dear" });
      setTip(button, nothing);
      expect(button.getAttributeNames()).toEqual([]);
    }
  });
});

describe("where a tooltip stands", () => {
  const VIEW = { width: 800, height: 600 };
  const SHEET = { width: 200, height: 30 };
  const icon = (left: number, top: number) => ({ left, top, width: 40, height: 40 });
  const isClear = (sheet: { y: number }, of: { top: number; height: number }) => sheet.y + SHEET.height <= of.top || sheet.y >= of.top + of.height;

  it("is over the middle of what it tells of, or under it where there is no room", () => {
    const over = tipPlace(icon(400, 300), SHEET, VIEW);
    expect(over.x + SHEET.width / 2).toBe(420);
    expect(over.y + SHEET.height).toBeLessThan(300);
    expect(tipPlace(icon(400, 10), SHEET, VIEW).y).toBeGreaterThan(50);
  });

  it.each([[0, 0], [780, 0], [0, 580], [780, 580]])("is whole in the window and clear of what it tells of at a corner (%i, %i)", (left, top) => {
    const place = tipPlace(icon(left, top), SHEET, VIEW);
    expect(place.x).toBeGreaterThan(0);
    expect(place.y).toBeGreaterThan(0);
    expect(place.x + SHEET.width).toBeLessThan(VIEW.width);
    expect(place.y + SHEET.height).toBeLessThan(VIEW.height);
    expect(isClear(place, icon(left, top))).toBe(true);
  });

  it("is by the mouse on something large, such as a 3D view, whose edges are far from there", () => {
    const large = { left: 0, top: 0, width: 700, height: 500 };
    expect(besideWhat(large, { x: 300, y: 200 })).toEqual({ left: 300, top: 200, width: 0, height: 0 });
    expect(besideWhat(large, null), "come to by the keyboard").toEqual(large);
    expect(besideWhat(icon(1, 2), { x: 9, y: 9 })).toEqual(icon(1, 2));
  });
});

describe("the page's tooltip", () => {
  /** Longer than the mouse has to rest. */
  const A_WHILE = 1000;
  const AT_ONCE = 1;
  let size = 40;
  let build: HTMLButtonElement;
  let raise: HTMLButtonElement;

  const shown = () => [...document.querySelectorAll(".tooltip")].map(({ textContent }) => textContent);
  const point = (type: string, at: Element, more: object = {}) => at.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: 100, clientY: 100, bubbles: true }), { pointerType: "mouse", ...more }));
  const move = (at: Element, more?: object) => point("pointermove", at, more);
  const restOn = (at: Element, more?: object) => {
    move(at, more);
    vi.advanceTimersByTime(A_WHILE);
  };

  // One for the page, as a page makes one: what listens to a document can't be taken off it.
  new Tooltip(document, gameTips);

  beforeEach(() => {
    vi.useFakeTimers();
    size = 40;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(100, 100, size, size));
    // jsdom has no popovers.
    HTMLElement.prototype.showPopover = vi.fn();
    build = el("button", { tip: "Too dear: it costs 160 gold." }, el("b", {}, "Build"));
    raise = el("button", { tip: "Nothing to upgrade" });
    document.body.replaceChildren(build, raise, el("p"));
  });
  afterEach(() => {
    move(document.body);
    vi.advanceTimersByTime(A_WHILE);
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
  });

  it("shows once the mouse rests on something that has it, a part of it too, and goes with the mouse", () => {
    move(build.firstElementChild!);
    vi.advanceTimersByTime(AT_ONCE);
    expect(shown()).toEqual([]);
    vi.advanceTimersByTime(A_WHILE);
    expect(shown()).toHaveLength(1);
    move(build);
    expect(shown(), "still on it").toHaveLength(1);
    move(document.querySelector("p")!);
    expect(shown()).toEqual([]);
  });

  it("tells of the next thing at once to whoever reads on, and of one thing at a time", () => {
    restOn(build);
    move(raise);
    vi.advanceTimersByTime(AT_ONCE);
    expect(shown()).toEqual(["Nothing to upgrade"]);
  });

  it("stays silent once something is pressed, until the mouse comes back to it", () => {
    restOn(build);
    point("pointerdown", build);
    expect(shown()).toEqual([]);
    restOn(build);
    expect(shown()).toEqual([]);
    move(document.body);
    restOn(build);
    expect(shown()).toHaveLength(1);
  });

  it.each([["a drag passes over", { buttons: 1 }], ["a finger touches", { pointerType: "touch" }]])("doesn't come for what %s", (_what, how) => {
    // The buttons that are down are the event's own to say.
    const event = Object.defineProperties(new MouseEvent("pointermove", { bubbles: true, buttons: "buttons" in how ? how.buttons : 0 }), { pointerType: { value: "pointerType" in how ? how.pointerType : "mouse" } });
    build.dispatchEvent(event);
    vi.advanceTimersByTime(A_WHILE);
    expect(shown()).toEqual([]);
  });

  it("goes at Escape, at the wheel and with the mouse as that leaves the window", () => {
    const ends = [
      () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      () => build.dispatchEvent(new WheelEvent("wheel", { bubbles: true })),
      () => document.documentElement.dispatchEvent(new Event("pointerleave")),
    ];
    for (const end of ends) {
      move(document.body);
      restOn(build);
      expect(shown()).toHaveLength(1);
      end();
      expect(shown()).toEqual([]);
    }
  });

  it("goes when what it tells of is gone, and changes when that says something else", () => {
    restOn(build);
    setTip(build, "Built");
    vi.advanceTimersByTime(A_WHILE);
    expect(shown()).toEqual(["Built"]);
    build.remove();
    vi.advanceTimersByTime(A_WHILE);
    expect(shown()).toEqual([]);
  });

  it("gets out of the way on something large as the mouse goes on over it", () => {
    size = 500;
    restOn(build);
    expect(shown()).toHaveLength(1);
    move(build);
    expect(shown()).toEqual([]);
    restOn(build);
    expect(shown()).toEqual([]);
  });

  it("comes where Tab leads, but not where a closed menu hands the keyboard back", () => {
    vi.spyOn(build, "matches").mockReturnValue(true);
    const focusedAfter = (key: string) => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      build.focus();
      vi.advanceTimersByTime(A_WHILE);
      const sheets = shown().length;
      build.blur();
      expect(shown()).toEqual([]);
      return sheets;
    };
    expect(focusedAfter("Tab")).toBe(1);
    expect(focusedAfter("Escape")).toBe(0);
  });

  it("shows gold as its icon, and wears what is worn where it is", () => {
    const camp = el("main", { className: "in-kit" }, build);
    document.body.append(camp);
    restOn(build);
    const sheet = camp.querySelector(".tooltip");
    expect(sheet?.querySelector(".gold-sum")?.textContent).toContain("160");
    expect(sheet?.getAttribute("aria-hidden"), "read out with the button itself").toBe("true");
  });
});
