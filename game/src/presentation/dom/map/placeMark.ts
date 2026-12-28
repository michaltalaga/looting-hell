import type { Point } from "../ink";
import { closedCurve, pixelInk } from "../ink";
import { svgDrawing } from "../svgDrawing";

const SIZE = 24;
/** From the outside in: what sets it off from the picture, bare parchment, the ring round the town and the town. Each is as far across as this, and drawn by hand, so never quite round. */
const ROUND = [
  { name: "edge", radius: 11.2 },
  { name: "bare", radius: 9.8 },
  { name: "ring", radius: 7.4 },
  { name: "gap", radius: 5.9 },
  { name: "town", radius: 4.7 },
] as const;
const CORNERS = 9;
const UNEVEN = 0.035;

const PIXEL_SIZE = 9;
const PIXELS = {
  edge: ["..#####..", ".#.....#.", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", ".#.....#.", "..#####.."],
  bare: [".........", "..#####..", ".##...##.", ".#.....#.", ".#.....#.", ".#.....#.", ".##...##.", "..#####..", "........."],
  town: [".........", ".........", "...###...", "..#####..", "..#####..", "..#####..", "...###...", ".........", "........."],
} as const;

/** How maps marked a town about the year 1500: a red dot in a ring of ink. */
export function placeMark(): readonly [inInk: SVGSVGElement, inPixels: SVGSVGElement] {
  return [
    drawn(SIZE, ROUND.map(({ name, radius }) => [name, ringOf(radius)] as const), "in-ink"),
    drawn(PIXEL_SIZE, Object.entries(PIXELS).map(([name, rows]) => [name, pixelInk(rows)] as const), "in-pixels"),
  ];
}

function drawn(size: number, parts: readonly (readonly [name: string, path: string])[], className: string): SVGSVGElement {
  const svg = svgDrawing(size, size, parts.map(([, path]) => path), { class: className });
  for (const [index, [name]] of parts.entries()) svg.children[index]?.classList.add(name);
  return svg;
}

/** Round the middle, a little nearer to it here and a little further there. */
function ringOf(radius: number): string {
  return closedCurve(Array.from({ length: CORNERS }, (_, index): Point => {
    const turn = (index / CORNERS) * 2 * Math.PI;
    // What bends at points lies a little within them.
    const far = (radius / Math.cos(Math.PI / CORNERS) ** 0.5) * (1 + UNEVEN * Math.sin(turn * 2 + radius));
    return [SIZE / 2 + Math.cos(turn) * far, SIZE / 2 + Math.sin(turn) * far];
  }));
}
