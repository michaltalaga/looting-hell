import type { LookChoice } from "../application/view/offeredOptions";
import type { FigureSet } from "./figureSets";
import { lookPicture } from "./lookPictures";
import type { PixelSize } from "./pixelSizes";
import { PIXEL_SIZES, pixelStyleId } from "./pixelSizes";

/** How a look draws everything: in ordinary 3D, or as pixel art, in squares this many page pixels wide. */
type Manner = { readonly manner: "3d" } | { readonly manner: "pixel art"; readonly squares: PixelSize };

/** A way the whole game can be drawn. */
export type DrawnLook = LookChoice & Manner & {
  /** Which of the models made of them it draws people and creatures from. */
  readonly figures: FigureSet;
};

const look = (id: string, name: string, figures: FigureSet, manner: Manner): DrawnLook => ({ id, name, picture: lookPicture(`camp/${id}`), figures, ...manner });

/** The looks there were once that each size of pixel art has taken the place of: one with today's figures beside older ones, and one in larger pixels. */
const INSTEAD_OF: Record<PixelSize, readonly string[]> = { 2: ["pixel-2-new", "pixel-3"] };

const inPixels = (squares: PixelSize) => ({ ...look(pixelStyleId(squares), `Pixel ${squares}`, "pixel", { manner: "pixel art", squares }), insteadOf: INSTEAD_OF[squares] });

const [USUAL_SIZE, ...OTHER_SIZES] = PIXEL_SIZES;

/**
 * The ways the whole game can be drawn, the first the one it opens in: pixel art, in each pixel size. This is the one list
 * of them: the options, the camp, battles, the missions' sheets, the content editor, the pictures made ahead and the tests all go by it, so a look added here is in all of them.
 */
export const GAME_LOOKS: readonly [DrawnLook, ...DrawnLook[]] = [inPixels(USUAL_SIZE), ...OTHER_SIZES.map(inPixels)];

/**
 * Looks put away: the game's code can still draw in them, but nobody is offered them, and nothing is made, taken or tested for
 * them. Moved to the list above, one is back everywhere, once `MADE_LOOKS` has its models made again too.
 */
export const PUT_AWAY_LOOKS: readonly DrawnLook[] = [look("3d", "3D", "smooth", { manner: "3d" })];

/** The sets of figures that the game's looks draw, each once: only for these is anything of figures made, taken and tested. */
export const DRAWN_FIGURES: readonly FigureSet[] = [...new Set(GAME_LOOKS.map(({ figures }) => figures))];
