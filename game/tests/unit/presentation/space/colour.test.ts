import { describe, expect, it } from "vitest";
import { colourOf, WHITE } from "../../../../src/presentation/space/colour";

describe("a colour as the content writes it", () => {
  it("is so much red, green and blue, each from 0 to 1", () => {
    expect(colourOf("#ffffff")).toEqual(WHITE);
    const [red, green, blue] = colourOf("#ff0033");
    expect([red, green]).toEqual([1, 0]);
    expect(blue).toBeCloseTo(0.2);
  });
});
