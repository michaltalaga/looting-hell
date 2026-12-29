// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Ground } from "../../../../../src/presentation/dom/ui/kinds/ground";
import { PageSurface } from "../../../../../src/presentation/dom/ui/pageSurface";
import type { PieceOf } from "../../../../../src/presentation/ui/piece";
import { box, column, columns, pressable, table, tooltip } from "../../../../../src/presentation/ui/pieces";
import { Place } from "../../../../../src/presentation/ui/place";

let page: HTMLElement;
let surface: PageSurface;
let told: string[];
const tell = (what: string) => () => void told.push(what);
const find = (selector: string) => page.querySelector<HTMLElement>(selector)!;
/** A part of a screen with more to it than what is on it. */
const part = (piece: PieceOf<"part">, more: Partial<PieceOf<"part">>): PieceOf<"part"> => ({ ...piece, ...more });

beforeEach(() => {
  told = [];
  page = document.createElement("div");
  document.body.replaceChildren(page);
  surface = new PageSurface(page);
});
afterEach(() => {
  surface.remove();
  vi.unstubAllGlobals();
});

describe("a part of a screen on a page", () => {
  it("does something at a click on what isn't a button of its own, the innermost that can and no other", () => {
    surface.show(part(box({ name: "outer" }, part(box({ name: "inner" }), { press: tell("inner") }), box({ name: "bare" }), pressable({ press: tell("button") }, "Press")), { press: tell("outer") }));
    find(".inner").click();
    find(".bare").click();
    find("button").click();
    expect(told).toEqual(["inner", "outer", "button"]);
    surface.show(box({ name: "outer" }));
    find(".outer").click();
    expect(told).toHaveLength(3);
  });

  it("hears Escape from the keys in it", () => {
    surface.show(part(box({}, pressable({ press: tell("button") }, "Press")), { escape: tell("escape") }));
    for (const key of ["a", "Escape"]) find("button").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    expect(told).toEqual(["escape"]);
  });

  it("takes every click on it and every key for one thing while it is told to, in place of what they would do otherwise", () => {
    const input = () => {
      find(".film").dispatchEvent(new Event("pointerdown", { bubbles: true }));
      const key = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      document.body.dispatchEvent(key);
      return key.defaultPrevented;
    };
    surface.show(part(box({ name: "film" }), { anything: tell("first") }));
    expect(input()).toBe(true);
    surface.show(part(box({ name: "film" }), { anything: tell("second") }));
    input();
    expect(told).toEqual(["first", "first", "second", "second"]);
    surface.show(box({ name: "film" }));
    expect(input()).toBe(false);
    expect(told).toHaveLength(4);
  });

  it("lies on what is drawn under it, laid there once and taken away as it lies on something else or goes", () => {
    const laid = (what: string) => new Ground(() => {
      told.push(`${what} laid`);
      return tell(`${what} gone`);
    });
    const [paper, plank] = [laid("paper"), laid("plank")];
    surface.show(part(box({ name: "sheet" }), { ground: paper }));
    surface.show(part(box({ name: "sheet taken" }), { ground: paper }));
    expect(told).toEqual(["paper laid"]);
    surface.show(part(box({ name: "sheet" }), { ground: plank }));
    surface.show();
    expect(told).toEqual(["paper laid", "paper gone", "plank laid", "plank gone"]);
  });

  it("says where it stands, whether the keyboard is in it, and that its size has changed, until it is gone", () => {
    let resize: () => void = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(changed: () => void) {
          resize = changed;
        }
        observe(): void {}
        disconnect(): void {
          resize = () => undefined;
        }
      },
    );
    const place = new Place();
    place.listen(tell("resized"));
    expect([place.box, place.hasKeys]).toEqual([null, false]);
    surface.show(part(box({ name: "sheet" }, pressable({ press: tell("button") }, "Press")), { place }));
    // It takes no room before the page has laid it out.
    expect(place.box).toBeNull();
    vi.spyOn(find(".sheet"), "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 300, 200));
    expect(place.box).toEqual({ left: 10, top: 20, right: 310, bottom: 220 });
    find("button").focus();
    expect(place.hasKeys).toBe(true);
    resize();
    expect(told).toEqual(["resized"]);
    surface.show();
    resize();
    expect([place.box, place.hasKeys, told.length]).toEqual([null, false, 1]);
  });

  it("is steered over by the mouse whenever it is there, however often it comes and goes, until told to stop", () => {
    const place = new Place();
    const stop = place.steer({ drag: () => undefined, nearer: tell("nearer"), look: () => undefined });
    const turnWheel = () => find(".sheet").dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
    const sheet = () => part(box({ name: "sheet" }), { place });
    surface.show(sheet());
    turnWheel();
    surface.show();
    surface.show(sheet());
    turnWheel();
    expect(told).toEqual(["nearer", "nearer"]);
    stop();
    turnWheel();
    expect(told).toHaveLength(2);
  });

  it("is read by a browser as what it is: a tooltip as one, the names over a table's columns as theirs", () => {
    surface.show(tooltip({}, "Unhurt"), table({}, columns({}, column({}, "Wage"))));
    expect(page.querySelector('[role="tooltip"]')?.textContent).toBe("Unhurt");
    expect(page.querySelector('thead th[scope="col"]')?.textContent).toBe("Wage");
  });
});
