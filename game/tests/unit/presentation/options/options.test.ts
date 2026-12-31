// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChoiceOption } from "../../../../src/application/options/choiceOption";
import { CURSOR_SIZES } from "../../../../src/application/options/cursorSize";
import type { PlayerOptions } from "../../../../src/application/options/playerOptions";
import type { LookChoice, OfferedOptions } from "../../../../src/application/view/offeredOptions";
import { composeOptions } from "../../../../src/composition/composeOptions";
import { GAME_LOOKS } from "../../../../src/composition/gameLooks";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { MOVEMENTS } from "../../../../src/composition/movements";
import { OptionsDialog } from "../../../../src/presentation/options/optionsDialog";
import type { OptionsLink } from "../../../../src/presentation/options/optionsTray";
import { optionsTray } from "../../../../src/presentation/options/optionsTray";
import { PACES } from "../../../../src/rules/battle/tactics/paces";

const kept = new Map<string, string>();
const optionsOf = () => composeOptions({ read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) });
const slider = (host: ParentNode, id: string) => host.querySelector<HTMLInputElement>(`[data-volume="${id}"]`)!;
const set = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

/** The options' tray on a page. */
function shown(options: OfferedOptions, links?: readonly OptionsLink[]): PageSurface {
  const page = new PageSurface(document.body);
  page.show(optionsTray(options, links));
  return page;
}

beforeEach(() => {
  kept.clear();
  document.body.replaceChildren();
});
afterEach(() => vi.restoreAllMocks());

describe("the options' tray", () => {
  it("sets each volume and the checkbox, and shows what was set elsewhere", () => {
    const options = optionsOf();
    const tray = shown(options);
    set(slider(document.body, "music"), "35");
    expect(options.sound.levels.music).toBe(35);
    const quiet = document.body.querySelector<HTMLInputElement>("[type=checkbox]")!;
    quiet.click();
    expect(options.sound.levels.quietInBackground).toBe(false);
    options.sound.change({ effects: 15, quietInBackground: true });
    expect(slider(document.body, "effects").value).toBe("15");
    expect(document.body.querySelector(".sound-effects .sound-value")?.textContent).toBe("15");
    expect(quiet.checked).toBe(true);
    const gone = slider(document.body, "effects");
    tray.remove();
    options.sound.change({ effects: 90 });
    expect(gone.value).toBe("15");
  });

  it("opens what else the page has to open, closing first and keeping the focus on its own button", () => {
    const open = vi.fn();
    shown(optionsOf(), [{ label: "Show statistics", open }]);
    const toggle = document.body.querySelector("button")!;
    toggle.click();
    const link = [...document.body.querySelectorAll("button")].find((button) => button.textContent === "Show statistics")!;
    link.focus();
    link.click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(link.closest<HTMLElement>(".tray")?.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);
  });

  it.each([
    ["the pace", "Movement speed in battle", ({ pace }: PlayerOptions): ChoiceOption<{ readonly id: string }> => pace as never, PACES],
    ["how fighters get about", "Movement in battle", ({ movement }: PlayerOptions): ChoiceOption<{ readonly id: string }> => movement as never, MOVEMENTS],
    ["the cursor's size", "Cursor size", ({ cursorSize }: PlayerOptions): ChoiceOption<{ readonly id: string }> => cursorSize as never, CURSOR_SIZES],
  ])("sets %s, lights the one chosen, here or elsewhere, and stays open meanwhile", (_what, heading, optionIn, offered) => {
    const options = optionsOf();
    const option = optionIn(options);
    const tray = shown(options);
    document.body.querySelector("button")!.click();
    const choices = () => [...document.body.querySelectorAll<HTMLButtonElement>(`[aria-label="${heading}"] [data-option]`)];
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
    const gone = document.body.querySelector(`[aria-label="${heading}"]`)!;
    tray.remove();
    option.choose(first!.id);
    expect(gone.querySelector("[aria-pressed=true]")!.getAttribute("data-option"), "it listens to nothing once it is gone").toBe(second!.id);
  });
});

describe("how fighters get about in battles", () => {
  it("is freely unless hexes were chosen, or the page's address asks for the other", () => {
    const openedAt = (search: string, last: string | null) => composeOptions({ read: (key) => (key === "battle-movement" ? last : null), write: () => undefined }, search).movement.chosen.id;
    expect([openedAt("", null), openedAt("", "hexes"), openedAt("?move=hexes", null), openedAt("?move=free", "hexes"), openedAt("?move=flying", "hexes")]).toEqual(["free", "hexes", "hexes", "free", "hexes"]);
  });

  it("isn't offered where a page leaves it out, as in the middle of a battle", () => {
    const { movement: _left, ...offered } = optionsOf();
    shown(offered);
    expect(document.body.querySelector('[aria-label="Movement in battle"]')).toBeNull();
    expect(document.body.querySelector('[aria-label="Movement speed in battle"]')).not.toBeNull();
  });
});

const WOODCUT: LookChoice = { id: "woodcut", name: "Woodcut", picture: "/woodcut.webp" };

describe("the game's look in the options", () => {
  const cards = (host: ParentNode) => [...host.querySelectorAll<HTMLButtonElement>("[data-look]")];
  /** Options of a game with one more look than it has now. */
  const withTwo = () => ({ ...optionsOf(), look: new ChoiceOption<LookChoice>({ read: () => null, write: () => undefined }, "look", [...GAME_LOOKS, WOODCUT]) });
  const lit = (host: ParentNode) => cards(host).filter((card) => card.getAttribute("aria-pressed") === "true").map((card) => card.dataset["look"]);

  it("is chosen by its card, and shows what was chosen elsewhere", () => {
    const options = withTwo();
    const tray = shown(options);
    expect(cards(document.body).map((card) => card.dataset["look"])).toEqual(["pixel-2", "woodcut"]);
    expect(lit(document.body)).toEqual(["pixel-2"]);
    cards(document.body)[1]!.click();
    expect(options.look.chosen.id).toBe("woodcut");
    expect(lit(document.body)).toEqual(["woodcut"]);
    options.look.choose("pixel-2");
    expect(lit(document.body)).toEqual(["pixel-2"]);
    const gone = cards(document.body);
    tray.remove();
    options.look.choose("woodcut");
    expect(gone.map((card) => card.getAttribute("aria-pressed")), "they listen to nothing once they are gone").toEqual(["true", "false"]);
  });

  it("is nothing to choose while there is only one", () => {
    shown(optionsOf());
    expect(cards(document.body)).toEqual([]);
    expect(document.body.querySelector("[data-option]")).not.toBeNull();
  });

  it("is not offered on a page with looks of its own", () => {
    const { look: _own, ...others } = optionsOf();
    shown(others);
    expect(cards(document.body)).toEqual([]);
    expect(document.body.querySelector("[data-option]")).not.toBeNull();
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
    const view = new OptionsDialog(new PageSurface(document.body), options);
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
    new OptionsDialog(new PageSurface(document.body), optionsOf()).open();
    press();
    expect(menu).not.toHaveBeenCalled();
    dialog()!.click();
    press();
    expect(menu).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", menu);
  });
});
