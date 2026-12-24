// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { listenForClicks } from "../../../../src/presentation/dom/clicks.ts";

let element: HTMLElement;
let clicks: number;

beforeEach(() => {
  element = document.createElement("div");
  clicks = 0;
  listenForClicks(element, () => clicks++);
});

const send = (type: string, x: number, isPrimary = true) => element.dispatchEvent(Object.assign(new Event(type), { offsetX: x, offsetY: 0, isPrimary }));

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
});
