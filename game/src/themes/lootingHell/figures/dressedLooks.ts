/** The models there may be of a dressed figure, each in a folder of its name: for ordinary 3D, and sculpted for pixel art. */
export const DRESSED_LOOKS = ["smooth", "sculpted"] as const;
export type DressedLook = (typeof DRESSED_LOOKS)[number];

/**
 * Those of them that are made of a new or a changed figure: what the game's looks draw (`GAME_LOOKS`), so none for ordinary
 * 3D while that is put away. The ones made for it before stay as they were, however a figure is dressed since: once it is
 * back, have all of them made anew (`pipeline/dressed/make.py`).
 */
export const MADE_LOOKS: readonly DressedLook[] = ["sculpted"];
