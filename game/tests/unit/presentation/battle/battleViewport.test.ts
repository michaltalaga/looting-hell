// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { BattleViewport } from "../../../../src/presentation/battle/battleViewport";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { stillCanvas } from "../../support/stillCanvas";
import "../../support/pageSizes";

const FRAME_SECONDS = 0.5;
const SEEN = { seenIn: pageView, drawOn: stillCanvas };
/** The boards of the test, which hear the keys of the whole page until they are gone. */
const boards: BattleViewport<BoardStage>[] = [];

afterEach(() => {
  for (const board of boards.splice(0)) board.dispose();
});

/** The board's part of the page, which has the keyboard, and the picture in it, which is clicked. */
function onPage(viewport: BattleViewport<BoardStage>): { readonly board: HTMLElement; readonly picture: HTMLElement } {
  const board = elementOf(viewport.piece);
  if (!boards.includes(viewport)) boards.push(viewport);
  if (!board.isConnected) document.body.append(board);
  return { board, picture: board.querySelector("canvas") as HTMLElement };
}

function viewportWithTurns(): { viewport: BattleViewport<BoardStage>; turns: number[] } {
  const turns: number[] = [];
  const stage = { pan: () => {}, turn: (radians: number) => turns.push(radians), zoom: () => {}, dispose: () => {} } as unknown as BoardStage;
  const viewport = new BattleViewport(SEEN, () => stage);
  return { viewport, turns };
}

const key = (viewport: BattleViewport<BoardStage>, type: "keydown" | "keyup", code: string) => onPage(viewport).board.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));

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

  function pageWithBoard(keysOnlyThere = false) {
    const turns: number[] = [];
    const stage = { pan: () => {}, turn: (radians: number) => turns.push(radians), zoom: () => {}, dispose: () => {} } as unknown as BoardStage;
    const viewport = new BattleViewport(SEEN, () => stage, { keysOnlyThere });
    const pressed = vi.fn(() => false);
    viewport.attach({ click: () => {}, key: pressed, holdable: [HOLD] });
    const panel = document.body.appendChild(document.createElement("button"));
    const { board, picture } = onPage(viewport);
    /** Presses or lets go of a key there, and says whether the browser may still act on it. */
    const send = (from: EventTarget, type: "keydown" | "keyup", code: string, altKey = false, ctrlKey = false) => from.dispatchEvent(new KeyboardEvent(type, { code, altKey, ctrlKey, bubbles: true, cancelable: true }));
    return { viewport, board, picture, panel, send, pressed, turns };
  }

  it("are held from when they go down until they are let go, and the browser's own use of them is off", () => {
    const { viewport, board, send } = pageWithBoard();
    expect(viewport.isHeld(HOLD)).toBe(false);
    expect(send(board, "keydown", HOLD, true)).toBe(false);
    expect(viewport.isHeld(HOLD)).toBe(true);
    // With Alt, the camera's keys would go back a page or to the address bar.
    expect(send(board, "keydown", "ArrowLeft", true)).toBe(false);
    expect(send(board, "keyup", "ArrowLeft", true)).toBe(true);
    expect(send(board, "keyup", HOLD)).toBe(false);
    expect(viewport.isHeld(HOLD)).toBe(false);
    expect(send(board, "keydown", "ArrowLeft")).toBe(true);
  });

  it("leave keys nobody asked for to the browser", () => {
    const { viewport, board, send } = pageWithBoard();
    expect(send(board, "keydown", "AltRight", true)).toBe(true);
    expect(send(board, "keydown", "KeyF", true)).toBe(true);
    expect(viewport.isHeld("AltRight")).toBe(false);
  });

  it("are heard from the whole page, as are the camera's, but a press on a panel's button stays the button's", () => {
    const { viewport, board, panel, send, pressed, turns } = pageWithBoard();
    send(panel, "keydown", HOLD, true);
    send(panel, "keydown", "KeyE", true);
    expect(viewport.isHeld(HOLD)).toBe(true);
    viewport.tick(FRAME_SECONDS);
    expect(turns.some((turn) => turn !== 0)).toBe(true);
    send(panel, "keydown", "Enter");
    expect(pressed).not.toHaveBeenCalled();
    send(board, "keydown", "Enter");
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
    const { viewport, board, send, pressed, turns } = pageWithBoard();
    expect(send(board, "keydown", "KeyE", false, true)).toBe(true);
    expect(pressed).toHaveBeenLastCalledWith({ code: "KeyE", shift: false, ctrl: true });
    viewport.tick(FRAME_SECONDS);
    expect(turns).toHaveLength(0);
    pressed.mockReturnValueOnce(true);
    expect(send(board, "keydown", "KeyE", false, true)).toBe(false);
    pressed.mockClear();
    send(board, "keydown", "KeyE", true, true);
    expect(pressed).not.toHaveBeenCalled();
  });

  it("are heard from the board alone where it is told to", () => {
    const { viewport, panel, send } = pageWithBoard(true);
    send(panel, "keydown", HOLD, true);
    expect(viewport.isHeld(HOLD)).toBe(false);
  });

  it("are let go when the window is left, and when the mouse shows that Alt is up though the page never heard so", () => {
    const { viewport, picture, send } = pageWithBoard();
    send(document.body, "keydown", HOLD, true);
    window.dispatchEvent(new Event("blur"));
    expect(viewport.isHeld(HOLD)).toBe(false);
    send(document.body, "keydown", HOLD, true);
    send(document.body, "keydown", "KeyE", true);
    picture.dispatchEvent(new PointerEvent("pointermove", { altKey: true, bubbles: true }));
    expect(viewport.isHeld(HOLD)).toBe(true);
    picture.dispatchEvent(new PointerEvent("pointermove", { altKey: false, bubbles: true }));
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
    const viewport = new BattleViewport(SEEN, () => stage);
    const [click, letGo] = [vi.fn(), vi.fn()];
    viewport.attach({ click, letGo, key: () => false, holdable: [] });
    const { picture } = onPage(viewport);
    const send = (type: string, x: number, y: number, button: number) => picture.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button, pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
    const drag = (button: number) => {
      send("pointerdown", 100, 100, button);
      send("pointermove", 160, 130, button);
      send("pointerup", 160, 130, button);
    };
    const putUp = () => {
      up = true;
    };
    return { viewport, picture, click, letGo, send, drag, putUp, look: () => sight };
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
    const { viewport, picture } = boardUnderMouse();
    const send = (type: string, more: PointerEventInit = {}) => {
      const event = new PointerEvent(type, { pointerType: "mouse", ...more });
      for (const [key, value] of [["offsetX", 70], ["offsetY", 40]] as const) Object.defineProperty(event, key, { value });
      picture.dispatchEvent(event);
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
    const { viewport, picture, drag, look } = boardUnderMouse();
    picture.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    expect(look()).toEqual(SIGHT);
    viewport.tick(FRAME_SECONDS);
    const nearer = look();
    expect(nearer.metresHigh).toBeLessThan(SIGHT.metresHigh);
    viewport.dispose();
    drag(LEFT);
    expect(look()).toEqual(nearer);
  });

  it("has the wheel climb a floor at each push with Ctrl held where the input has floors, and go nearer without", () => {
    const { viewport, picture, look } = boardUnderMouse();
    const climb = vi.fn();
    viewport.attach({ click: () => {}, key: () => false, holdable: [], climb });
    const wheel = (deltaY: number, ctrlKey = false) => {
      picture.dispatchEvent(new WheelEvent("wheel", { deltaY, ctrlKey, bubbles: true, cancelable: true }));
      viewport.tick(FRAME_SECONDS);
    };
    wheel(-100, true);
    wheel(250, true);
    expect(climb.mock.calls).toEqual([[-1], [1]]);
    expect(look()).toEqual(SIGHT);
    wheel(-100);
    expect(climb).toHaveBeenCalledTimes(2);
    expect(look().metresHigh).toBeLessThan(SIGHT.metresHigh);
  });

  it("goes as far with the wheel where it was turned before a stage's first frame, as after a change of look", () => {
    const [upAlready, putUpLater] = [boardUnderMouse(), boardUnderMouse(false)];
    for (const { picture } of [upAlready, putUpLater]) picture.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    putUpLater.viewport.tick(FRAME_SECONDS);
    putUpLater.putUp();
    for (const { viewport } of [upAlready, putUpLater]) viewport.tick(FRAME_SECONDS);
    expect(putUpLater.look()).toEqual(upAlready.look());
    expect(putUpLater.look()).not.toEqual(SIGHT);
  });
});
