import { describe, expect, it } from "vitest";
import { atOneSize } from "../../../../src/presentation/camp/atOneSize";
import type { SharedPlace } from "../../../../src/presentation/camp/atOneSize";
import { groupPortraits, metreIn } from "../../../../src/presentation/camp/groupPortrait";
import { sitters } from "./sitters";

const LAPTOP: SharedPlace = { wide: 1300, high: 300, between: 24, least: 236 };
const LARGEST = 320;
/** Sizes nearer than this, in pixels to a metre, look alike. */
const ALIKE = 1;

const bandsOf = (...counts: readonly number[]) => counts.map((count) => groupPortraits(sitters(count)));
const placed = (counts: readonly number[], place = LAPTOP) => atOneSize(bandsOf(...counts), place, LARGEST);
const sum = (numbers: readonly number[]) => numbers.reduce((total, number) => total + number, 0);

describe("bands at one size", () => {
  it.each([[[8, 6]], [[20, 6]], [[1, 20]], [[1, 0, 6]], [[12, 6, 6, 1, 6]], [[12, 6, 6, 1, 6, 6, 12, 1]]])("has room for everybody in bands of %j", (counts) => {
    const { metre, columns, portraits } = placed(counts);
    expect(metre).toBeGreaterThan(0);
    expect(portraits.map(({ stands }) => stands.length)).toEqual(counts);
    portraits.forEach((portrait, index) => expect(metreIn(portrait, columns[index % columns.length]!, LAPTOP.high)).toBeGreaterThanOrEqual(metre));
    expect(sum(columns) + LAPTOP.between * (columns.length - 1)).toBeLessThanOrEqual(LAPTOP.wide);
    for (const column of columns) expect(column).toBeGreaterThanOrEqual(LAPTOP.least);
  });

  it("gives a larger band more room, not smaller people", () => {
    const [crowd, few] = placed([20, 3]).columns;
    expect(crowd).toBeGreaterThan(few!);
  });

  it("is as large as the band hardest to fit lets it be", () => {
    const alone = placed([20], { ...LAPTOP, wide: 700 }).metre;
    expect(placed([20, 1], { ...LAPTOP, wide: 700 + LAPTOP.between + LAPTOP.least }).metre).toBeCloseTo(alone, -Math.log10(ALIKE));
  });

  it("stands few bands near one another in the middle of a wide window", () => {
    const { columns } = placed([1, 1], { ...LAPTOP, wide: 3000 });
    expect(sum(columns)).toBeLessThan(3000 / 2);
  });

  it("puts more bands than have room side by side in lines, those in one column alike wide", () => {
    expect(placed([6, 6, 6, 6, 6, 6, 6, 6]).columns).toHaveLength(5);
    expect(placed([8, 6], { ...LAPTOP, wide: 360 }).columns).toHaveLength(1);
  });

  it("draws nobody larger than their pictures allow", () => {
    expect(placed([1], { ...LAPTOP, wide: 4000, high: 2000 }).metre).toBeCloseTo(LARGEST, 0);
  });
});
