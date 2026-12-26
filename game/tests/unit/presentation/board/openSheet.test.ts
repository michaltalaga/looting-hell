// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import type { Point } from "../../../../src/presentation/dom/board/missionBoardView";
import { OpenSheet } from "../../../../src/presentation/dom/board/openSheet";
import type { SheetPlace } from "../../../../src/presentation/dom/board/openSheet";

let board: HTMLElement;
let sheets: OpenSheet;
let places: readonly SheetPlace[];
let beside: Mock<(at: Point) => void>;

function placeOn(parent: HTMLElement): SheetPlace {
  const place = document.createElement("div");
  const button = document.createElement("button");
  const details = document.createElement("section");
  place.append(button, details);
  parent.append(place);
  return { place, button, details };
}

/** Which places lie open, told in every way there is: how they are drawn, what can be reached, and what is read out. */
function open(): readonly number[] {
  const drawn = places.flatMap(({ place }, index) => (place.classList.contains("open") ? [index] : []));
  expect(places.flatMap(({ details }, index) => (details.inert ? [] : [index]))).toEqual(drawn);
  expect(places.flatMap(({ button }, index) => (button.getAttribute("aria-expanded") === "true" ? [index] : []))).toEqual(drawn);
  return drawn;
}

describe("a mission's details, under its sheet", () => {
  beforeEach(() => {
    board = document.createElement("main");
    document.body.replaceChildren(board);
    sheets = new OpenSheet();
    places = [placeOn(board), placeOn(board)];
    for (const place of places) sheets.add(place);
    beside = vi.fn();
    sheets.closeFrom(board, beside);
  });

  it("slide out at a click on the sheet, one mission's at a time, and back at another", () => {
    expect(open()).toEqual([]);
    places[0]?.button.click();
    expect(open()).toEqual([0]);
    places[1]?.button.click();
    expect(open()).toEqual([1]);
    places[1]?.button.click();
    expect(open()).toEqual([]);
  });

  it("stay while the player clicks in them, and go at a click beside them", () => {
    places[0]?.button.click();
    places[0]?.details.click();
    expect(open()).toEqual([0]);
    places[1]?.place.click();
    expect(open()).toEqual([]);
    places[0]?.button.click();
    board.click();
    expect(open()).toEqual([]);
    places[0]?.button.click();
    sheets.close();
    expect(open()).toEqual([]);
  });

  it("are what a click beside them is for while any lie open; the next one is told of, with where it was, but not one on a button", () => {
    const back = document.createElement("button");
    board.append(back);
    const click = () => board.dispatchEvent(new MouseEvent("click", { clientX: 30, clientY: 40, bubbles: true }));
    places[0]?.button.click();
    click();
    expect(open()).toEqual([]);
    expect(beside).not.toHaveBeenCalled();
    click();
    expect(beside).toHaveBeenCalledExactlyOnceWith({ x: 30, y: 40 });
    back.click();
    places[1]?.button.click();
    places[1]?.details.click();
    expect(beside).toHaveBeenCalledOnce();
  });

  it("go at Escape before that means anything else, and leave the keyboard on their sheet", () => {
    const leave = vi.fn();
    document.body.addEventListener("keydown", leave, { once: true });
    const press = (key: string) => places[0]?.details.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    places[0]?.button.click();
    press("Escape");
    expect(open()).toEqual([]);
    expect(document.activeElement).toBe(places[0]?.button);
    expect(leave).not.toHaveBeenCalled();
    press("Escape");
    expect(leave).toHaveBeenCalledOnce();
  });
});
