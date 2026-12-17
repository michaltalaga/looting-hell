import { extname } from "node:path";
import sharp from "sharp";
import type { PictureFiles } from "./pictureFiles.ts";

const CHANNELS = 4;
/** The game's pieces are WebP: a textured frame is a few kilobytes where PNG takes a hundred. */
const WEBP_QUALITY = 90;

/** Pictures read and written by sharp (libvips), which runs on every machine the editor does. */
export const SHARP_PICTURE_FILES: PictureFiles = {
  async read(path) {
    const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, pixels: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
  },
  async write(path, picture) {
    const image = sharp(Buffer.from(picture.pixels.buffer, picture.pixels.byteOffset, picture.pixels.length), { raw: { width: picture.width, height: picture.height, channels: CHANNELS } });
    await (extname(path).toLowerCase() === ".webp" ? image.webp({ quality: WEBP_QUALITY, alphaQuality: 100 }) : image.png()).toFile(path);
  },
};
