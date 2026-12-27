// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tray } from "../../../../src/presentation/dom/tray";

let tray: Tray;
let elsewhere: HTMLElement;

const press = (on: Element) => on.dispatchEvent(new Event("pointerdown", { bubbles: true }));
const toggle = () => tray.element.querySelector("button")!.click();

beforeEach(() => {
  tray = new Tray("ledger");
  elsewhere = document.createElement("p");
  const inside = document.createElement("i");
  document.body.replaceChildren(tray.render("The ledger", [], [inside]), elsewhere);
});

afterEach(() => vi.restoreAllMocks());

describe("a tray", () => {
  it("is closed by a press anywhere else, and stays open for one in it", () => {
    toggle();
    press(tray.element.querySelector("i")!);
    expect(tray.isOpen).toBe(true);
    press(elsewhere);
    expect(tray.isOpen).toBe(false);
    toggle();
    expect(tray.isOpen).toBe(true);
  });

  it("listens to the page only while it is open, so those thrown away with their screens don't pile up there", () => {
    const [heard, unheard] = [vi.spyOn(document, "addEventListener"), vi.spyOn(document, "removeEventListener")];
    const other = new Tray("another");
    other.render("Another", [], []);
    expect(heard).not.toHaveBeenCalled();
    toggle();
    tray.close();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(unheard).toHaveBeenCalledWith(...heard.mock.calls[0]!);
  });
});
