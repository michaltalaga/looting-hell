import type { LookChoice } from "../application/options/gameLook";
import { CLEAR_ID, CLEAR_NAME, DRAWN_ID, PIXEL_SIZES, pixelStyleId } from "./pixelSizes";

/** Where the looks' pictures, taken in the camp itself, are served from. */
const PICTURE_FOLDER = "/textures/camp";

const look = (id: string, name: string): LookChoice => ({ id, name, picture: `${PICTURE_FOLDER}/${id}.webp` });

/** The ways the whole game can be drawn: ordinary 3D, which it opens in, pixel art in each pixel size, once more with some fighters sculpted anew, and with fighters that an AI drew. */
export const GAME_LOOKS: readonly LookChoice[] = [look("3d", "3D"), ...PIXEL_SIZES.map((size) => look(pixelStyleId(size), `Pixel ${size}`)), look(CLEAR_ID, CLEAR_NAME), look(DRAWN_ID, "Drawn")];
