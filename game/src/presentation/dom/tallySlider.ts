import { el } from "./elements";
import { penStroke, pixelInk } from "./ink";
import { svgDrawing } from "./svgDrawing";
import "./tallySlider.css";

const STROKES = 20;

/** One stroke of the tally, in the middle of its own twentieth of the width, as it is drawn while it counts and while it doesn't. */
interface Stroke {
  readonly counted: string;
  readonly uncounted: string;
}

const PEN = { width: 130, height: 24 };
/** Strokes lean a little to the left, each on its own. */
const LEAN = 1.2;
const PEN_STROKES = Array.from({ length: STROKES }, (_, i): Stroke => {
  const x = ((i + 0.5) / STROKES) * PEN.width;
  const drawn = (tall: number, width: number) => penStroke([x - LEAN / 2, (PEN.height - tall) / 2], [x + LEAN / 2, (PEN.height + tall) / 2], width, i + 1);
  return { counted: drawn(15.5, 1.4), uncounted: drawn(13, 0.8) };
});

/** The strokes in pixel art, in fine pixels like the small coin's: upright, as at this size a leaning one is a broken one, but no two neighbours alike. */
const PIXELS = { width: 60, height: 12, apart: 3 };
/** Where a stroke begins and how long it is, taking turns. */
const PIXEL_TURNS: readonly Readonly<Record<keyof Stroke, readonly [top: number, long: number]>>[] = [
  { counted: [1, 9], uncounted: [3, 6] },
  { counted: [2, 8], uncounted: [2, 7] },
  { counted: [2, 9], uncounted: [3, 7] },
  { counted: [1, 8], uncounted: [2, 6] },
];
const PIXEL_STROKES = Array.from({ length: STROKES }, (_, i): Stroke => {
  const turn = PIXEL_TURNS[i % PIXEL_TURNS.length]!;
  const drawn = ([top, long]: readonly [number, number]) => pixelInk(Array.from({ length: long }, () => "#"), i * PIXELS.apart + 1, top);
  return { counted: drawn(turn.counted), uncounted: drawn(turn.uncounted) };
});

/** A slider that is a tally: strokes of a quill, as many of them counted off as its value says. The browser's own slider lies over them unseen, so that it is dragged, clicked and moved by keys like any other. */
export class TallySlider {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  private readonly drawings = [
    { strokes: PEN_STROKES, svg: svgDrawing(PEN.width, PEN.height, PEN_STROKES.map(({ uncounted }) => uncounted), { class: "in-ink" }) },
    { strokes: PIXEL_STROKES, svg: svgDrawing(PIXELS.width, PIXELS.height, PIXEL_STROKES.map(({ uncounted }) => uncounted), { class: "in-pixels" }) },
  ];

  /** From nothing to `most`, a stroke at a time. */
  constructor(most: number, attrs: Readonly<Record<string, string>> = {}) {
    this.input = el("input", { attrs: { type: "range", min: "0", max: String(most), step: String(most / STROKES), ...attrs } });
    this.input.addEventListener("input", () => this.count());
    this.element = el("span", { className: "tally-slider" }, this.input, ...this.drawings.map(({ svg }) => svg));
    this.show(0);
  }

  show(value: number): void {
    this.input.value = String(value);
    this.count();
  }

  private count(): void {
    const counted = Math.round((Number(this.input.value) / Number(this.input.max)) * STROKES);
    for (const { strokes, svg } of this.drawings) {
      for (const [i, path] of [...svg.children].entries()) {
        path.classList.toggle("counted", i < counted);
        path.setAttribute("d", strokes[i]![i < counted ? "counted" : "uncounted"]);
      }
    }
  }
}
