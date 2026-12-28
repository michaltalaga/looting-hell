import { describe, expect, it } from "vitest";
import { broughtInto } from "../../../../../src/presentation/battle/blows/blowPlace";

const CLEAR = { left: 100, top: 50, right: 900, bottom: 600 };
/** A box up and to the right of the spot it belongs to. */
const BOX = { left: 10, top: -120, right: 110, bottom: -20 };

describe("a mark beside a spot of the board", () => {
  it("stays where it is while all of it is in the clear part of the picture", () => {
    expect(broughtInto(CLEAR, { x: 500, y: 300 }, BOX)).toEqual({ x: 0, y: 0 });
  });

  it("is moved no further than it takes to be in sight", () => {
    expect(broughtInto(CLEAR, { x: 850, y: 300 }, BOX)).toEqual({ x: -60, y: 0 });
    expect(broughtInto(CLEAR, { x: 500, y: 100 }, BOX)).toEqual({ x: 0, y: 70 });
    expect(broughtInto(CLEAR, { x: 105, y: 300 }, { ...BOX, left: -110, right: -10 })).toEqual({ x: 105, y: 0 });
  });

  it("goes out of sight with a spot that is out of sight itself", () => {
    for (const spot of [{ x: 950, y: 300 }, { x: 50, y: 300 }, { x: 500, y: 20 }, { x: 500, y: 700 }]) expect(broughtInto(CLEAR, spot, BOX)).toEqual({ x: 0, y: 0 });
  });
});
