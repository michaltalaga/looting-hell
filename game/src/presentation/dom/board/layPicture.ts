import type { Picture } from "../../picture";

/** Lays a picture on a canvas in place of what was there, from so far down. */
export function layPicture(context: CanvasRenderingContext2D, { width, height, pixels }: Picture, top = 0): void {
  const made = context.createImageData(width, height);
  made.data.set(pixels);
  context.putImageData(made, 0, top);
}
