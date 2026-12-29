import { describe, expect, it } from "vitest";
import { crease } from "../../../../../src/presentation/dom/map/folded/crease";
import { edgeShadow, flap } from "../../../../../src/presentation/dom/map/folded/flap";
import { FoldLines } from "../../../../../src/presentation/dom/map/folded/foldLines";
import type { Picture } from "../../../../../src/presentation/picture";
import { MAP_PICTURE } from "../../board/sheetFixtures";

const [WIDE, HIGH] = [240, 120] as const;
const PAPER = [214, 190, 150] as const;
const sheet: Picture = { width: WIDE, height: HIGH, pixels: Uint8ClampedArray.from({ length: WIDE * HIGH * 4 }, (_, at) => PAPER[at % 4] ?? 255) };
const shape = { scale: 1, which: 1, isPixelArt: false } as const;
const column = ({ width, height, pixels }: Picture, x: number, channel: number) => Array.from({ length: height }, (_, y) => pixels[(y * width + x) * 4 + channel] as number);
const mean = (numbers: readonly number[]) => numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
/** Whether any row of it darkens or lightens what it is laid on, given as its strength there. */
const strengthOf = ({ width, pixels }: Picture, y: number) => mean(Array.from({ length: width }, (_, x) => pixels[(y * width + x) * 4 + 3] as number));

describe("what is folded up", () => {
  it.each([false, true])("is the darker outside of the skin, whole but for its uneven edges (pixel art: %s)", (isPixelArt) => {
    const folded = flap(sheet, { ...shape, isPixelArt });
    for (const x of [20, WIDE / 2, WIDE - 20]) {
      const solid = column(folded, x, 3);
      expect(solid.slice(20, HIGH - 20).every((there) => there === 255)).toBe(true);
      expect([solid.at(0), solid.at(-1)]).not.toEqual([255, 255]);
      if (isPixelArt) expect(solid.every((there) => there === 0 || there === 255)).toBe(true);
    }
    expect(mean(column(folded, WIDE / 2, 0))).toBeLessThan(PAPER[0] * 0.95);
  });

  it("stands off the sheet at its sides, where no wax holds it, and throws a longer shadow there", () => {
    const [folded, { picture, above }] = [flap(sheet, shape), edgeShadow(WIDE, shape)];
    const begins = (x: number) => column(folded, x, 3).findIndex((there) => there > 128);
    expect(begins(12)).toBeLessThan(begins(WIDE / 2));
    const long = (x: number) => column(picture, x, 3).slice(0, above).filter((dark) => dark > 0).length;
    expect(long(12)).toBeGreaterThan(long(WIDE / 2));
  });
});

describe("the trace of a fold", () => {
  it.each([false, true])("is strongest at the fold and gone further off, another one for every fold (pixel art: %s)", (isPixelArt) => {
    const { picture, middle } = crease(WIDE, 1, 1, isPixelArt);
    expect(strengthOf(picture, middle)).toBeGreaterThan(strengthOf(picture, Math.round(middle / 2)));
    expect(strengthOf(picture, 0)).toBeLessThan(5);
    expect(strengthOf(picture, picture.height - 1)).toBeLessThan(5);
    expect(crease(WIDE, 1, 2, isPixelArt).picture.pixels).not.toEqual(picture.pixels);
  });
});

describe("where a map is folded", () => {
  const levels = Object.values(MAP_PICTURE.levels);

  it.each([{ size: 2, isPixelArt: true }, { size: 1, isPixelArt: false }])("lies on whole points of the look, $size pixels each, as far down as on the picture", (grain) => {
    const lines = new FoldLines(MAP_PICTURE, 330, grain);
    for (const [at, { foot, fold }] of levels.entries()) {
      const line = lines.fold(at);
      expect(line !== null).toBe(fold !== undefined);
      if (!line || !fold) continue;
      expect([line.top, line.foot].every(Number.isInteger)).toBe(true);
      expect(Math.abs(line.foot * grain.size - (foot * 330) / MAP_PICTURE.wide)).toBeLessThanOrEqual(grain.size);
      expect(lines.foot(at)).toBe(line.foot);
    }
    expect(lines.foot(levels.length - 1), "open to its end").toBe(lines.high);
  });
});
