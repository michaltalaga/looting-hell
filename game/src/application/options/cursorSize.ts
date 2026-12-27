import type { Choice } from "./choiceOption";

/** A size for the mouse's cursor. */
export interface CursorSize extends Choice {
  readonly name: string;
  /** Its longer side, in page pixels. */
  readonly pixels: number;
}

/** As large as cursors usually are. */
export const USUAL_CURSOR_SIZE: CursorSize = { id: "medium", name: "Medium", pixels: 32 };

/** The sizes on offer. In pixel art each is a whole number of page pixels to every art pixel, two at least. */
export const CURSOR_SIZES: readonly CursorSize[] = [{ id: "small", name: "Small", pixels: 24 }, USUAL_CURSOR_SIZE, { id: "large", name: "Large", pixels: 48 }, { id: "huge", name: "Huge", pixels: 64 }];
