import opentype from "opentype.js";
import { describe, expect, it } from "vitest";
import type { PixelCut } from "../../../tools/pixelFont/pixelCut";
import { blocksOf, cutIntoPixels, outlinesOf } from "../../../tools/pixelFont/pixelCut";

const HALF = 0.5;
const CUT: PixelCut = { name: "In pixels", pixelsPerEm: 10, inkShare: HALF };
const UNITS_PER_EM = 1000;

/** Lines round a box, against the clock or with it: one within the other is a hole. */
const box = (left: number, foot: number, right: number, top: number, turned = false) => {
  const corners = [{ x: left, y: foot }, { x: right, y: foot }, { x: right, y: top }, { x: left, y: top }];
  return turned ? corners.toReversed() : corners;
};

/** A letter that is a post, as high and wide as it is given. */
function aPost(letter: string, { width, height, advanceWidth }: { width: number; height: number; advanceWidth: number }) {
  const path = new opentype.Path();
  path.moveTo(0, 0);
  path.lineTo(width, 0);
  path.lineTo(width, height);
  path.lineTo(0, height);
  path.close();
  return new opentype.Glyph({ name: letter, unicode: letter.codePointAt(0) ?? 0, advanceWidth, path });
}

function fontOf(...letters: readonly opentype.Glyph[]) {
  const missing = new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 100, path: new opentype.Path() });
  return new opentype.Font({ familyName: "Posts", styleName: "Regular", unitsPerEm: UNITS_PER_EM, ascender: 800, descender: -200, glyphs: [missing, ...letters] });
}

describe("ink in pixels", () => {
  it("fills a pixel once enough of it is covered, and none that is covered less", () => {
    expect(blocksOf([box(0, 0, 1.6, 1)], HALF)).toEqual([{ left: 0, foot: 0, width: 2, height: 1 }]);
    expect(blocksOf([box(0, 0, 1.4, 1)], HALF)).toEqual([{ left: 0, foot: 0, width: 1, height: 1 }]);
    expect(blocksOf([], HALF)).toEqual([]);
  });

  it("leaves a hole open, and counts ink under ink once", () => {
    const filled = (blocks: ReturnType<typeof blocksOf>) => blocks.reduce((sum, { width, height }) => sum + width * height, 0);
    expect(filled(blocksOf([box(0, 0, 3, 3), box(1, 1, 2, 2, true)], HALF))).toBe(8);
    expect(filled(blocksOf([box(0, 0, 3, 3), box(1, 1, 2, 2)], HALF))).toBe(9);
  });

  it("follows a curve", () => {
    const [arch = []] = outlinesOf([{ type: "M", x: 0, y: 0 }, { type: "Q", x1: 50, y1: 100, x: 100, y: 0 }], 0.1);
    expect(arch.at(-1)).toEqual({ x: 10, y: 0 });
    expect(Math.max(...arch.map(({ y }) => y))).toBeCloseTo(5);
  });
});

describe("a font cut into pixels", () => {
  it("holds the letters asked for that the font has, in whole pixels, under a name of its own", () => {
    const cut = cutIntoPixels(fontOf(aPost("I", { width: 130, height: 700, advanceWidth: 260 })), ["I", "I", "Q"], CUT);
    const unitsPerPixel = cut.unitsPerEm / CUT.pixelsPerEm;
    const letter = cut.charToGlyph("I");

    expect(cut.getEnglishName("fontFamily")).toBe(CUT.name);
    expect(cut.hasChar("Q")).toBe(false);
    expect(letter.advanceWidth).toBe(3 * unitsPerPixel);
    expect(letter.getBoundingBox()).toMatchObject({ x1: 0, y1: 0, x2: unitsPerPixel, y2: 7 * unitsPerPixel });
  });

  it("draws a character as another where told to", () => {
    const font = fontOf(aPost("I", { width: 130, height: 700, advanceWidth: 260 }), aPost("l", { width: 300, height: 900, advanceWidth: 400 }));
    const cut = cutIntoPixels(font, ["I", "l"], { ...CUT, writtenAs: new Map([["l", "I"]]) });
    const [letter, drawnAs] = [cut.charToGlyph("l"), cut.charToGlyph("I")];

    expect(letter.unicode).toBe("l".codePointAt(0));
    expect(letter.getBoundingBox()).toEqual(drawnAs.getBoundingBox());
    expect(letter.advanceWidth).toBe(drawnAs.advanceWidth);
  });
});
