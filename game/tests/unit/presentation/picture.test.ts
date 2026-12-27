import { describe, expect, it } from "vitest";
import { isColour, rgbOf } from "../../../src/presentation/picture";

describe("a colour written as #rrggbb", () => {
  it("is read as red, green and blue", () => {
    expect(rgbOf("#FF8000")).toEqual([255, 128, 0]);
    expect(rgbOf("#01020f")).toEqual([1, 2, 15]);
  });

  it("is told from anything else, which isn't read as one", () => {
    expect(["#c4180f", "#C4180F"].every(isColour)).toBe(true);
    for (const other of ["c4180f", "#c41", "#c4180g", "red", "", null, 7]) expect(isColour(other)).toBe(false);
    expect(() => rgbOf("red")).toThrow();
  });
});
