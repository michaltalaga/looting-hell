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

  it("is closed by Escape, which only does something else at the next press", () => {
    const heard: Event[] = [];
    document.body.addEventListener("keydown", (event) => heard.push(event), { once: true });
    const escape = () => tray.element.querySelector("button")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    toggle();
    escape();
    expect(tray.isOpen).toBe(false);
    expect(heard).toHaveLength(0);
    escape();
    expect(heard).toHaveLength(1);
  });

  it("is closed by Escape too once what was pressed in it has let go of the keys, but not by one meant for something else", () => {
    const heard: Event[] = [];
    document.body.addEventListener("keydown", (event) => heard.push(event), { once: true });
    const escape = (on: Element) => on.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    toggle();
    escape(document.body);
    expect(tray.isOpen).toBe(false);
    expect(heard).toHaveLength(0);
    toggle();
    escape(elsewhere);
    expect(tray.isOpen).toBe(true);
    expect(heard).toHaveLength(1);
  });

  it("listens to the page only while it is open, so those thrown away with their screens don't pile up there", () => {
    const [heard, unheard] = [vi.spyOn(document, "addEventListener"), vi.spyOn(document, "removeEventListener")];
    const other = new Tray("another");
    other.render("Another", [], []);
    expect(heard).not.toHaveBeenCalled();
    toggle();
    tray.close();
    expect(heard).toHaveBeenCalled();
    expect(unheard.mock.calls).toEqual(expect.arrayContaining(heard.mock.calls));
  });
});
