// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it, vi } from "vitest";
import { BattleViewport } from "../../../../src/presentation/battle/battleViewport";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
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
    const send = (from: EventTarget, type: "keydown" | "keyup", code: string, altKey = false, ctrlKey = false) => from.dispatchEvent(new KeyboardEvent(type, { code, altKey, ctrlKey, bubbles: true, cancelable: true }));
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
    expect(pressed).toHaveBeenLastCalledWith({ code: "Enter", shift: false, ctrl: false });
    // Nothing on the page has the keys, as after a click on a button that is gone since.
    send(document.body, "keydown", "Enter");
    expect(pressed).toHaveBeenCalledTimes(2);
    send(panel, "keydown", "Escape");
    expect(pressed, "no button has a use for that one").toHaveBeenLastCalledWith({ code: "Escape", shift: false, ctrl: false });
    pressed.mockClear();
    viewport.dispose();
    send(panel, "keyup", HOLD);
    expect(viewport.isHeld(HOLD)).toBe(true);
    send(document.body, "keydown", "Enter");
    expect(pressed).not.toHaveBeenCalled();
  });

  it("are told apart from those pressed with Ctrl, the camera's too, which stay the browser's unless they are used, and from the letters AltGr types", () => {
    const { viewport, send, pressed, turns } = pageWithBoard();
    expect(send(viewport.canvas, "keydown", "KeyE", false, true)).toBe(true);
    expect(pressed).toHaveBeenLastCalledWith({ code: "KeyE", shift: false, ctrl: true });
    viewport.tick(FRAME_SECONDS);
    expect(turns).toHaveLength(0);
    pressed.mockReturnValueOnce(true);
    expect(send(viewport.canvas, "keydown", "KeyE", false, true)).toBe(false);
    pressed.mockClear();
    send(viewport.canvas, "keydown", "KeyE", true, true);
    expect(pressed).not.toHaveBeenCalled();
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

describe("the mouse over the board", () => {
  const [LEFT, MIDDLE, RIGHT] = [0, 1, 2];
  const SIGHT: Sight = { aim: { x: 5, z: 5 }, yaw: 0, pitch: 0.8, metresHigh: 10 };

  /** A board, or a stage put up a moment ago that has none to look at before `putUp`. */
  function boardUnderMouse(isUp = true) {
    let sight = SIGHT;
    let up = isUp;
    const stage = {
      get sight() {
        return up ? sight : null;
      },
      lookFrom: (to: Sight) => {
        sight = to;
      },
      groundAt: () => null,
      groundPoint: () => null,
      zoom: (steps: number) => {
        if (up) sight = { ...sight, metresHigh: sight.metresHigh * Math.exp(-steps) };
      },
      dispose: () => {},
    } as unknown as BoardStage;
    const viewport = new BattleViewport(() => new NullEngine(), () => stage);
    const [click, letGo] = [vi.fn(), vi.fn()];
    viewport.attach({ click, letGo, key: () => false, holdable: [] });
    document.body.append(viewport.canvas);
    const send = (type: string, x: number, y: number, button: number) => viewport.canvas.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button, pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
    const drag = (button: number) => {
      send("pointerdown", 100, 100, button);
      send("pointermove", 160, 130, button);
      send("pointerup", 160, 130, button);
    };
    const putUp = () => {
      up = true;
    };
    return { viewport, click, letGo, send, drag, putUp, look: () => sight };
  }

  it("moves the board with the left button and turns it with the others, as in the camp", () => {
    const { drag, look } = boardUnderMouse();
    drag(LEFT);
    const moved = look();
    expect(moved.aim).not.toEqual(SIGHT.aim);
    expect(moved).toMatchObject({ yaw: SIGHT.yaw, pitch: SIGHT.pitch });
    for (const button of [MIDDLE, RIGHT]) {
      const before = look();
      drag(button);
      expect(look().aim).toEqual(before.aim);
      expect(look().yaw).toBeGreaterThan(before.yaw);
      expect(look().pitch).toBeGreaterThan(before.pitch);
    }
  });

  it("clicks with the left button alone, so that no order is given by one that turns the board, and lets go with the right one where that turns nothing", () => {
    const { click, letGo, send, drag } = boardUnderMouse();
    const press = (button: number) => {
      send("pointerdown", 100, 100, button);
      send("pointerup", 100, 100, button);
    };
    press(MIDDLE);
    drag(RIGHT);
    expect(letGo).not.toHaveBeenCalled();
    press(RIGHT);
    expect(letGo).toHaveBeenCalledOnce();
    expect(click).not.toHaveBeenCalled();
    press(LEFT);
    expect(click).toHaveBeenCalledOnce();
    expect(letGo).toHaveBeenCalledOnce();
  });

  it("points at a spot while it rests there, not as it drags, and a finger points at nothing", () => {
    const { viewport } = boardUnderMouse();
    const send = (type: string, more: PointerEventInit = {}) => {
      const event = new PointerEvent(type, { pointerType: "mouse", ...more });
      for (const [key, value] of [["offsetX", 70], ["offsetY", 40]] as const) Object.defineProperty(event, key, { value });
      viewport.canvas.dispatchEvent(event);
    };
    const rests = { x: 70, y: 40 };
    expect(viewport.pointedAt).toBeNull();
    send("pointermove");
    expect(viewport.pointedAt).toEqual(rests);
    send("pointermove", { buttons: 1 });
    expect(viewport.pointedAt).toBeNull();
    send("pointerup");
    expect(viewport.pointedAt).toEqual(rests);
    send("pointerleave");
    expect(viewport.pointedAt).toBeNull();
    for (const type of ["pointermove", "pointerup"]) send(type, { pointerType: "touch" });
    expect(viewport.pointedAt).toBeNull();
  });

  it("goes nearer with the wheel over the next frames, and hears nothing once the board is gone", () => {
    const { viewport, drag, look } = boardUnderMouse();
    viewport.canvas.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, cancelable: true }));
    expect(look()).toEqual(SIGHT);
    viewport.tick(FRAME_SECONDS);
    const nearer = look();
    expect(nearer.metresHigh).toBeLessThan(SIGHT.metresHigh);
    viewport.dispose();
    drag(LEFT);
    expect(look()).toEqual(nearer);
  });

  it("has the wheel climb where the input does, and goes nearer with Ctrl held then, which it tells of", () => {
    const { viewport, look } = boardUnderMouse();
    const [climb, nears] = [vi.fn(), vi.fn()];
    viewport.attach({ click: () => {}, key: () => false, holdable: [], climb, nears });
    const wheel = (ctrlKey: boolean) => {
      viewport.canvas.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, ctrlKey, cancelable: true }));
      viewport.tick(FRAME_SECONDS);
    };
    wheel(false);
    expect(climb.mock.calls).toEqual([[1]]);
    expect(nears).not.toHaveBeenCalled();
    expect(look()).toEqual(SIGHT);
    wheel(true);
    expect(climb).toHaveBeenCalledOnce();
    expect(nears).toHaveBeenCalledOnce();
    expect(look().metresHigh).toBeLessThan(SIGHT.metresHigh);
  });

  it("goes as far with the wheel where it was turned before a stage's first frame, as after a change of look", () => {
    const [upAlready, putUpLater] = [boardUnderMouse(), boardUnderMouse(false)];
    for (const { viewport } of [upAlready, putUpLater]) viewport.canvas.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, cancelable: true }));
    putUpLater.viewport.tick(FRAME_SECONDS);
    putUpLater.putUp();
    for (const { viewport } of [upAlready, putUpLater]) viewport.tick(FRAME_SECONDS);
    expect(putUpLater.look()).toEqual(upAlready.look());
    expect(putUpLater.look()).not.toEqual(SIGHT);
  });
});
