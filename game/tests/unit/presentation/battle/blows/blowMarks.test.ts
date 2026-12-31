// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FighterShown } from "../../../../../src/application/view/battle/battlePicture";
import type { BattleMoment } from "../../../../../src/application/view/battle/battleToShow";
import type { BoardSeen } from "../../../../../src/presentation/battle/blows/blowMarks";
import { BlowMarks } from "../../../../../src/presentation/battle/blows/blowMarks";
import { BLOOD } from "../../../../../src/presentation/battle/fighterFigure";
import { PageBlows } from "../../../../../src/presentation/dom/battle/blows/pageBlows";
import { shownFighter } from "../../../support/battleShown";

const FRAME = 0.05;
/** The striker stands at the left of whoever they strike, and somebody else at their right. */
const LEFT = shownFighter("left", "south", { at: { x: 3, z: 5 } });
const HURT = shownFighter("hurt", "north", { at: { x: 5, z: 5 } });
const RIGHT = shownFighter("right", "south", { at: { x: 7, z: 5 } });
const PER_METRE = 100;

/** What was drawn last on any canvas: the words, how large, and the colours used. */
let words: { readonly text: string; readonly size: number }[];
let colours: Set<string>;
let page: PageBlows;
let marks: BlowMarks;

/** The board as seen from its side, a metre of it so many pixels. */
function boardWith(fighters: readonly FighterShown[], more: Partial<BoardSeen> & { readonly tall?: number } = {}): BoardSeen {
  const { tall = 103, ...rest } = more;
  return {
    width: 1000,
    height: 800,
    fighters,
    clear: () => ({ left: 0, top: 0, right: 1000, bottom: 800 }),
    spillsOf: () => BLOOD,
    stage: { screenSpots: (placed, _width, _height, part) => placed.map(({ id, at }) => ({ fighterId: id, x: at.x * PER_METRE, y: at.z * PER_METRE - (part === "head" ? tall : 0) })) },
    ...rest,
  };
}

/** What a blow that has just landed is announced as. */
function strike(wounds: number, { by = "left", at = "hurt", isCritical = false } = {}): BattleMoment {
  return { type: "blowLanded", attackerId: by, defenderId: at, wounds, isCritical };
}

const shown = () => [...page.element.querySelectorAll<HTMLCanvasElement>("canvas")];
const says = () => shown().map((canvas) => canvas.getAttribute("aria-label"));
/** Where the middle of the one mark is, on the page. */
function middle(): { readonly x: number; readonly y: number } {
  const [canvas] = shown() as [HTMLCanvasElement];
  const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/u.exec(canvas.style.transform) as unknown as [string, string, string];
  return { x: Number(x) + Number.parseFloat(canvas.style.width) / 2, y: Number(y) + Number.parseFloat(canvas.style.height) / 2 };
}
const sizeNow = () => (words.at(-1) as { readonly size: number }).size;
/** How large the number of a blow comes out, once it has landed. */
function sizeOf(events: readonly BattleMoment[], board = boardWith([LEFT, HURT, RIGHT])): number {
  for (const event of events) marks.hear(event);
  marks.frame(FRAME, board);
  return sizeNow();
}

beforeEach(() => {
  words = [];
  colours = new Set();
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function(this: HTMLCanvasElement) {
      const drawn: Record<string, unknown> = {
        fillText: (text: string) => words.push({ text, size: Number.parseFloat(/([\d.]+)px/u.exec(String(drawn["font"]))?.[1] ?? "") }),
        measureText: () => ({ actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 0 }),
        getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      };
      return new Proxy(drawn, {
        get: (target, key) => target[String(key)] ?? (() => undefined),
        set: (target, key, value) => {
          if (key === "fillStyle") colours.add(String(value));
          target[String(key)] = value;
          return true;
        },
      });
    } as unknown as HTMLCanvasElement["getContext"],
  );
  page = new PageBlows();
  marks = new BlowMarks(page);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("what blows came to, beside whoever was hit", () => {
  it("shows the wounds as the blow lands, and that it missed where it did none", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    marks.frame(FRAME, board);
    expect(shown()).toHaveLength(0);
    marks.hear(strike(7));
    marks.frame(FRAME, board);
    expect(says()).toEqual(["7 damage"]);
    expect(shown()[0]?.dataset["fighter"]).toBe("hurt");
    expect(words.at(-1)?.text).toBe("7");
    marks.hear(strike(0, { at: "right" }));
    marks.frame(FRAME, board);
    expect(says()).toEqual(["7 damage", "Miss"]);
    expect(words.at(-1)?.text).toBe("Miss");
    marks.hear(strike(1));
    marks.frame(FRAME, board);
    expect(says()).toContain("1 damage");
  });

  it("goes by itself after a moment, a miss first", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    marks.hear(strike(7));
    marks.hear(strike(0, { at: "right" }));
    marks.frame(FRAME, board);
    marks.frame(1.5, board);
    expect(says()).toEqual(["7 damage"]);
    marks.frame(1, board);
    expect(shown()).toHaveLength(0);
  });

  it("shows what bleeding takes too, and one number for whoever a blow has knocked into something", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    const lost = (fighterId: string, wounds: number, crashes: boolean): BattleMoment => ({ type: "hurt", fighterId, byId: "left", wounds, crashes });
    marks.hear(lost("hurt", 2, false));
    marks.frame(FRAME, board);
    expect(says()).toEqual(["2 damage"]);
    marks.frame(3, board);
    expect(shown()).toHaveLength(0);
    marks.hear(strike(6));
    marks.hear(lost("hurt", 5, true));
    marks.hear(lost("right", 5, true));
    marks.frame(FRAME, board);
    expect(says()).toEqual(["11 damage", "5 damage"]);
  });

  it("fades before it goes", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    marks.hear(strike(7));
    marks.frame(FRAME, board);
    const solid = () => Number(shown()[0]?.style.opacity);
    marks.frame(1, board);
    expect(solid()).toBe(1);
    marks.frame(0.9, board);
    expect(solid()).toBeGreaterThan(0);
    expect(solid()).toBeLessThan(1);
  });

  it("is larger the more wounds there are, larger still for a critical, and for a blow that fells", () => {
    const few = sizeOf([strike(2)]);
    const many = sizeOf([strike(9)]);
    expect(many).toBeGreaterThan(few);
    expect(sizeOf([strike(2, { isCritical: true })])).toBeGreaterThan(few);
    expect(sizeOf([strike(9), { type: "fighterDown", fighterId: "hurt", at: HURT.at }])).toBeGreaterThan(many);
    // Somebody else who falls is no matter of this blow's.
    expect(sizeOf([strike(9), { type: "fighterDown", fighterId: "right", at: HURT.at }])).toBe(many);
  });

  it("is as large as the fighters are seen, but never too small to be read or so large that it hides the board", () => {
    const wide = (tall: number) => {
      sizeOf([strike(4)], boardWith([LEFT, HURT, RIGHT], { tall }));
      return Number.parseFloat(shown()[0]?.style.width ?? "");
    };
    expect(wide(90)).toBeLessThan(wide(110));
    expect(wide(5)).toBe(wide(20));
    expect(wide(300)).toBe(wide(900));
  });

  it("stands at the side away from the striker, and gives away none who is out of sight", () => {
    const chest = HURT.at.x * PER_METRE;
    const seenFrom = (by: string, fighters: readonly FighterShown[]) => {
      marks.hear(strike(4, { by }));
      marks.frame(FRAME, boardWith(fighters));
      return middle().x - chest;
    };
    const everybody = [LEFT, HURT, RIGHT];
    expect(seenFrom("left", everybody)).toBeGreaterThan(0);
    expect(seenFrom("right", everybody)).toBeLessThan(0);
    expect(seenFrom("right", [LEFT, HURT])).toBe(seenFrom("left", [LEFT, HURT]));
  });

  it("goes along with whoever it is beside, and stays where they were last seen", () => {
    marks.hear(strike(4));
    marks.frame(FRAME, boardWith([LEFT, HURT]));
    const first = middle();
    marks.frame(FRAME, boardWith([LEFT, { ...HURT, at: { x: 6, z: 5 } }]));
    expect(middle().x - first.x).toBeCloseTo(PER_METRE);
    marks.frame(FRAME, boardWith([LEFT]));
    expect(middle().x - first.x).toBeCloseTo(PER_METRE);
  });

  it("is brought in from under what lies over the board", () => {
    marks.hear(strike(4));
    marks.frame(FRAME, boardWith([LEFT, HURT]));
    const free = middle();
    marks.frame(FRAME, boardWith([LEFT, HURT], { clear: () => ({ left: 0, top: 0, right: 510, bottom: 800 }) }));
    expect(middle().x).toBeLessThan(free.x);
  });

  it("makes way for the next blow at the same fighter", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    marks.hear(strike(4));
    marks.frame(FRAME, board);
    marks.hear(strike(6));
    marks.frame(FRAME, board);
    expect(says()).toEqual(["6 damage"]);
  });

  it("shows nothing beside one whom the player doesn't see", () => {
    marks.hear(strike(4));
    marks.frame(FRAME, boardWith([LEFT]));
    expect(shown()).toHaveLength(0);
    marks.frame(FRAME, boardWith([LEFT, HURT]));
    expect(shown()).toHaveLength(0);
  });

  it("is gone once the battle has gone back, or is drawn another way", () => {
    const board = boardWith([LEFT, HURT, RIGHT]);
    marks.hear(strike(4));
    marks.frame(FRAME, board);
    marks.hear(strike(5, { at: "right" }));
    marks.hear({ type: "wentBack" } as BattleMoment);
    expect(shown()).toHaveLength(0);
    marks.frame(FRAME, board);
    expect(shown()).toHaveLength(0);
    marks.hear(strike(4));
    marks.frame(FRAME, board);
    marks.drawIn(2);
    expect(shown()).toHaveLength(0);
  });

  it("is painted in what comes out of whoever was hit", () => {
    const painted = (spills: BoardSeen["spillsOf"]) => {
      colours.clear();
      sizeOf([strike(4)], boardWith([LEFT, HURT], { spillsOf: spills }));
      return [...colours].filter((colour) => colour.startsWith("rgb"));
    };
    const blood = painted(() => BLOOD);
    const bone = painted(() => ({ colour: "#c9bb97", wet: false }));
    expect(blood.length).toBeGreaterThan(0);
    expect(bone.filter((colour) => blood.includes(colour))).toEqual([]);
  });
});

describe("in pixel art", () => {
  it("is drawn in the board's own squares, and lies on them", () => {
    marks.drawIn(3);
    marks.hear(strike(4));
    marks.frame(FRAME, boardWith([LEFT, { ...HURT, at: { x: 5.013, z: 5.007 } }]));
    const [canvas] = shown() as [HTMLCanvasElement];
    expect(Number.parseFloat(canvas.style.width)).toBe(canvas.width * 3);
    expect(Number.parseFloat(canvas.style.height)).toBe(canvas.height * 3);
    for (const place of /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/u.exec(canvas.style.transform)?.slice(1) ?? []) expect(Math.abs(Number(place) % 3)).toBe(0);
  });

  it("has letters of enough squares to be read, however far off the fighters are", () => {
    const board = boardWith([LEFT, HURT], { tall: 20 });
    const wide = (squares: number | undefined) => {
      marks.drawIn(squares);
      marks.hear(strike(0));
      marks.frame(FRAME, board);
      return Number.parseFloat(shown()[0]?.style.width ?? "");
    };
    expect(wide(3)).toBeGreaterThan(wide(2));
    expect(wide(2)).toBeGreaterThan(wide(undefined));
  });
});

it("says what it says where nothing can be drawn", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  marks.hear(strike(4));
  marks.frame(FRAME, boardWith([LEFT, HURT]));
  expect(says()).toEqual(["4 damage"]);
});
