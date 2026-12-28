// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import type { TagNow } from "../../../../src/presentation/ui/parts/tagOver";
import { TagOver } from "../../../../src/presentation/ui/parts/tagOver";
import { pressable } from "../../../../src/presentation/ui/pieces";

let presses: number;
let pointedAt: boolean[];
let over: TagOver;
let shown: { readonly tag: HTMLElement; readonly covering: HTMLElement };
let thing: string;
let enabled: boolean;
const now = (): TagNow => ({ tag: pressable({ name: "tag", enabled, press: () => void (presses += 1) }, "Old Trui"), thing });
const point = (element: HTMLElement, isPointedAt: boolean) => element.dispatchEvent(new Event(isPointedAt ? "pointerenter" : "pointerleave"));
const lit = () => [shown.tag, shown.covering].map(({ classList }) => classList.contains("pointed"));

beforeEach(() => {
  [presses, pointedAt, thing, enabled] = [0, [], "", true];
  over = new TagOver("fighter trui", now, (isPointedAt) => pointedAt.push(isPointedAt));
  shown = { tag: elementOf(over.tag), covering: elementOf(over.covering) };
});

describe("the tag of somebody in a picture, and what covers them there", () => {
  it("light up together, whichever is pointed at", () => {
    for (const either of [shown.tag, shown.covering]) {
      point(either, true);
      expect(lit()).toEqual([true, true]);
      expect(over.isPointed).toBe(true);
      point(either, false);
      expect(lit()).toEqual([false, false]);
    }
    expect(pointedAt).toEqual([true, false, true, false]);
  });

  it("do the same at a click, but for one that can't be clicked now", () => {
    shown.tag.click();
    shown.covering.click();
    expect(presses).toBe(2);
    enabled = false;
    over.changed();
    shown.covering.click();
    expect(presses).toBe(2);
  });

  it("show what holds of the thing itself on what covers it alone, which is told apart by its name and read to nobody", () => {
    thing = "unlit";
    over.changed();
    expect([shown.tag, shown.covering].map(({ classList }) => classList.contains("unlit"))).toEqual([false, true]);
    expect(shown.covering.dataset["covers"]).toBe("fighter trui");
    expect(shown.covering.getAttribute("aria-hidden")).toBe("true");
  });

  it("go dark once the mouse is let go of, wherever it is", () => {
    point(shown.covering, true);
    over.letGo();
    expect(lit()).toEqual([false, false]);
    expect(over.isPointed).toBe(false);
  });
});
