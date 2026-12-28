import type { CursorInPixels, CursorShape, PixelRows, ShapeInPixels } from "../../../domain/model/cursorInPixels";
import { pixelInk } from "../ink";
import type { CursorDrawing, CursorLooks, CursorPicture } from "./cursorPicture";
import { looksOf } from "./cursorPicture";

/** The line round it: dark, so that it stands out on pale things; lit up over what can be clicked, in the gold that everything lights up in there, or pale over whom one attacks, as they light up in red themselves. */
const DARK = "#100a08";
const GOLD = "#ffce60";
const PALE = "#ffe9c4";
const LIT: Readonly<Record<CursorShape, string>> = { arrow: GOLD, hand: GOLD, strike: PALE, shoot: PALE };
/** The line's own pixels, on each side of a drawing. */
const EDGE = 1;
/** Any finer, and nobody could tell what it shows. */
const FINEST = 2;

/** A cursor in pixel art. It takes the finest of its drawings whose pixels come out whole at the size asked for, and draws it as shapes, so that they stay sharp on any screen. */
export class PixelCursor implements CursorDrawing {
  private readonly cursor: CursorInPixels;

  constructor(cursor: CursorInPixels) {
    this.cursor = cursor;
  }

  at(pixels: number): CursorLooks {
    return looksOf((shape, isLit) => this.pictureOf(this.cursor.shapes[shape], pixels, isLit ? LIT[shape] : DARK));
  }

  private pictureOf({ drawings, isLaidRound }: ShapeInPixels, pixels: number, edge: string): CursorPicture {
    const { rows, scale } = finestAt(pixels, drawings);
    const [across, down] = [widthOf(rows) + 2 * EDGE, rows.length + 2 * EDGE];
    const paths = [
      pathOf(edge, pixelInk(edgeRound(rows, across, down))),
      ...Object.entries(this.cursor.colours).map(([letter, colour]) => pathOf(colour, pixelInk(rows.map((row) => maskOf(row, letter)), EDGE, EDGE))),
    ];
    const [width, height] = [across * scale, down * scale];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${across} ${down}" shape-rendering="crispEdges">${paths.join("")}</svg>`;
    const first = Math.max(0, (rows[0] ?? "").search(/[^.]/));
    const tip = isLaidRound ? { x: Math.floor(width / 2), y: Math.floor(height / 2) } : { x: (EDGE + first) * scale, y: EDGE * scale };
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, width, height, tip };
  }
}

/** A drawing, and how many pixels of the page each of its own takes up. */
interface Scaled {
  readonly rows: PixelRows;
  readonly scale: number;
}

const widthOf = (rows: PixelRows): number => Math.max(...rows.map((row) => row.length));

/** The finest of these drawings whose pixels come out whole at this size. */
function finestAt(pixels: number, drawings: readonly PixelRows[]): Scaled {
  const [finest] = drawings
    .map((rows) => ({ rows, scale: pixels / (Math.max(rows.length, widthOf(rows)) + 2 * EDGE) }))
    .filter(({ scale }) => scale >= FINEST && Number.isInteger(scale))
    .toSorted((a, b) => a.scale - b.scale);
  if (!finest) throw new Error(`There is no drawing of the cursor whose pixels are whole at ${pixels} pixels`);
  return finest;
}

const pathOf = (colour: string, d: string): string => `<path fill="${colour}" d="${d}"/>`;

/** A row as `pixelInk` takes it: `#` where it has the letter. */
const maskOf = (row: string, letter: string): string => row.replaceAll(/./g, (each) => (each === letter ? "#" : "."));

/** The pixels right beside the drawing's own, in rows that begin one pixel before it. */
function edgeRound(rows: PixelRows, across: number, down: number): readonly string[] {
  const isDrawn = (x: number, y: number) => (rows[y - EDGE]?.[x - EDGE] ?? ".") !== ".";
  const isBeside = (x: number, y: number) => !isDrawn(x, y) && (isDrawn(x - 1, y) || isDrawn(x + 1, y) || isDrawn(x, y - 1) || isDrawn(x, y + 1));
  return Array.from({ length: down }, (_, y) => Array.from({ length: across }, (_unused, x) => (isBeside(x, y) ? "#" : ".")).join(""));
}
