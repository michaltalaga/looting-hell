// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hearCameraKeys, HeldKeys } from "../../../../src/presentation/dom/cameraKeys";

let keys: HeldKeys;
let stop: () => void;

const press = (code: string, on: EventTarget = document.body, more: KeyboardEventInit = {}) => on.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, ...more }));
const letGo = (code: string) => document.body.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true }));

beforeEach(() => {
  keys = new HeldKeys();
  stop = hearCameraKeys(window, keys);
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
});

describe("the camera's keys", () => {
  it("move it for as long as they are held, together, and one pressed twice over no faster", () => {
    press("KeyW");
    press("ArrowUp");
    press("KeyE");
    expect(keys.takeMove()).toEqual({ right: 0, forward: 1, turn: -1, zoom: 0 });
    letGo("KeyE");
    letGo("ArrowUp");
    expect(keys.takeMove()).toEqual({ right: 0, forward: 1, turn: 0, zoom: 0 });
    letGo("KeyW");
    expect(keys.takeMove()).toBeNull();
  });

  it("move it once even when let go before the next frame", () => {
    press("Minus");
    letGo("Minus");
    expect(keys.takeMove()?.zoom).toBe(-1);
    expect(keys.takeMove()).toBeNull();
  });

  it("are not heard where they type or pick something, nor with the browser's own keys, nor once stopped", () => {
    const [name, volume] = [document.createElement("input"), document.createElement("input")];
    volume.type = "range";
    document.body.append(name, volume);
    press("KeyW", name);
    press("ArrowLeft", volume);
    press("KeyS", document.body, { ctrlKey: true });
    press("ArrowLeft", document.body, { altKey: true });
    press("KeyP");
    stop();
    press("KeyW");
    expect(keys.takeMove()).toBeNull();
  });

  it("are let go of when the page is left", () => {
    press("KeyD");
    window.dispatchEvent(new Event("blur"));
    expect(keys.takeMove()).toBeNull();
  });
});
