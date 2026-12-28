import { describe, expect, it } from "vitest";
import { tightRound } from "../../../../src/presentation/battle/babylon/onBody/strap";

const spot = (along: number, before: number) => ({ along, before });

describe("a line pulled tight", () => {
  it("goes round the outermost spots alone, once each, counter-clockwise", () => {
    const [near, right, far, left] = [spot(0, 0), spot(4, 0), spot(4, 3), spot(0, 3)];
    const inside = [spot(1, 1), spot(2, 0), spot(3, 2), spot(4, 1)];
    expect(tightRound([far, ...inside, near, left, right, near])).toEqual([near, right, far, left]);
  });

  it("lies over a hollow, never in it", () => {
    const hollow = spot(2, -1);
    const round = tightRound([spot(0, 0), spot(1, -3), hollow, spot(3, -3), spot(4, 0)]);
    expect(round).not.toContainEqual(hollow);
    expect(round).toHaveLength(4);
  });
});
