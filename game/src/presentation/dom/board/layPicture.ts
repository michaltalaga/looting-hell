import type { Picture } from "../../picture";

/** Lays a picture on a canvas in place of what was there, from so far down. */
export function layPicture(context: CanvasRenderingContext2D, { width, height, pixels }: Picture, top = 0): void {
  const made = context.createImageData(width, height);
  made.data.set(pixels);
  context.putImageData(made, 0, top);
}

/** What is on a canvas now. */
export function pictureOf(context: CanvasRenderingContext2D): Picture {
  const { width, height, data } = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  return { width, height, pixels: data };
}

/** A canvas of its own with a picture on it; null in a browser that draws none. */
export function canvasWith(picture: Picture, makeCanvas: (wide: number, high: number) => HTMLCanvasElement): HTMLCanvasElement | null {
  const canvas = makeCanvas(picture.width, picture.height);
  const context = canvas.getContext("2d");
  if (!context) return null;
  layPicture(context, picture);
  return canvas;
}
