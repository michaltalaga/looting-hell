import type { CursorInPixels } from "../../../domain/model/cursorInPixels";
import { pixelInk } from "../ink";
import type { CursorDrawing, CursorLooks, CursorPicture } from "./cursorPicture";

/** The line round it: dark, so that it stands out on pale things, and in the gold that everything lights up in over what can be clicked. */
const DARK = "#100a08";
const GOLD = "#ffce60";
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
    const sizes = this.cursor.drawings
      .map((rows) => ({ rows, scale: pixels / (Math.max(rows.length, ...rows.map((row) => row.length)) + 2 * EDGE) }))
      .filter(({ scale }) => scale >= FINEST && Number.isInteger(scale))
      .sort((a, b) => a.scale - b.scale);
    const [finest] = sizes;
    if (!finest) throw new Error(`There is no drawing of the cursor whose pixels are whole at ${pixels} pixels`);
    return { plain: this.pictureOf(finest.rows, finest.scale, DARK), lit: this.pictureOf(finest.rows, finest.scale, GOLD) };
  }

  private pictureOf(rows: readonly string[], scale: number, edge: string): CursorPicture {
    const [across, down] = [Math.max(...rows.map((row) => row.length)) + 2 * EDGE, rows.length + 2 * EDGE];
    const paths = [
      pathOf(edge, pixelInk(edgeRound(rows, across, down))),
      ...Object.entries(this.cursor.colours).map(([letter, colour]) => pathOf(colour, pixelInk(rows.map((row) => maskOf(row, letter)), EDGE, EDGE))),
    ];
    const [width, height] = [across * scale, down * scale];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${across} ${down}" shape-rendering="crispEdges">${paths.join("")}</svg>`;
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, width, height, tip: { x: EDGE * scale, y: EDGE * scale } };
  }
}

const pathOf = (colour: string, d: string): string => `<path fill="${colour}" d="${d}"/>`;

/** A row as `pixelInk` takes it: `#` where it has the letter. */
const maskOf = (row: string, letter: string): string => row.replaceAll(/./g, (each) => (each === letter ? "#" : "."));

/** The pixels right beside the drawing's own, in rows that begin one pixel before it. */
function edgeRound(rows: readonly string[], across: number, down: number): readonly string[] {
  const isDrawn = (x: number, y: number) => (rows[y - EDGE]?.[x - EDGE] ?? ".") !== ".";
  const isBeside = (x: number, y: number) => !isDrawn(x, y) && (isDrawn(x - 1, y) || isDrawn(x + 1, y) || isDrawn(x, y - 1) || isDrawn(x, y + 1));
  return Array.from({ length: down }, (_, y) => Array.from({ length: across }, (_unused, x) => (isBeside(x, y) ? "#" : ".")).join(""));
}
