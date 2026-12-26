import { el } from "./elements";
import { penStroke, pixelInk, type Point } from "./ink";
import { svgDrawing } from "./svgDrawing";
import "./tallySlider.css";

const STROKES = 20;
/** Where the handle can stand: before the first stroke, and on each of them. Each has as much of the slider's width. */
const STOPS = STROKES + 1;

/** One stroke of the tally, in the middle of its stop, as it is drawn while it counts and while it doesn't. */
interface Stroke {
  readonly counted: string;
  readonly uncounted: string;
}

const strokes = (draw: (nth: number) => Stroke): readonly Stroke[] => Array.from({ length: STROKES }, (_, i) => draw(i + 1));

/** The strokes of a quill: broad and tall once counted, a hair's breadth until then. */
const PEN = { apart: 8, height: 30 };
/** Strokes lean a little to the left. */
const LEAN = 2;
const PEN_STROKES = strokes((nth) => {
  const x = (nth + 0.5) * PEN.apart;
  const drawn = (tall: number, width: number) => penStroke([x - LEAN / 2, (PEN.height - tall) / 2], [x + LEAN / 2, (PEN.height + tall) / 2], width, nth);
  return { counted: drawn(22, 2.3), uncounted: drawn(13, 0.7) };
});

/** The strokes in pixel art, in fine pixels like the small coin's: upright, as at this size a leaning one is a broken one, but no two neighbours alike. */
const PIXELS = { apart: 4, height: 15 };
/** Where a stroke begins and how long it is, taking turns. */
const PIXEL_TURNS: readonly Readonly<Record<keyof Stroke, readonly [top: number, long: number]>>[] = [
  { counted: [2, 11], uncounted: [5, 6] },
  { counted: [3, 10], uncounted: [4, 6] },
  { counted: [3, 11], uncounted: [5, 5] },
  { counted: [2, 10], uncounted: [4, 7] },
];
const PIXEL_STROKES = strokes((nth) => {
  const turn = PIXEL_TURNS[nth % PIXEL_TURNS.length]!;
  const drawn = ([top, long]: readonly [number, number], across: string) => pixelInk(Array.from({ length: long }, () => across), nth * PIXELS.apart, top);
  return { counted: drawn(turn.counted, ".##."), uncounted: drawn(turn.uncounted, "..#.") };
});

/** The handle, a lozenge that the pen has outlined. */
const HANDLE = { width: 18, height: 30 };
const CORNERS: readonly Point[] = [[9, 1.5], [16, 15], [9, 28.5], [2, 15]];
const HANDLE_FILL = `M${CORNERS.map((corner) => corner.join(" ")).join("L")}Z`;
const HANDLE_EDGES = CORNERS.map((corner, i) => penStroke(corner, CORNERS[(i + 1) % CORNERS.length]!, 1.1, i + 1));

const PIXEL_HANDLE = { width: 8, height: 15 };
const PIXEL_HANDLE_FILL = pixelInk([
  "........",
  "...##...",
  "...##...",
  "...##...",
  "..####..",
  "..####..",
  ".######.",
  ".######.",
  ".######.",
  "..####..",
  "..####..",
  "...##...",
  "...##...",
  "...##...",
]);
const PIXEL_HANDLE_EDGE = pixelInk([
  "...##...",
  "..#..#..",
  "..#..#..",
  "..#..#..",
  ".#....#.",
  ".#....#.",
  "#......#",
  "#......#",
  "#......#",
  ".#....#.",
  ".#....#.",
  "..#..#..",
  "..#..#..",
  "..#..#..",
  "...##...",
]);

/** A slider that is a tally: strokes of a quill, as many of them counted off as its value says, and a handle on the last of these. The browser's own slider lies over them unseen, so that it is dragged, clicked and moved by keys like any other. */
export class TallySlider {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  private readonly tallies = [
    { strokes: PEN_STROKES, svg: tally(PEN, PEN_STROKES, "in-ink") },
    { strokes: PIXEL_STROKES, svg: tally(PIXELS, PIXEL_STROKES, "in-pixels") },
  ];

  /** From nothing to `most`, a stroke at a time. */
  constructor(most: number, attrs: Readonly<Record<string, string>> = {}) {
    this.input = el("input", { attrs: { type: "range", min: "0", max: String(most), step: String(most / STROKES), ...attrs } });
    this.input.addEventListener("input", () => this.count());
    const handle = el(
      "span",
      { className: "tally-handle" },
      outlined(HANDLE, HANDLE_FILL, HANDLE_EDGES, "in-ink"),
      outlined(PIXEL_HANDLE, PIXEL_HANDLE_FILL, [PIXEL_HANDLE_EDGE], "in-pixels"),
    );
    this.element = el("span", { className: "tally-slider" }, this.input, ...this.tallies.map(({ svg }) => svg), handle);
    this.element.style.setProperty("--stops", String(STOPS));
    this.show(0);
  }

  show(value: number): void {
    this.input.value = String(value);
    this.count();
  }

  private count(): void {
    const counted = Math.round((Number(this.input.value) / Number(this.input.max)) * STROKES);
    this.element.style.setProperty("--counted", String(counted));
    for (const { strokes, svg } of this.tallies) {
      for (const [i, path] of [...svg.children].entries()) {
        path.classList.toggle("counted", i < counted);
        path.setAttribute("d", strokes[i]![i < counted ? "counted" : "uncounted"]);
      }
    }
  }
}

const tally = ({ apart, height }: { readonly apart: number; readonly height: number }, drawn: readonly Stroke[], className: string): SVGSVGElement => svgDrawing(STOPS * apart, height, drawn.map(({ uncounted }) => uncounted), { class: `tally-strokes ${className}` });

function outlined({ width, height }: { readonly width: number; readonly height: number }, fill: string, edges: readonly string[], className: string): SVGSVGElement {
  const svg = svgDrawing(width, height, [fill, ...edges], { class: className });
  svg.children[0]!.classList.add("handle-fill");
  return svg;
}
