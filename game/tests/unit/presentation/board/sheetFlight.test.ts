// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { SheetSight } from "../../../../src/presentation/board/missionBoardView";
import type { Corners } from "../../../../src/presentation/space/perspective";
import type { Spot } from "../../../../src/presentation/space/spot";
import { SheetFlight } from "../../../../src/presentation/dom/board/sheetFlight";

const SIZE = { wide: 200, high: 300 };
/** How the page's style sheet hangs the sheet: turned a quarter, so that its corners are easy to tell, and 10 pixels lower. */
const HANG = "matrix(0, 1, -1, 0, 0, 10)";
/** Where the page shows the view and the middle of the sheet in it, once hung. */
const VIEW = { left: 50, top: 20 };
const MIDDLE = { x: 600, y: 400 };
/** The sheet's own corners as it hangs there: its top looks to the right. */
const READ: Corners = [{ x: 750, y: 300 }, { x: 750, y: 500 }, { x: 450, y: 500 }, { x: 450, y: 300 }];
/** The same sheet nailed to a board seen from its side: its right edge is further off, so shorter. */
const NOW: Corners = [{ x: 100, y: 100 }, { x: 130, y: 105 }, { x: 131, y: 140 }, { x: 99, y: 150 }];

/** It from close by, a little off the place it is read in. */
const NAILED: SheetSight = { now: NOW, close: [{ x: 740, y: 310 }, { x: 740, y: 490 }, { x: 460, y: 490 }, { x: 460, y: 310 }] };

let view: HTMLElement;
let sheet: HTMLElement;
let middle: Spot;
let flight: SheetFlight;

beforeEach(() => {
  document.head.innerHTML = `<style>.sheet { width: ${SIZE.wide}px; height: ${SIZE.high}px; transform: ${HANG}; }</style>`;
  document.body.innerHTML = '<main><div class="sheet"></div></main>';
  view = document.querySelector("main") as HTMLElement;
  sheet = document.querySelector(".sheet") as HTMLElement;
  middle = MIDDLE;
  view.getBoundingClientRect = () => new DOMRect(VIEW.left, VIEW.top, 1200, 800);
  sheet.getBoundingClientRect = () => new DOMRect(VIEW.left + middle.x - SIZE.high / 2, VIEW.top + middle.y - SIZE.wide / 2, SIZE.high, SIZE.wide);
  flight = new SheetFlight(view, [sheet]);
});

/** Where the sheet's corners are shown in the view, as the browser would work it out. */
function shownAt(): readonly Spot[] {
  const m = /^matrix3d\((.+)\)$/.exec(sheet.style.transform)?.[1]?.split(",").map(Number);
  if (!m) throw new Error("The sheet lies where the page has it");
  const at = (index: number) => m[index] ?? Number.NaN;
  // Its own corner before it was hung, which is where the matrix counts from.
  const origin = { x: middle.x - SIZE.wide / 2, y: middle.y - 10 - SIZE.high / 2 };
  return [[0, 0], [SIZE.wide, 0], [SIZE.wide, SIZE.high], [0, SIZE.high]].map(([x = 0, y = 0]) => {
    const away = at(3) * x + at(7) * y + at(15);
    return { x: origin.x + (at(0) * x + at(4) * y + at(12)) / away, y: origin.y + (at(1) * x + at(5) * y + at(13)) / away };
  });
}

/** As near as the page keeps the numbers of a matrix. */
function expectAt(corners: Corners): void {
  shownAt().forEach(({ x, y }, index) => {
    expect(x).toBeCloseTo(corners[index]?.x ?? Number.NaN, 2);
    expect(y).toBeCloseTo(corners[index]?.y ?? Number.NaN, 2);
  });
}

const seen = () => Number(sheet.style.opacity);

describe("the sheets on the way between a scene's board and where they are read", () => {
  it("fade in right over those nailed to the board, and hide them before leaving the board", () => {
    expect(flight.follow([NAILED], 0)).toBe(false);
    expect(seen()).toBe(0);
    expect(flight.follow([NAILED], 0.15)).toBe(false);
    expect(seen()).toBeGreaterThan(0);
    expect(seen()).toBeLessThan(1);
    expectAt(NOW);
    expect(flight.follow([NAILED], 0.28)).toBe(true);
    expect(seen()).toBe(1);
    expectAt(NOW);
  });

  it("slide over the board to where they are read as it comes close, and then lie as the page has them", () => {
    flight.follow([NAILED], 0.99999);
    // The place they are read in is a little larger than the sheet nailed there, and as much so on the board seen from far off.
    const [first, second, third] = shownAt();
    expect(first?.y).toBeLessThan(NOW[0].y);
    expect(second?.x).toBeGreaterThan(NOW[1].x);
    expect(third?.y).toBeGreaterThan(NOW[2].y);
    expect(Math.hypot((first?.x ?? 0) - NOW[0].x, (first?.y ?? 0) - NOW[0].y)).toBeLessThan(5);
    flight.follow([{ now: NAILED.close, close: NAILED.close }], 0.99999);
    expectAt(READ);
    expect(flight.follow([NAILED], 1)).toBe(true);
    // Still seen, whatever the page's style does until it says they are read.
    expect(sheet.style.transform).toBe("");
    expect(sheet.style.opacity).toBe("1");
  });

  it("appear where they are read when there are none to follow", () => {
    flight.follow([{ ...NAILED, now: null }], 0.5);
    expect(seen()).toBe(0);
    flight.follow([], 0.95);
    expect(seen()).toBeGreaterThan(0);
    expect(sheet.style.transform).toBe("");
  });

  it("go back from where they lay, though the page has scrolled since", () => {
    flight.follow([NAILED], 1);
    flight.keepPlaces();
    middle = { x: MIDDLE.x, y: MIDDLE.y + 500 };
    flight.follow([{ now: NAILED.close, close: NAILED.close }], 0.99999);
    expectAt(READ);
    flight.follow([NAILED], 0.25);
    expectAt(NOW);
  });
});
