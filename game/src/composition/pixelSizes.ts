/** The sizes an art pixel comes in, in page pixels. */
export const PIXEL_SIZES = [2, 3, 4] as const;
export type PixelSize = (typeof PIXEL_SIZES)[number];

/** How wide the squares are, in page pixels, in which the look with fighters drawn by an AI shows its whole picture. */
export const DRAWN_SQUARES = 2;
/** That look, by its id: the same for the battle and the camp. */
export const DRAWN_ID = "drawn";

/** The look in pixels with some fighters sculpted anew, clearer from near: its size, and its id for the battle and the camp. */
export const CLEAR_PIXEL_SIZE = 2;
export const CLEAR_ID = "pixel-2-new";
export const CLEAR_NAME = "Pixel 2 new";

/** The style that draws in pixels of this size, by its id: the same for the battle and the camp. */
export const pixelStyleId = (size: PixelSize): string => `pixel-${size}`;
