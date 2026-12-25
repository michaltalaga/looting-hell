// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PICKED } from "../../../../src/presentation/dom/clicks";
import { isAutomated } from "../../../../src/presentation/sound/automatedBrowser";
import { clicksHeard, onBackground, onTouch } from "../../../../src/presentation/sound/pageListeners";
import { RecordingPlayer } from "../../support/recordingPlayer";

const PERSONS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36";

beforeEach(() => document.body.replaceChildren());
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
