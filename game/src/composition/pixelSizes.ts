/** The sizes an art pixel comes in, in page pixels. */
export const PIXEL_SIZES = [2] as const;
export type PixelSize = (typeof PIXEL_SIZES)[number];

/** The style that draws in pixels of this size, by its id: the same for the battle and the camp. */
export const pixelStyleId = (size: PixelSize): string => `pixel-${size}`;
