import { describe, expect, it } from "vitest";
import { WATER_LEVEL } from "../../../../src/presentation/camp/babylon/campStream";
import { landOf } from "../../../../src/presentation/camp/babylon/pixelRoadGround";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";

describe("the pixel camp's land", () => {
  const plan = layRoad([{ id: "smithy", heals: false }, { id: "healer", heals: true }]);
  const { from, apart, columns, heights } = landOf(plan);

  it("has shadows fall on the stream's water, not on its bed below", () => {
    const beds = [...heights.keys()].filter((index) => plan.heightAt({ x: from.x + (index % columns) * apart, z: from.z + Math.floor(index / columns) * apart }) < WATER_LEVEL);
    expect(beds.length).toBeGreaterThan(0);
    for (const index of beds) expect(heights[index]).toBeCloseTo(WATER_LEVEL, 4);
  });

  it("knows how high the ground lies from the band's place to past the gate, for shadows to fall on", () => {
    const rows = heights.length / columns;
    expect(Number.isInteger(rows)).toBe(true);
    for (const [column, row] of [[0, 0], [30, 20], [40, 60], [columns - 1, rows - 1]] as const) expect(heights[row * columns + column]).toBeCloseTo(plan.heightAt({ x: from.x + column * apart, z: from.z + row * apart }), 4);
    expect(from.z + (rows - 1) * apart).toBeGreaterThan(plan.gate.z);
    for (const { x } of plan.plots) expect(x > from.x && x < from.x + (columns - 1) * apart).toBe(true);
  });
});
