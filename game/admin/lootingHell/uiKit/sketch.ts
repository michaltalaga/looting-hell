import { drawn } from "./picture.ts";
import type { Picture, Rgba } from "./picture.ts";
import type { UiComponent } from "./uiComponents.ts";

const GROUND: Rgba = [255, 255, 255, 255];
const LINE: Rgba = [0, 0, 0, 255];
/** The sketch's lines, as a share of the picture's shorter side. */
const LINE_SHARE = 0.012;
/** The rim of a piece that isn't cut into nine parts, as a share of its shorter side. */
const RIM_SHARE = 0.12;

/** A plain sketch of a component at the size given: its outline and, inside it, the edge of its plain middle, which its corners or its rim leave free. */
export function sketchOf(component: UiComponent, width: number, height: number): Picture {
  const line = Math.max(1, Math.min(width, height) * LINE_SHARE);
  const [insetX, insetY] = insetsOf(component);
  const outline = insideOf(component, width, height, 0, 0);
  const middle = insideOf(component, width, height, (insetX * width) / component.width, (insetY * height) / component.height);
  const isLine = (inside: number) => inside >= 0 && inside < line;
  return drawn(width, height, (x, y) => (isLine(outline(x + 0.5, y + 0.5)) || isLine(middle(x + 0.5, y + 0.5)) ? LINE : GROUND));
}

/** How far in from its sides a component's plain middle begins, in its own pixels. */
function insetsOf(component: UiComponent): readonly [number, number] {
  const rim = Math.min(component.width, component.height) * RIM_SHARE;
  return component.scaling === "nine-slice" ? [component.cornerWidth, component.cornerHeight] : [rim, rim];
}

/** How far a point is inside the component's shape drawn in from the picture's sides by the insets, in pixels; below 0 outside. */
function insideOf({ shape }: UiComponent, width: number, height: number, insetX: number, insetY: number): (x: number, y: number) => number {
  const [halfWidth, halfHeight] = [width / 2 - insetX, height / 2 - insetY];
  return (x, y) => {
    const [dx, dy] = [Math.abs(x - width / 2), Math.abs(y - height / 2)];
    return shape === "circle" ? (1 - Math.hypot(dx / halfWidth, dy / halfHeight)) * Math.min(halfWidth, halfHeight) : Math.min(halfWidth - dx, halfHeight - dy);
  };
}
