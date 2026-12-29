// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hurry } from "../../../../src/presentation/dom/map/hurry";

let dialog: HTMLElement;
let place: HTMLElement;
let hurry: Hurry;
/** What of the page hears a click or a key besides. */
let heard: string[];
const press = (more: KeyboardEventInit = {}, on: Element = dialog) => on.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...more }));

beforeEach(() => {
  document.body.innerHTML = "<div><section><p></p><button>Back</button></section></div>";
  [dialog, place] = [document.body.firstElementChild, document.querySelector("section")] as [HTMLElement, HTMLElement];
  heard = [];
  for (const type of ["click", "keydown"]) dialog.addEventListener(type, () => heard.push(type));
  hurry = new Hurry(place);
});

describe("a player in a hurry", () => {
  it.each([
    ["clicks", () => place.querySelector("p")!.click()],
    ["presses a key, wherever the keyboard is, as what had it may be gone", () => press()],
  ])("%s, which does no more than that", (_, ask) => {
    const told = vi.fn();
    hurry.whenAsked(told);
    expect(hurry.isAsked).toBe(false);
    ask();
    expect(hurry.isAsked).toBe(true);
    expect(told).toHaveBeenCalledOnce();
    expect(heard).toEqual([]);
    hurry.whenAsked(told);
    expect(told, "at once from then on").toHaveBeenCalledTimes(2);
  });

  it("clicks a button, which does what it is there for as well", () => {
    place.querySelector("button")!.click();
    expect(hurry.isAsked).toBe(true);
    expect(heard).toEqual(["click"]);
  });

  it("isn't whoever holds down a key that was down before, nor clicks beside it", () => {
    press({ repeat: true });
    dialog.click();
    expect(hurry.isAsked).toBe(false);
  });

  it.each([
    ["there is nothing left to hurry", () => hurry.isOver()],
    ["it is off the page", () => place.remove()],
  ])("is no more heard once %s", (_, ends) => {
    ends();
    press();
    expect(hurry.isAsked).toBe(false);
    expect(heard).toEqual(["keydown"]);
  });
});
