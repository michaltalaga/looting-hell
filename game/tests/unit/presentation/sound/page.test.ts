// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SoundOptions } from "../../../../src/application/sound/soundOptions";
import { PICKED } from "../../../../src/presentation/dom/clicks";
import { isAutomated } from "../../../../src/presentation/sound/automatedBrowser";
import { clicksHeard, onBackground, onTouch } from "../../../../src/presentation/sound/pageListeners";
import { SoundDialog } from "../../../../src/presentation/sound/soundDialog";
import { SoundTray } from "../../../../src/presentation/sound/soundTray";
import { RecordingPlayer } from "../../support/recordingPlayer";

const PERSONS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36";

const kept = new Map<string, string>();
const optionsOf = () => new SoundOptions({ read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) });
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

describe("a browser", () => {
  it("is taken for a person's only when no program drives it and it has a window", () => {
    expect(isAutomated({ webdriver: false, userAgent: PERSONS })).toBe(false);
    expect(isAutomated({ webdriver: true, userAgent: PERSONS })).toBe(true);
    expect(isAutomated({ webdriver: false, userAgent: PERSONS.replace("Chrome", "HeadlessChrome") })).toBe(true);
  });
});

describe("a page's own sounds", () => {
  it("are a click for each button, slider and thing in the camp the player uses, and none for the rest", () => {
    const player = new RecordingPlayer();
    clicksHeard(document, player);
    document.body.innerHTML = `<button><span>Go</span></button><p>Words</p><input type="range"><input type="checkbox">`;
    document.querySelector("p")!.click();
    expect(player.heard()).toEqual([]);
    document.querySelector("span")!.click();
    expect(player.heard()).toEqual(["click"]);
    document.querySelector("[type=range]")!.dispatchEvent(new Event("change", { bubbles: true }));
    expect(player.heard()).toEqual(["click"]);
    document.querySelector("p")!.dispatchEvent(new Event(PICKED, { bubbles: true }));
    expect(player.heard()).toEqual(["click"]);
  });

  it("begin with the player's first touch, by finger or key", () => {
    const touched = vi.fn();
    onTouch(document, touched);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(touched).toHaveBeenCalledTimes(2);
  });

  it("are told when the game goes to the background and comes back, until nobody asks", () => {
    let focused = true;
    let hidden = false;
    vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    const told: boolean[] = [];
    const stop = onBackground(window, (inBackground) => told.push(inBackground));
    focused = false;
    window.dispatchEvent(new Event("blur"));
    focused = true;
    window.dispatchEvent(new Event("focus"));
    hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    stop();
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(told).toEqual([false, true, false, true]);
  });
});

describe("the sound options' tray", () => {
  it("sets each volume and the switch, and shows what was set elsewhere", () => {
    const options = optionsOf();
    const tray = new SoundTray(options);
    document.body.append(tray.element);
    set(slider(tray.element, "music"), "35");
    expect(options.levels.music).toBe(35);
    const quiet = tray.element.querySelector<HTMLInputElement>("[role=switch]")!;
    quiet.click();
    expect(options.levels.quietInBackground).toBe(false);
    options.change({ effects: 15, quietInBackground: true });
    expect(slider(tray.element, "effects").value).toBe("15");
    expect(tray.element.querySelector(".sound-effects output")?.textContent).toBe("15");
    expect(quiet.checked).toBe(true);
    tray.dispose();
    options.change({ effects: 90 });
    expect(slider(tray.element, "effects").value).toBe("15");
  });

  it("crosses its loudspeaker out while the master volume is at none, and stays open meanwhile", () => {
    const tray = new SoundTray(optionsOf());
    document.body.append(tray.element);
    const button = tray.element.querySelector("button")!;
    const sounding = button.innerHTML;
    button.click();
    const master = slider(tray.element, "master");
    set(master, "0");
    expect(button.innerHTML).not.toBe(sounding);
    expect(master.isConnected && !master.closest(".tray")?.hasAttribute("hidden")).toBe(true);
    set(master, "50");
    expect(button.innerHTML).toBe(sounding);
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

  it("set the volumes, and go once done or when the player clicks beside them", () => {
    const options = optionsOf();
    const view = new SoundDialog(document.body, options);
    view.open();
    set(slider(document, "master"), "20");
    expect(options.levels.master).toBe(20);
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
    new SoundDialog(document.body, optionsOf()).open();
    press();
    expect(menu).not.toHaveBeenCalled();
    dialog()!.click();
    press();
    expect(menu).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", menu);
  });
});
