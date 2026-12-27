// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChoiceOption } from "../../../../src/application/options/choiceOption";
import { CURSOR_SIZES } from "../../../../src/application/options/cursorSize";
import type { PlayerOptions } from "../../../../src/application/options/playerOptions";
import { composeOptions } from "../../../../src/composition/composeOptions";
import { GAME_LOOKS } from "../../../../src/composition/gameLooks";
import { OptionsDialog } from "../../../../src/presentation/options/optionsDialog";
import { OptionsTray } from "../../../../src/presentation/options/optionsTray";
import { PACES } from "../../../../src/rules/battle/tactics/paces";

const kept = new Map<string, string>();
const optionsOf = () => composeOptions({ read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) });
const slider = (host: ParentNode, id: string) => host.querySelector<HTMLInputElement>(`[data-volume="${id}"]`)!;
const set = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

beforeEach(() => {
  kept.clear();
  document.body.replaceChildren();
});
afterEach(() => vi.restoreAllMocks());

describe("the options' tray", () => {
  it("sets each volume and the checkbox, and shows what was set elsewhere", () => {
    const options = optionsOf();
    const tray = new OptionsTray(options);
    document.body.append(tray.element);
    set(slider(tray.element, "music"), "35");
    expect(options.sound.levels.music).toBe(35);
    const quiet = tray.element.querySelector<HTMLInputElement>("[type=checkbox]")!;
    quiet.click();
    expect(options.sound.levels.quietInBackground).toBe(false);
    options.sound.change({ effects: 15, quietInBackground: true });
    expect(slider(tray.element, "effects").value).toBe("15");
    expect(tray.element.querySelector(".sound-effects output")?.textContent).toBe("15");
    expect(quiet.checked).toBe(true);
    tray.dispose();
    options.sound.change({ effects: 90 });
    expect(slider(tray.element, "effects").value).toBe("15");
  });

  it("opens what else the page has to open, closing first and keeping the focus on its own button", () => {
    const open = vi.fn();
    const tray = new OptionsTray(optionsOf(), [{ label: "Show statistics", open }]);
    document.body.append(tray.element);
    const toggle = tray.element.querySelector("button")!;
    toggle.click();
    const link = [...tray.element.querySelectorAll("button")].find((button) => button.textContent === "Show statistics")!;
    link.focus();
    link.click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(link.closest<HTMLElement>(".tray")?.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);
  });

  it.each([
    ["the pace", "Movement speed in battle", ({ pace }: PlayerOptions): ChoiceOption<{ readonly id: string }> => pace as never, PACES],
    ["the cursor's size", "Cursor size", ({ cursorSize }: PlayerOptions): ChoiceOption<{ readonly id: string }> => cursorSize as never, CURSOR_SIZES],
  ])("sets %s, lights the one chosen, here or elsewhere, and stays open meanwhile", (_what, heading, optionIn, offered) => {
    const options = optionsOf();
    const option = optionIn(options);
    const tray = new OptionsTray(options);
    document.body.append(tray.element);
    tray.element.querySelector("button")!.click();
    const choices = () => [...tray.element.querySelectorAll<HTMLButtonElement>(`[aria-label="${heading}"] [data-option]`)];
    const lit = () => choices().filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.dataset["option"]);
    const [first, second] = offered;
    expect(choices().map((button) => button.dataset["option"])).toEqual(offered.map(({ id }) => id));
    expect(lit()).toEqual([option.chosen.id]);
    const last = choices().at(-1)!;
    last.click();
    expect(option.chosen).toBe(offered.at(-1));
    expect(lit()).toEqual([offered.at(-1)!.id]);
    expect(last.isConnected && !last.closest(".tray")?.hasAttribute("hidden")).toBe(true);
    option.choose(second!.id);
    expect(lit()).toEqual([second!.id]);
    tray.dispose();
    option.choose(first!.id);
    expect(lit()).toEqual([second!.id]);
  });
});

describe("the game's look in the options", () => {
  const cards = (host: ParentNode) => [...host.querySelectorAll<HTMLButtonElement>("[data-look]")];
  const lit = (host: ParentNode) => cards(host).filter((card) => card.getAttribute("aria-pressed") === "true").map((card) => card.dataset["look"]);

  it("is chosen by its card, and shows what was chosen elsewhere", () => {
    const options = optionsOf();
    const tray = new OptionsTray(options);
    document.body.append(tray.element);
    expect(cards(tray.element).map((card) => card.dataset["look"])).toEqual(GAME_LOOKS.map(({ id }) => id));
    expect(lit(tray.element)).toEqual(["3d"]);
    cards(tray.element)[2]!.click();
    expect(options.look.chosen.id).toBe("pixel-3");
    expect(lit(tray.element)).toEqual(["pixel-3"]);
    options.look.choose("pixel-2");
    expect(lit(tray.element)).toEqual(["pixel-2"]);
    tray.dispose();
    options.look.choose("3d");
    expect(lit(tray.element)).toEqual(["pixel-2"]);
  });

  it("is not offered on a page with looks of its own", () => {
    const { look: _own, ...others } = optionsOf();
    const tray = new OptionsTray(others);
    expect(cards(tray.element)).toEqual([]);
    expect(tray.element.querySelector("[data-option]")).not.toBeNull();
  });
});

describe("the options over the title screen", () => {
  const dialogs = HTMLDialogElement.prototype as Partial<Pick<HTMLDialogElement, "showModal" | "close">>;
  beforeEach(() => {
    // jsdom has no dialogs of its own.
    dialogs.showModal = vi.fn();
    dialogs.close = function(this: HTMLDialogElement) {
      this.dispatchEvent(new Event("close"));
    };
  });
  afterEach(() => {
    delete dialogs.showModal;
    delete dialogs.close;
  });
  const dialog = () => document.querySelector("dialog");

  it("are set there, and go once done or when the player clicks beside them", () => {
    const options = optionsOf();
    const view = new OptionsDialog(document.body, options);
    view.open();
    set(slider(document, "master"), "20");
    expect(options.sound.levels.master).toBe(20);
    dialog()!.querySelector("h2")!.click();
    expect(dialog(), "a click on them isn't beside them").not.toBeNull();
    [...document.querySelectorAll("button")].at(-1)!.click();
    expect(dialog()).toBeNull();
    view.open();
    expect(slider(document, "master").value).toBe("20");
    dialog()!.click();
    expect(dialog()).toBeNull();
  });

  it("keep the keys from the menu behind them while they are open", () => {
    const menu = vi.fn();
    document.addEventListener("keydown", menu);
    const press = () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    new OptionsDialog(document.body, optionsOf()).open();
    press();
    expect(menu).not.toHaveBeenCalled();
    dialog()!.click();
    press();
    expect(menu).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", menu);
  });
});
