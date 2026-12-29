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

/**
 * The ways the whole game can be drawn: ordinary 3D, which it opens in, and pixel art in each pixel size. This is the one list
 * of them: the options, the camp, battles, the missions' sheets and the content editor all go by it, so a look added here is in all of them.
 */
export const GAME_LOOKS: readonly [DrawnLook, ...DrawnLook[]] = [
  look("3d", "3D", "smooth", { manner: "3d" }),
  ...PIXEL_SIZES.map((squares) => ({ ...look(pixelStyleId(squares), `Pixel ${squares}`, "pixel", { manner: "pixel art", squares }), insteadOf: INSTEAD_OF[squares] })),
];
