import type { LookChoice } from "../application/options/gameLook";
import { DRAWN_ID, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";

/** Where the looks' pictures, taken in the camp itself, are served from, beside the page. */
const PICTURE_FOLDER = "textures/camp";

const look = (id: string, name: string): LookChoice => ({ id, name, picture: `${PICTURE_FOLDER}/${id}.webp` });

/** The ways the whole game can be drawn: ordinary 3D, which it opens in, pixel art in each pixel size, and with fighters that an AI drew. */
export const GAME_LOOKS: readonly LookChoice[] = [look("3d", "3D"), ...PIXEL_SIZES.map((size) => look(pixelStyleId(size), `Pixel ${size}`)), look(DRAWN_ID, "Drawn")];
