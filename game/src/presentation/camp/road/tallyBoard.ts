/** The coffin lid that missions without a death are counted on, in metres: how far it leans back, in degrees, how high its foot is, how far the face it is chalked on is before its middle, and where on that face there is room for a number, up from its foot. `tally_board` in `pipeline/camp/gathering.py` is made to it. */
export const LID = { leans: 9, foot: 0.1, out: 0.03, middle: 1.17, wide: 0.76, high: 0.9 } as const;
/** How wide the whole board is, and how high, in metres. */
export const TALLY = { wide: 1.3, high: 2.1 } as const;
