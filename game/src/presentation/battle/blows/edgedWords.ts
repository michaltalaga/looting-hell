/** The dark every shape and letter has round it, so that it stands out from the board. */
export const EDGE = "#1a0f0c";
/** The weight of the letters, which has to be loaded before they are drawn. */
export const WORDS_WEIGHT = 700;

export interface EdgedWords {
  readonly font: string;
  readonly size: number;
  readonly colour: string;
  /** How thick the dark round them is, in all. */
  readonly edge: number;
}

/** Writes words in the game's print with a dark edge, their middle on this spot. */
export function writeEdged(context: CanvasRenderingContext2D, words: string, x: number, y: number, { font, size, colour, edge }: EdgedWords): void {
  context.font = `${WORDS_WEIGHT} ${size}px ${font}`;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.lineJoin = "round";
  context.strokeStyle = EDGE;
  context.lineWidth = edge;
  // Some of the print's numbers hang below the line and others stand on it: each is measured, to come out in the middle.
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = context.measureText(words);
  const line = y + (above - below) / 2;
  context.strokeText(words, x, line);
  context.fillStyle = colour;
  context.fillText(words, x, line);
}
