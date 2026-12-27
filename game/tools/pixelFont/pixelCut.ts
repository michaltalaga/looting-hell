import opentype from "opentype.js";
import type { Font, Glyph, PathCommand } from "opentype.js";

/** How a font is cut into pixels: how many of them there are to its size, and how much of a pixel its ink must cover to fill it. */
export interface PixelCut {
  readonly name: string;
  readonly pixelsPerEm: number;
  readonly inkShare: number;
  /** Characters drawn as others are. */
  readonly writtenAs?: ReadonlyMap<string, string>;
}

/** A block of ink in whole pixels, its foot counted up from the line the letters stand on. */
export interface Block {
  readonly left: number;
  readonly foot: number;
  readonly width: number;
  readonly height: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** How many units of the font there are to a pixel. */
const UNITS_PER_PIXEL = 100;
/** How finely a pixel is looked at, along each side. */
const SAMPLES = 8;
/** Into how many straight pieces a curve is broken: at a pixel's size none can be told from it. */
const CURVE_PIECES = 8;

/** The font with each letter drawn in whole pixels, for a page to show in sizes where each is a whole number of its own. */
export function cutIntoPixels(font: Font, characters: Iterable<string>, cut: PixelCut): Font {
  const glyphs = [...new Set(characters)].filter((character) => font.hasChar(character)).map((character) => pixelGlyph(font, font.charToGlyph(cut.writtenAs?.get(character) ?? character), character, cut));
  const pixels = (units: number) => Math.round((units / font.unitsPerEm) * cut.pixelsPerEm) * UNITS_PER_PIXEL;
  return new opentype.Font({
    familyName: cut.name,
    styleName: "Regular",
    unitsPerEm: cut.pixelsPerEm * UNITS_PER_PIXEL,
    ascender: pixels(font.ascender),
    descender: pixels(font.descender),
    glyphs: [new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: UNITS_PER_PIXEL, path: new opentype.Path() }), ...glyphs],
  });
}

function pixelGlyph(font: Font, glyph: Glyph, character: string, { pixelsPerEm, inkShare }: PixelCut): Glyph {
  const scale = pixelsPerEm / font.unitsPerEm;
  const path = new opentype.Path();
  for (const { left, foot, width, height } of blocksOf(outlinesOf(glyph.path.commands, scale), inkShare)) {
    const [x, y, right, top] = [left, foot, left + width, foot + height].map((pixel) => pixel * UNITS_PER_PIXEL) as [number, number, number, number];
    path.moveTo(x, y);
    path.lineTo(right, y);
    path.lineTo(right, top);
    path.lineTo(x, top);
    path.close();
  }
  return new opentype.Glyph({ name: `u${character.codePointAt(0)?.toString(16)}`, unicode: character.codePointAt(0) ?? 0, advanceWidth: Math.max(1, Math.round((glyph.advanceWidth ?? 0) * scale)) * UNITS_PER_PIXEL, path });
}

/** The closed lines round a letter's ink, in pixels, its curves broken into straight pieces. */
export function outlinesOf(commands: readonly PathCommand[], scale: number): readonly (readonly Point[])[] {
  const outlines: Point[][] = [];
  let at: Point = { x: 0, y: 0 };
  const lineTo = (to: Point) => {
    outlines.at(-1)?.push(to);
    at = to;
  };
  const scaled = (x: number, y: number): Point => ({ x: x * scale, y: y * scale });
  const curveTo = (...controls: readonly Point[]) => {
    const from = [at, ...controls];
    for (let piece = 1; piece <= CURVE_PIECES; piece++) lineTo(onCurve(from, piece / CURVE_PIECES));
  };
  for (const command of commands) {
    if (command.type === "M") {
      outlines.push([]);
      lineTo(scaled(command.x, command.y));
    } else if (command.type === "L") lineTo(scaled(command.x, command.y));
    else if (command.type === "Q") curveTo(scaled(command.x1, command.y1), scaled(command.x, command.y));
    else if (command.type === "C") curveTo(scaled(command.x1, command.y1), scaled(command.x2, command.y2), scaled(command.x, command.y));
  }
  return outlines;
}

/** The point so far along a curve given by its ends and what lies between them (de Casteljau's way). */
function onCurve(points: readonly Point[], along: number): Point {
  const [first, ...rest] = points;
  if (first === undefined) throw new Error("A curve needs a point to begin at");
  if (rest.length === 0) return first;
  return onCurve(rest.map((next, index) => between(points[index] ?? first, next, along)), along);
}

const between = (a: Point, b: Point, along: number): Point => ({ x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along });

/** The ink within these outlines, in blocks as tall as rows of pixels alike allow. */
export function blocksOf(outlines: readonly (readonly Point[])[], inkShare: number): readonly Block[] {
  const points = outlines.flat();
  if (points.length === 0) return [];
  const [lowest, highest] = [Math.floor(Math.min(...points.map(({ y }) => y))), Math.ceil(Math.max(...points.map(({ y }) => y)))];
  const done: Block[] = [];
  let growing: readonly Block[] = [];
  for (let row = lowest; row <= highest; row++) {
    const runs = runsOf(outlines, row, inkShare);
    const grown = runs.map(({ left, width }) => {
      const under = growing.find((block) => block.left === left && block.width === width);
      return under ? { ...under, height: under.height + 1 } : { left, width, foot: row, height: 1 };
    });
    done.push(...growing.filter((block) => !grown.some(({ left, width, foot }) => left === block.left && width === block.width && foot === block.foot)));
    growing = grown;
  }
  return [...done, ...growing];
}

/** Which pixels of a row are filled, side by side ones together. */
function runsOf(outlines: readonly (readonly Point[])[], row: number, inkShare: number): readonly { readonly left: number; readonly width: number }[] {
  const covered = new Map<number, number>();
  for (let sample = 0; sample < SAMPLES; sample++) {
    for (const { from, to } of spansAt(outlines, row + (sample + 0.5) / SAMPLES)) {
      for (let pixel = Math.floor(from); pixel < to; pixel++) covered.set(pixel, (covered.get(pixel) ?? 0) + (Math.min(to, pixel + 1) - Math.max(from, pixel)) / SAMPLES);
    }
  }
  const filled = [...covered].filter(([, share]) => share >= inkShare).map(([pixel]) => pixel).toSorted((a, b) => a - b);
  const runs: { left: number; width: number }[] = [];
  for (const pixel of filled) {
    const last = runs.at(-1);
    if (last && last.left + last.width === pixel) last.width++;
    else runs.push({ left: pixel, width: 1 });
  }
  return runs;
}

/** Where a level line runs through ink: outlines that overlap count as one, and one that turns the other way is a hole. */
function spansAt(outlines: readonly (readonly Point[])[], y: number): readonly { readonly from: number; readonly to: number }[] {
  const crossings = outlines.flatMap((outline) =>
    outline.flatMap((a, index) => {
      const b = outline[(index + 1) % outline.length] ?? a;
      if (a.y <= y === b.y <= y) return [];
      return [{ x: a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x), turn: a.y < b.y ? 1 : -1 }];
    })
  ).toSorted((a, b) => a.x - b.x);
  let winding = 0;
  return crossings.flatMap(({ x, turn }, index) => {
    winding += turn;
    const next = crossings[index + 1];
    return winding !== 0 && next ? [{ from: x, to: next.x }] : [];
  });
}
