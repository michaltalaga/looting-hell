/** The models there may be of a dressed figure, each in a folder of its name: for ordinary 3D, sculpted for pixel art, and, of some, the one for ordinary 3D drawn over by an AI. */
export const DRESSED_LOOKS = ["smooth", "sculpted", "drawn"] as const;
export type DressedLook = (typeof DRESSED_LOOKS)[number];
