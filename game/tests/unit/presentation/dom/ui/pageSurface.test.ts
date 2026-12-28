// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnPage } from "../../../../../src/presentation/dom/ui/kinds/drawing";
import { PageSurface } from "../../../../../src/presentation/dom/ui/pageSurface";
import { tipOf } from "../../../../../src/presentation/dom/tooltip/tip";
import type { Piece } from "../../../../../src/presentation/ui/piece";
import { box, button, drawing, entry, fold, item, line, link, list, live, over, paragraph, pressable, tray } from "../../../../../src/presentation/ui/pieces";
import { sumsInWords } from "../asSeen";

let page: HTMLElement;
let surface: PageSurface;
const nothing = () => undefined;
const find = <Found extends HTMLElement>(selector: string) => page.querySelector<Found>(selector) as Found;
const words = () => [...page.children].map(({ textContent }) => textContent);
const escape = (on: Element) => on.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

beforeEach(() => {
  page = document.createElement("div");
  document.body.replaceChildren(page);
  surface = new PageSurface(page);
});
afterEach(() => surface.remove());

describe("pieces on a page", () => {
  it("stay the same elements for as long as they are shown, whatever is said of them", () => {
    surface.show(box({ name: "card", marks: { fighter: "meg" } }, paragraph({ name: "words" }, "Hurt")));
    const [card, said] = [find(".card"), find(".words")];
    surface.show(box({ name: "card dead", tip: "Fell at the gate" }, paragraph({ name: "words" }, "Dead")));
    expect([find(".card"), find(".words")]).toEqual([card, said]);
    expect(card.className).toBe("card dead");
    expect(tipOf(card)).toBe("Fell at the gate");
    expect(card.dataset["fighter"]).toBeUndefined();
    expect(said.textContent).toBe("Dead");
  });

  it("follow their keys as they change places, the one with the keyboard's focus keeping it, and go once they aren't shown", () => {
    const row = (...names: readonly string[]) => surface.show(list({}, ...names.map((name) => item({ key: name }, pressable({ key: name, press: nothing }, name)))));
    row("one", "two", "three");
    const [one, two] = page.querySelectorAll("li");
    two?.querySelector("button")?.focus();
    row("two", "four", "one");
    expect([...page.querySelectorAll("li")].map(({ textContent }) => textContent)).toEqual(["two", "four", "one"]);
    expect([page.querySelectorAll("li")[0], page.querySelectorAll("li")[2]]).toEqual([two, one]);
    row("two");
    expect(page.querySelectorAll("li")).toHaveLength(1);
    expect(document.activeElement?.textContent).toBe("two");
  });

  it("leave alone what others have put beside them", () => {
    const theirs = document.createElement("canvas");
    page.append(theirs);
    surface.show(line({ name: "a" }, "a"), line({ name: "b" }, "b"));
    surface.show(line({ name: "b" }, "b"));
    expect(page.contains(theirs)).toBe(true);
    surface.remove();
    expect([...page.childNodes]).toEqual([theirs]);
  });

  it("show a sum of gold by its sign, and new words in place of the old, among others", () => {
    surface.show("You have ", line({}, "it costs 200 gold"), " left");
    expect(page.textContent).toBe("You have it costs 200 gold left");
    expect(sumsInWords(page)).toEqual([]);
    surface.show("They have ", line({}, "nothing"), " left");
    expect(page.textContent).toBe("They have nothing left");
  });

  it("may be asked to change while they are being changed, and then show what was asked for last", () => {
    const again = () => surface.show(paragraph({}, "after"));
    surface.show(pressable({ name: "pointed", press: nothing, point: (isPointedAt) => !isPointedAt && again() }, "before"));
    find(".pointed").dispatchEvent(new Event("pointerenter"));
    surface.show(paragraph({}, "between"));
    expect(words()).toEqual(["after"]);
  });

  it("change by themselves where they are live, for as long as they are shown", () => {
    const listeners = new Set<() => void>();
    let count = 0;
    const counted = (): Piece => paragraph({}, String(count));
    const listen = (changed: () => void) => {
      listeners.add(changed);
      return () => listeners.delete(changed);
    };
    surface.show(live(listen, counted));
    count = 1;
    for (const changed of listeners) changed();
    expect(words()).toEqual(["1"]);
    surface.show(live(listen, counted));
    expect(listeners.size).toBe(1);
    surface.show();
    expect(listeners.size).toBe(0);
  });

  it("give way to what only its own drawer can draw, one in place of another", () => {
    const [map, other] = [document.createElement("canvas"), document.createElement("canvas")];
    surface.show(line({}, "before"), drawing(new OnPage(map)), line({}, "after"));
    surface.show(line({}, "before"), drawing(new OnPage(other)), line({}, "after"));
    expect([...page.children].indexOf(other)).toBe(1);
    expect(page.contains(map)).toBe(false);
  });
});

describe("a button on a page", () => {
  it("does what it was last given to do, told whether Shift was held", () => {
    const [before, now] = [vi.fn(), vi.fn()];
    surface.show(button("other", { press: before }, "Go"));
    surface.show(button("other", { press: now }, "Go"));
    find("button").dispatchEvent(new MouseEvent("click", { shiftKey: true }));
    expect(before).not.toHaveBeenCalled();
    expect(now.mock.calls).toEqual([[{ shift: true }]]);
    surface.show(button("other", { press: now, enabled: false }, "Go"));
    find("button").click();
    expect(now).toHaveBeenCalledOnce();
  });

  it("tells of two clicks, of the other button, and of being pointed at, also as it goes from under the mouse", () => {
    const heard: string[] = [];
    const shown = pressable({ press: nothing, pressTwice: () => heard.push("twice"), pressOther: () => heard.push("other"), point: (isPointedAt) => heard.push(isPointedAt ? "at" : "gone") });
    surface.show(shown);
    const other = new MouseEvent("contextmenu", { cancelable: true });
    for (const event of [new MouseEvent("dblclick"), other, new Event("pointerenter")]) find("button").dispatchEvent(event);
    expect(other.defaultPrevented, "no menu of the browser's").toBe(true);
    surface.show();
    expect(heard).toEqual(["twice", "other", "at", "gone"]);
  });

  it("leaves a click to what it stands in only where it isn't on something to click", () => {
    const [card, inside] = [vi.fn(), vi.fn()];
    surface.show({ ...box({ name: "card" }, line({ name: "words" }, "Meg"), pressable({ press: inside }, "Heal")), press: card });
    find("button").click();
    expect(card).not.toHaveBeenCalled();
    find(".words").click();
    expect([card.mock.calls.length, inside.mock.calls.length]).toEqual([1, 1]);
  });

  it("leads to another page where it is a link, the one that is this page marked", () => {
    surface.show(link({ to: "?place=farm" }, "Farm"), link({ to: "?place=woods", isHere: true }, "Woods"));
    expect([...page.querySelectorAll("a")].map((one) => [one.getAttribute("href"), one.getAttribute("aria-current")])).toEqual([["?place=farm", null], ["?place=woods", "page"]]);
  });
});

describe("what opens on a page", () => {
  it("lies over the rest, out of reach until it is closed, and gives the keyboard back", () => {
    const close = vi.fn();
    const under = box({ name: "under" }, button("other", { key: "open", press: nothing }, "Open"));
    surface.show(under);
    find("button").focus();
    surface.show(under, over({ name: "sheet", label: "The sheet", first: "close", close }, button("other", { key: "close", press: nothing }, "Close")));
    expect(find(".under").hasAttribute("inert")).toBe(true);
    expect(document.activeElement?.textContent).toBe("Close");
    const heard = vi.fn();
    page.addEventListener("keydown", heard);
    escape(find(".sheet button"));
    find(".sheet").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(close).toHaveBeenCalledTimes(2);
    expect(heard, "what lies under it hears nothing of the key that closed it").not.toHaveBeenCalled();
    find(".sheet button").dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(heard).toHaveBeenCalledOnce();
    surface.show(under);
    expect(find(".under").hasAttribute("inert")).toBe(false);
    expect(document.activeElement?.textContent).toBe("Open");
  });

  it("stays open in a tray while it changes, tells of it, and closes as something in it leads away", () => {
    const opened: boolean[] = [];
    const trayWith = (...within: readonly Piece[]) => tray({ name: "ledger", heading: "The ledger", face: ["Gold"], opened: (isOpen) => opened.push(isOpen) }, ...within);
    const isOpen = () => !find(".ledger-tray").hidden;
    surface.show(trayWith(paragraph({}, "one")));
    find("button").click();
    surface.show(trayWith(paragraph({}, "two"), button("other", { key: "away", leaves: true, press: nothing }, "Away")));
    expect(isOpen()).toBe(true);
    find(".ledger-tray button").click();
    expect(isOpen()).toBe(false);
    expect(opened).toEqual([true, false]);
    surface.show(trayWith());
    expect(find<HTMLButtonElement>("button").disabled).toBe(true);
  });

  it("is left to the player in a fold, however often it is shown again", () => {
    const folded = (text: string) => fold({ heading: "More", isOpen: true }, paragraph({}, text));
    surface.show(folded("one"));
    find<HTMLDetailsElement>("details").open = false;
    surface.show(folded("two"));
    expect(find<HTMLDetailsElement>("details").open).toBe(false);
    expect(find("p").textContent).toBe("two");
  });
});

describe("a field to write in", () => {
  it("keeps what was written until something else is offered, and enters it", () => {
    const entered: string[] = [];
    const named = (value: string) => entry({ name: "name", value, longest: 20, enters: "Save", enter: (written) => entered.push(written) });
    surface.show(named("After 1 battle"));
    const field = find<HTMLInputElement>("input");
    field.value = "Before the bridge";
    surface.show(named("After 1 battle"));
    find("button").click();
    expect(entered).toEqual(["Before the bridge"]);
    surface.show(named("After 2 battles"));
    expect(field.value).toBe("After 2 battles");
  });
});

describe("a surface", () => {
  it("gives the keyboard to what has a key", () => {
    surface.show(button("other", { key: "one", press: nothing }, "One"), button("other", { key: "two", press: nothing }, "Two"));
    surface.focusOn("two");
    expect(document.activeElement?.textContent).toBe("Two");
  });
});
