import { clamp, drawn } from "./picture.ts";
import type { Picture, Rgba } from "./picture.ts";
import type { UiComponent } from "./uiComponents.ts";

/** The guide's colours: the ground around the piece, and its lines. */
export const GROUND: Rgba = [255, 255, 255, 255];
const LINE: Rgba = [0, 0, 0, 255];
/** The guide's lines, as a share of the picture's shorter side. */
const LINE_SHARE = 0.012;
/** A piece that isn't cut into nine parts gets a rim this share of its shorter side wide. */
const RIM_SHARE = 0.12;
/** A rounded rectangle's corners, as a share of its shorter side, when it has no border to follow. */
const ROUNDING_SHARE = 0.2;

/**
 * The layout guide at the size given: a line sketch of the piece on a white ground, its outline and,
 * inside it, the edge of its plain middle (where the border band or rim ends), scaled from the piece's
 * own size. AI draws the piece over the sketch in a warband's art style, so every warband's piece keeps
 * the same layout and can be cut the same way. Lines rather than grey fills, which AI keeps as they are.
 */
export function guidePicture(component: UiComponent, width: number, height: number): Picture {
  const scale = Math.min(width / component.width, height / component.height);
  const band = bandWidth(component) * scale;
  const half = Math.max(1, Math.min(width, height) * LINE_SHARE) / 2;
  return drawn(width, height, (x, y) => {
    const inside = insideDistance(component, width, height, x, y, scale);
    const onOutline = inside > -half && inside < half * 2;
    const onMiddle = Math.abs(inside - band) < half;
    return onOutline || onMiddle ? LINE : GROUND;
  });
}

/**
 * How much of each pixel the piece covers at its own size, 0 to 1, with a pixel's width of soft edge:
 * all of a rectangle, the inside of a rounded rectangle or a circle.
 */
export function shapeCoverage(component: UiComponent): (x: number, y: number) => number {
  return (x, y) => clamp(insideDistance(component, component.width, component.height, x, y, 1) + 0.5, 0, 1);
}

/** The border band's width at the piece's own size: its corners and edges, or its rim. */
export function bandWidth(component: UiComponent): number {
  return component.scaling === "nine-slice" ? component.border : Math.min(component.width, component.height) * RIM_SHARE;
}

/** How far a pixel's centre is inside the outline, in pixels of the picture; below 0 outside. */
function insideDistance(component: UiComponent, width: number, height: number, x: number, y: number, scale: number): number {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const dx = Math.abs(x + 0.5 - halfWidth);
  const dy = Math.abs(y + 0.5 - halfHeight);
  if (component.shape === "circle") {
    const radius = Math.min(halfWidth, halfHeight);
    return (1 - Math.hypot(dx / halfWidth, dy / halfHeight)) * radius;
  }
  const rounding = component.shape === "rounded" ? roundingOf(component) * scale : 0;
  const px = dx - (halfWidth - rounding);
  const py = dy - (halfHeight - rounding);
  const outside = Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - rounding;
  return -outside;
}

function roundingOf(component: UiComponent): number {
  return component.scaling === "nine-slice" ? component.border : Math.min(component.width, component.height) * ROUNDING_SHARE;
}
