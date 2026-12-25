// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it, vi } from "vitest";
import { BattleViewport } from "../../../../src/presentation/battle/battleViewport";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";

const FRAME_SECONDS = 0.5;

function viewportWithTurns(): { viewport: BattleViewport<BoardStage>; turns: number[] } {
  const turns: number[] = [];
  const stage = { pan: () => {}, turn: (radians: number) => turns.push(radians), zoom: () => {}, dispose: () => {} } as unknown as BoardStage;
  const viewport = new BattleViewport(() => ({}) as never, () => stage);
  return { viewport, turns };
}

const key = (viewport: BattleViewport<BoardStage>, type: "keydown" | "keyup", code: string) => viewport.canvas.dispatchEvent(new KeyboardEvent(type, { code }));

describe("the camera's keys", () => {
  it("move the camera while held", () => {
    const { viewport, turns } = viewportWithTurns();
    key(viewport, "keydown", "KeyE");
    viewport.tick(FRAME_SECONDS);
    viewport.tick(FRAME_SECONDS);
    expect(turns.filter((turn) => turn !== 0)).toHaveLength(2);
  });

  it("still move it for one frame when let go before a slow frame came", () => {
    const { viewport, turns } = viewportWithTurns();
    key(viewport, "keydown", "KeyE");
    key(viewport, "keyup", "KeyE");
    viewport.tick(FRAME_SECONDS);
    viewport.tick(FRAME_SECONDS);
    expect(turns.filter((turn) => turn !== 0)).toHaveLength(1);
  });
});

describe("keys that do something while held", () => {
  const HOLD = "AltLeft";

  function pageWithBoard(keysFrom?: Document) {
    const turns: number[] = [];
    const stage = { pan: () => {}, turn: (radians: number) => turns.push(radians), zoom: () => {}, dispose: () => {} } as unknown as BoardStage;
    const viewport = new BattleViewport(() => new NullEngine(), () => stage, keysFrom);
    const pressed = vi.fn(() => false);
    viewport.attach({ click: () => {}, key: pressed, holdable: [HOLD] });
    const panel = document.body.appendChild(document.createElement("button"));
    document.body.append(viewport.canvas);
    /** Presses or lets go of a key there, and says whether the browser may still act on it. */
    const send = (from: EventTarget, type: "keydown" | "keyup", code: string, altKey = false) => from.dispatchEvent(new KeyboardEvent(type, { code, altKey, bubbles: true, cancelable: true }));
    return { viewport, panel, send, pressed, turns };
  }

  it("are held from when they go down until they are let go, and the browser's own use of them is off", () => {
    const { viewport, send } = pageWithBoard();
    expect(viewport.isHeld(HOLD)).toBe(false);
    expect(send(viewport.canvas, "keydown", HOLD, true)).toBe(false);
    expect(viewport.isHeld(HOLD)).toBe(true);
    // With Alt, the camera's keys would go back a page or to the address bar.
    expect(send(viewport.canvas, "keydown", "ArrowLeft", true)).toBe(false);
    expect(send(viewport.canvas, "keyup", "ArrowLeft", true)).toBe(true);
    expect(send(viewport.canvas, "keyup", HOLD)).toBe(false);
    expect(viewport.isHeld(HOLD)).toBe(false);
    expect(send(viewport.canvas, "keydown", "ArrowLeft")).toBe(true);
  });

  it("leave keys nobody asked for to the browser", () => {
    const { viewport, send } = pageWithBoard();
    expect(send(viewport.canvas, "keydown", "AltRight", true)).toBe(true);
    expect(send(viewport.canvas, "keydown", "KeyF", true)).toBe(true);
    expect(viewport.isHeld("AltRight")).toBe(false);
  });

  it("are heard from the whole page where it is told to, as are the camera's, but a press on a panel's button stays the button's", () => {
    const { viewport, panel, send, pressed, turns } = pageWithBoard(document);
    send(panel, "keydown", HOLD, true);
    send(panel, "keydown", "KeyE", true);
    expect(viewport.isHeld(HOLD)).toBe(true);
    viewport.tick(FRAME_SECONDS);
    expect(turns.some((turn) => turn !== 0)).toBe(true);
    send(panel, "keydown", "Enter");
    expect(pressed).not.toHaveBeenCalled();
    send(viewport.canvas, "keydown", "Enter");
    expect(pressed).toHaveBeenCalledWith("Enter");
    viewport.dispose();
    send(panel, "keyup", HOLD);
    expect(viewport.isHeld(HOLD)).toBe(true);
  });

  it("are heard from the board alone unless told otherwise", () => {
    const { viewport, panel, send } = pageWithBoard();
    send(panel, "keydown", HOLD, true);
    expect(viewport.isHeld(HOLD)).toBe(false);
  });

  it("are let go when the window is left, and when the mouse shows that Alt is up though the page never heard so", () => {
    const { viewport, send } = pageWithBoard(document);
    send(document.body, "keydown", HOLD, true);
    window.dispatchEvent(new Event("blur"));
    expect(viewport.isHeld(HOLD)).toBe(false);
    send(document.body, "keydown", HOLD, true);
    send(document.body, "keydown", "KeyE", true);
    viewport.canvas.dispatchEvent(new PointerEvent("pointermove", { altKey: true }));
    expect(viewport.isHeld(HOLD)).toBe(true);
    viewport.canvas.dispatchEvent(new PointerEvent("pointermove", { altKey: false }));
    expect(viewport.isHeld(HOLD)).toBe(false);
    expect(viewport.isHeld("KeyE")).toBe(true);
  });
});
