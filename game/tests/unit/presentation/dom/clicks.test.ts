// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { listenForClicks, RIGHT_BUTTON } from "../../../../src/presentation/dom/clicks.ts";

let element: HTMLElement;
let clicks: number;

beforeEach(() => {
  element = document.createElement("div");
  clicks = 0;
  listenForClicks(element, () => clicks++);
});

const send = (type: string, x: number, isPrimary = true, button = 0) => element.dispatchEvent(Object.assign(new Event(type), { offsetX: x, offsetY: 0, isPrimary, button }));

describe("clicks on something that is also dragged", () => {
  it("counts a press let go where it began, or nearly", () => {
    send("pointerdown", 10);
    send("pointerup", 13);
    expect(clicks).toBe(1);
  });

  it("doesn't count a drag, nor letting go of a press that began elsewhere", () => {
    send("pointerdown", 10);
    send("pointerup", 60);
    send("pointerup", 60);
    expect(clicks).toBe(0);
  });

  it("doesn't count a second finger", () => {
    send("pointerdown", 10);
    send("pointerdown", 40, false);
    send("pointerup", 40, false);
    expect(clicks).toBe(0);
  });

  it("counts another button's alone where that is asked for", () => {
    let others = 0;
    listenForClicks(element, () => others++, RIGHT_BUTTON);
    send("pointerdown", 10, true, RIGHT_BUTTON);
    send("pointerup", 12, true, RIGHT_BUTTON);
    expect([clicks, others]).toEqual([0, 1]);
    send("pointerdown", 10, true, RIGHT_BUTTON);
    send("pointerup", 60, true, RIGHT_BUTTON);
    send("pointerdown", 10);
    send("pointerup", 10);
    expect([clicks, others]).toEqual([1, 1]);
  });

  it("doesn't count the buttons that look round", () => {
    for (const button of [1, 2]) {
      send("pointerdown", 10, true, button);
      send("pointerup", 10, true, button);
    }
    expect(clicks).toBe(0);
  });
});
