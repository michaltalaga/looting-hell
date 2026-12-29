/** The models there may be of a dressed figure, each in a folder of its name: for ordinary 3D, and sculpted for pixel art. */
export const DRESSED_LOOKS = ["smooth", "sculpted"] as const;
export type DressedLook = (typeof DRESSED_LOOKS)[number];
