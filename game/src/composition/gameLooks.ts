import type { LookChoice } from "../application/options/gameLook";
import type { PixelSize } from "./pixelSizes";
import { DRAWN_ID, DRAWN_SQUARES, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";
import type { FigureSet } from "./trialFigures";

/** Where the looks' pictures, taken in the camp itself, are served from. */
const PICTURE_FOLDER = "/textures/camp";

/** How a look draws everything: in ordinary 3D, or in squares this many page pixels wide, as pixel art or as an AI drew it. */
type Manner = { readonly manner: "3d" } | { readonly manner: "pixel art" | "drawn"; readonly squares: PixelSize };

/** A way the whole game can be drawn. */
export type DrawnLook = LookChoice & Manner & {
  /** Which of the models made of them it draws people and creatures from. */
  readonly figures: FigureSet;
};

const look = (id: string, name: string, figures: FigureSet, manner: Manner): DrawnLook => ({ id, name, picture: `${PICTURE_FOLDER}/${id}.webp`, figures, ...manner });

/**
 * The ways the whole game can be drawn: ordinary 3D, which it opens in, pixel art in each pixel size, once more with some
 * fighters sculpted anew, and with fighters that an AI drew. This is the one list of them: the options, the camp, battles,
 * the missions' sheets and the content editor all go by it, so a look added here is in all of them.
 */
export const GAME_LOOKS: readonly [DrawnLook, ...DrawnLook[]] = [
  look("3d", "3D", "smooth", { manner: "3d" }),
  ...PIXEL_SIZES.map((squares) => look(pixelStyleId(squares), `Pixel ${squares}`, "pixel", { manner: "pixel art", squares })),
  look("pixel-2-new", "Pixel 2 new", "clear", { manner: "pixel art", squares: 2 }),
  look(DRAWN_ID, "Drawn", "drawn", { manner: "drawn", squares: DRAWN_SQUARES }),
];
