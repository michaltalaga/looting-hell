// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { tipOf } from "../../../../src/presentation/dom/tooltip/tip";
import { choiceTray } from "../../../../src/presentation/ui/parts/choiceTray";
import { pressable } from "../../../../src/presentation/ui/pieces";

function shownTray(): { show: (chosen: string, ...choices: readonly string[]) => void; button: () => HTMLButtonElement; choices: () => string[] } {
  const surface = new PageSurface(document.body);
  const show = (chosen: string, ...choices: readonly string[]) => surface.show(choiceTray({ name: "board-picker", label: "Board", heading: "Boards", tip: "Another board", chosen }, ...choices.map((name) => pressable({ key: name, press: () => undefined }, name))));
  show("Cave", "Cave", "Woods");
  return {
    show,
    button: () => document.querySelector("[aria-expanded]") as HTMLButtonElement,
    choices: () => [...document.querySelectorAll(".board-picker-tray:not([hidden]) button")].map((each) => each.textContent),
  };
}

const press = (target: Element) => target.dispatchEvent(new Event("pointerdown", { bubbles: true }));

afterEach(() => document.body.replaceChildren());

describe("a tray of choices", () => {
  it("names what is chosen on its button, and shows the choices only while open", () => {
    const { button, choices } = shownTray();
    expect(button().textContent).toContain("Cave");
    expect(choices()).toEqual([]);
    button().click();
    expect(choices()).toEqual(["Cave", "Woods"]);
    button().click();
    expect(choices()).toEqual([]);
  });

  it("tells what it is for by its button, and is called by a name of its own", () => {
    shownTray();
    const told = [...document.querySelectorAll("[data-tip]")];
    expect(told).toEqual([document.querySelector("[aria-expanded]")]);
    expect(told.map(tipOf)).toEqual(["Another board"]);
    expect(document.querySelector("[role=group]")?.getAttribute("aria-label")).toBe("Boards");
  });

  it("stays open when what it shows changes, and at a press inside it, and closes at a press outside", () => {
    const { show, button, choices } = shownTray();
    button().click();
    show("Woods", "Woods");
    expect(button().textContent).toContain("Woods");
    press(document.querySelector(".board-picker-tray button")!);
    expect(choices()).toEqual(["Woods"]);
    press(document.body);
    expect(choices()).toEqual([]);
  });
});
