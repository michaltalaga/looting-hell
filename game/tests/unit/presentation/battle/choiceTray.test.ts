// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { ChoiceTray } from "../../../../src/presentation/battle/choiceTray";

const choice = (name: string) => Object.assign(document.createElement("button"), { textContent: name });

function shownTray(): { tray: ChoiceTray; button: () => HTMLButtonElement; choices: () => string[] } {
  const tray = new ChoiceTray({ label: "Board", title: "Another board", trayLabel: "Boards" }, "board-picker");
  tray.show("Cave", [choice("Cave"), choice("Woods")]);
  document.body.append(tray.element);
  return {
    tray,
    button: () => tray.element.querySelector(".tray-button") as HTMLButtonElement,
    choices: () => [...tray.element.querySelectorAll(".tray button")].map((each) => each.textContent),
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

  it("stays open when what it shows changes, and at a press inside it, and closes at a press outside", () => {
    const { tray, button, choices } = shownTray();
    button().click();
    tray.show("Woods", [choice("Woods")]);
    expect(button().textContent).toContain("Woods");
    press(tray.element.querySelector(".tray button")!);
    expect(choices()).toEqual(["Woods"]);
    press(document.body);
    expect(choices()).toEqual([]);
  });
});
