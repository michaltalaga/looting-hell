import { paletteOf } from "../palette.ts";
import type { PictureColours } from "../pictureColours.ts";

/** The long side, in pixels, a picture is shrunk to before its colours are counted: enough to keep every colour, quick to count. */
const COUNTED_SIDE = 160;

/** Reads a picture's colours by drawing it, shrunk, on a canvas of the document's. */
export function canvasPictureColours(document: Document): PictureColours {
  return {
    async coloursOf(url, count) {
      const picture = await loaded(document, url);
      const scale = Math.min(1, COUNTED_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser can't read a picture's colours");
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      return paletteOf(context.getImageData(0, 0, canvas.width, canvas.height).data, count);
    },
  };
}

function loaded(document: Document, url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const picture = document.createElement("img");
    picture.addEventListener("load", () => resolve(picture));
    picture.addEventListener("error", () => reject(new Error(`The picture at ${url} couldn't be read`)));
    picture.src = url;
  });
}
