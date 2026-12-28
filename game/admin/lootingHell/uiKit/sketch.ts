import { drawn } from "./picture.ts";
import type { Picture, Rgba } from "./picture.ts";
import { isLaidRound } from "./uiComponents.ts";
import type { Shape, UiComponent } from "./uiComponents.ts";

const GROUND: Rgba = [255, 255, 255, 255];
const LINE: Rgba = [0, 0, 0, 255];
/** The sketch's lines, as a share of the picture's shorter side. */
const LINE_SHARE = 0.012;
/** The rim of a piece that isn't cut into nine parts, as a share of its shorter side. */
const RIM_SHARE = 0.12;
/** The corners of the shapes that point at things, clockwise from where they do, each as a share of the shape's width and its height. */
const OUTLINES: Readonly<Partial<Record<Shape, readonly (readonly [number, number])[]>>> = {
  arrow: [[0, 0], [0.7, 0.66], [0.43, 0.68], [0.62, 0.95], [0.46, 1], [0.27, 0.73], [0, 0.94]],
  sword: [[0, 0], [0.24, 0.07], [0.72, 0.55], [0.8, 0.45], [0.9, 0.55], [0.8, 0.67], [1, 0.9], [0.9, 1], [0.67, 0.8], [0.55, 0.9], [0.45, 0.8], [0.55, 0.72], [0.07, 0.24]],
  hand: [[0.16, 0.1], [0.27, 0.07], [0.36, 0.4], [0.4, 0.4], [0.41, 0.01], [0.53, 0], [0.54, 0.4], [0.58, 0.41], [0.67, 0.07], [0.78, 0.1], [0.72, 0.46], [0.76, 0.48], [0.9, 0.24], [1, 0.29], [0.84, 0.66], [0.73, 0.82], [0.72, 1], [0.36, 1], [0.34, 0.8], [0.18, 0.66], [0, 0.46], [0.07, 0.38], [0.26, 0.53]],
};

/** The rings and the four bars of a crosshair, as shares of half its shorter side: how far from the middle the ring lies, and how far in the bars begin and how wide each is to either side. */
const RING = { from: 0.62, to: 0.84 } as const;
const BARS = { from: 0.48, wide: 0.08 } as const;

/** A plain sketch of a component at the size given: its outline and, inside it, the edge of its plain middle, which its corners or its rim leave free. What points at things has no such middle. */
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
  if (isLaidRound(component) || OUTLINES[component.shape]) return [0, 0];
  const rim = Math.min(component.width, component.height) * RIM_SHARE;
  return component.scaling === "nine-slice" ? [component.cornerWidth, component.cornerHeight] : [rim, rim];
}

/** How far a point is inside the component's shape drawn in from the picture's sides by the insets, in pixels; below 0 outside. */
function insideOf(component: UiComponent, width: number, height: number, insetX: number, insetY: number): (x: number, y: number) => number {
  const { shape } = component;
  if (isLaidRound(component)) return insideCrosshair(width, height);
  const corners = OUTLINES[shape];
  if (corners) return insideCorners(corners.map(([across, down]) => [across * width, down * height]));
  const [halfWidth, halfHeight] = [width / 2 - insetX, height / 2 - insetY];
  return (x, y) => {
    const [dx, dy] = [Math.abs(x - width / 2), Math.abs(y - height / 2)];
    return shape === "circle" ? (1 - Math.hypot(dx / halfWidth, dy / halfHeight)) * Math.min(halfWidth, halfHeight) : Math.min(halfWidth - dx, halfHeight - dy);
  };
}

/** How far a point is inside a ring with four bars across it, in pixels; below 0 outside, in its middle too. */
function insideCrosshair(width: number, height: number): (x: number, y: number) => number {
  const half = Math.min(width, height) / 2;
  return (x, y) => {
    const [dx, dy] = [Math.abs(x - width / 2), Math.abs(y - height / 2)];
    const far = Math.hypot(dx, dy);
    const [across, along] = [Math.min(dx, dy), Math.max(dx, dy)];
    const inRing = Math.min(far - RING.from * half, RING.to * half - far);
    const inBar = Math.min(along - BARS.from * half, half - along, BARS.wide * half - across);
    return Math.max(inRing, inBar);
  };
}

/** How far a point is inside the shape with these corners, in pixels; below 0 outside. */
function insideCorners(corners: readonly (readonly [number, number])[]): (x: number, y: number) => number {
  const sides = corners.map((corner, index) => [corner, corners[(index + 1) % corners.length] ?? corner] as const);
  return (x, y) => {
    let [nearest, isInside] = [Infinity, false];
    for (const [[x0, y0], [x1, y1]] of sides) {
      const [dx, dy] = [x1 - x0, y1 - y0];
      const along = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
      nearest = Math.min(nearest, Math.hypot(x - x0 - along * dx, y - y0 - along * dy));
      if (y0 > y !== y1 > y && x < x0 + ((y - y0) * dx) / dy) isInside = !isInside;
    }
    return isInside ? nearest : -nearest;
  };
}
