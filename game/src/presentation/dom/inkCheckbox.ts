import { el } from "./elements";
import { penStroke, pixelInk } from "./ink";
import "./inkCheckbox.css";
import { svgDrawing } from "./svgDrawing";

const SIZE = 28;
/** A square drawn in four strokes that run on past its corners, then the two that cross it out, the second one far over its edge. */
const BOX = [
  penStroke([3, 6.2], [24.4, 5.6], 1.1, 1),
  penStroke([23.4, 4.6], [23.2, 26], 1.15, 2),
  penStroke([24.6, 25], [2.6, 24.8], 1.1, 3),
  penStroke([4, 26], [4.2, 4.8], 1.15, 4),
];
const CROSS = [
  penStroke([4.5, 7], [24, 25.5], 2.3, 5),
  penStroke([27, 1.6], [3.4, 26], 1.9, 6),
];

const PIXEL_SIZE = 14;
const PIXEL_BOX = pixelInk([
  "..............",
  "..............",
  ".############.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".#..........#.",
  ".############.",
]);
const PIXEL_CROSS = pixelInk([
  "............#.",
  "...........##.",
  "..........##..",
  "..##.....##...",
  "..###...##....",
  "...###.##.....",
  "....####......",
  ".....###......",
  "....#####.....",
  "...##.###.....",
  "..##...###....",
  "..#.....##....",
  "..............",
  "..............",
]);

/** A checkbox inked by hand: a square, crossed out once it is ticked. The browser's own lies over it unseen and does the work. */
export class InkCheckbox {
  readonly input = el("input", { attrs: { type: "checkbox" } });
  readonly element: HTMLElement;

  constructor(onChange: (checked: boolean) => void) {
    this.input.addEventListener("change", () => onChange(this.input.checked));
    this.element = el("span", { className: "ink-checkbox" }, this.input, crossedBox(SIZE, BOX, CROSS, "in-ink"), crossedBox(PIXEL_SIZE, [PIXEL_BOX], [PIXEL_CROSS], "in-pixels"));
  }
}

function crossedBox(size: number, box: readonly string[], cross: readonly string[], className: string): SVGSVGElement {
  const svg = svgDrawing(size, size, [...box, ...cross], { class: className });
  for (const stroke of [...svg.children].slice(box.length)) stroke.classList.add("cross");
  return svg;
}
