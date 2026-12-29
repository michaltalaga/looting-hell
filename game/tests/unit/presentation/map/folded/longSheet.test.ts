// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LongSheet } from "../../../../../src/presentation/dom/map/folded/longSheet";
import type { Frames } from "../../../../../src/presentation/dom/map/frames";
import { Hurry } from "../../../../../src/presentation/dom/map/hurry";

const ROOM = 200;
/** A sheet longer than there is room for, and what is new on it, near its foot. */
const LONG = { foot: 500, begins: 420 } as const;
const SHORT = { foot: 100, begins: 0 } as const;

let hears: HTMLElement;
let sheet: HTMLElement;
let isStill: boolean;
let waiting: ((now: number) => void)[];
let now: number;
const frames: Frames = { nextFrame: (callback) => waiting.push(callback), pace: (apart) => [apart], isStill: () => isStill };
const settle = () => {
  for (let frame = 0; frame < 200 && waiting.length > 0; frame += 1) {
    now += 50;
    for (const callback of waiting.splice(0)) callback(now);
  }
};
const laid = (moved = 0, point = 1) => new LongSheet({ hears, sheet, table: hears.firstElementChild as HTMLElement }, point, frames, moved);
/** How far up it lies. */
const up = () => -Number.parseFloat(sheet.style.translate.split(" ")[1] ?? "0") + 0;
const wheel = (deltaY: number, deltaMode: number = WheelEvent.DOM_DELTA_PIXEL) => {
  const event = new WheelEvent("wheel", { deltaY, deltaMode, bubbles: true, cancelable: true });
  sheet.dispatchEvent(event);
  settle();
  return event;
};
const pointer = (type: string, clientY: number, buttons = 1) => sheet.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientY, buttons })));

beforeEach(() => {
  [isStill, waiting, now] = [false, [], 0];
  document.body.innerHTML = "<section><div><article><button>Dis</button></article></div></section>";
  [hears, sheet] = [document.querySelector("section"), document.querySelector("article")] as [HTMLElement, HTMLElement];
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(ROOM);
});
afterEach(() => vi.restoreAllMocks());

describe("a sheet that may be longer than there is room for", () => {
  it("lies in the middle of its room while it is short, and with its foot in sight once it is long", () => {
    laid().lies(SHORT);
    expect(up()).toBe((SHORT.foot - ROOM) / 2);
    laid().lies(LONG);
    expect(up()).toBe(LONG.foot - ROOM);
  });

  it("goes no further up than where what is new on it begins", () => {
    laid().lies({ ...LONG, begins: 150 });
    expect(up()).toBe(150);
  });

  it("is moved by the wheel, by pixels or by lines, but not past either end", () => {
    const long = laid();
    long.lies(LONG);
    expect(wheel(-100).defaultPrevented).toBe(true);
    expect(up()).toBe(200);
    wheel(-2, WheelEvent.DOM_DELTA_LINE);
    expect(up()).toBeLessThan(200);
    wheel(-5000);
    expect(up()).toBe(0);
    wheel(9000);
    expect(up()).toBe(LONG.foot - ROOM);
    expect(long.moved).toBe(0);
  });

  it("leaves the wheel to the page where there is room for all of it", () => {
    laid().lies(SHORT);
    expect(wheel(50).defaultPrevented).toBe(false);
    expect(up()).toBe((SHORT.foot - ROOM) / 2);
  });

  it("goes with a drag, which clicks nothing, while a hand that hardly moves still clicks", () => {
    const clicked = vi.fn();
    sheet.addEventListener("click", clicked);
    laid().lies(LONG);
    for (const [type, y] of [["pointerdown", 100], ["pointermove", 160], ["pointermove", 200], ["pointerup", 200]] as const) pointer(type, y);
    sheet.click();
    settle();
    expect(up()).toBe(200);
    expect(clicked).not.toHaveBeenCalled();
    for (const [type, y] of [["pointerdown", 100], ["pointermove", 102], ["pointerup", 102]] as const) pointer(type, y);
    sheet.click();
    settle();
    expect(up()).toBe(200);
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("lies where the player had moved the one before it, and only on whole points of the look", () => {
    laid(-101).lies(LONG);
    expect(up()).toBe(199);
    laid(-101, 2).lies(LONG);
    expect(up() % 2).toBe(0);
  });

  it("goes back by itself to where it lies, at once for whoever is in a hurry", async () => {
    const long = laid(-100);
    long.lies(LONG);
    const isBack = long.back(new Hurry(hears));
    settle();
    await isBack;
    expect(up()).toBe(LONG.foot - ROOM);

    const next = laid(-100);
    next.lies(LONG);
    const hurry = new Hurry(hears);
    const isThere = next.back(hurry);
    hears.click();
    await isThere;
    expect(up()).toBe(LONG.foot - ROOM);
  });

  it("goes over from lying one way to lying another", () => {
    const long = laid();
    long.goesOver(SHORT, LONG, 0);
    expect(up()).toBe((SHORT.foot - ROOM) / 2);
    long.goesOver(SHORT, LONG, 1);
    expect(up()).toBe(LONG.foot - ROOM);
  });

  it("moves at once for whoever wants nothing to glide", () => {
    isStill = true;
    laid().lies(LONG);
    sheet.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    expect(waiting).toEqual([]);
    expect(up()).toBe(200);
  });
});
