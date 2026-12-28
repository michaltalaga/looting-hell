import type { Spot } from "../../space/spot";
import type { View } from "../../ui/view";
import type { Room } from "../road/missionBoard";
import type { PicturePart, PicturePoint } from "./roadCamera";

/** Which part of the picture a part of the view that shows it is. */
export function partOf({ size }: Pick<View, "size">, { left, top, wide, high }: Room): PicturePart {
  const [width, height] = [Math.max(1, size.width), Math.max(1, size.height)];
  return { right: (2 * left + wide) / width - 1, up: 1 - (2 * top + high) / height, wide: wide / width, high: high / height };
}

/** Which point of the picture a place in the window is. */
export function pointOf(view: Pick<View, "size" | "box">, { x, y }: Spot): PicturePoint {
  const { left, top } = view.box;
  return partOf(view, { left: x - left, top: y - top, wide: 0, high: 0 });
}
