import { fraction } from "../battle/fraction";

export type Point = readonly [x: number, y: number];

/** The pen's broad tip, held aslant: strokes across it come out thick, along it thin. For a stroke of width 1, in pixels. */
const TIP: Point = [0.7, -0.34];
/** The tip's own thickness, which even the thinnest stroke has. */
const TIP_EDGE: Point = [0.2, 0.3];
/** How many times along a stroke its width is worked out. */
const SAMPLES = 10;
/** How far a stroke bows out in its middle, and how unevenly its edges run, at most, in pixels. */
const BOW = 0.45;
const UNEVEN = 0.14;

/** The outline of one stroke of a quill, fuller in its middle than at its ends. Strokes with other keys are bent and frayed in other ways. */
export function penStroke([x0, y0]: Point, [x1, y1]: Point, width: number, key: number): string {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const along: Point = [(x1 - x0) / length, (y1 - y0) / length];
  const stray = (n: number, by: number) => (fraction(key * 100 + n) - 0.5) * 2 * by;
  const edge = (side: 1 | -1) =>
    Array.from({ length: SAMPLES + 1 }, (_, i): Point => {
      const t = i / SAMPLES;
      const half = width * pressure(t) * across(TIP, along) + across(TIP_EDGE, along) + stray(side * (i + 1), UNEVEN);
      const off = stray(0, BOW) * 4 * t * (1 - t) + side * half;
      return [x0 + along[0] * length * t - along[1] * off, y0 + along[1] * length * t + along[0] * off];
    });
  return closedCurve([...edge(1), ...edge(-1).reverse()]);
}

/** A closed line that bends at each point instead of turning a corner there. */
export function closedCurve(points: readonly Point[]): string {
  const at = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const between = ([x0, y0]: Point, [x1, y1]: Point): Point => [(x0 + x1) / 2, (y0 + y1) / 2];
  const bends = points.map((point, i) => `Q${at(point)} ${at(between(point, points[(i + 1) % points.length]!))}`);
  return `M${at(between(points.at(-1)!, points[0]!))}${bends.join("")}Z`;
}

/** How hard the pen is pressed on its way, from 0 at a stroke's start to 1 at its end. */
const pressure = (t: number): number => 0.55 + 0.6 * Math.sin(Math.PI * (t * 0.86 + 0.12));

/** How wide something is, seen along a direction. */
const across = ([x, y]: Point, along: Point): number => Math.abs(x * along[1] - y * along[0]);

/** The outline of what is drawn in pixel art: rows of its pixels, `#` where there is ink. A unit is one of its pixels. */
export function pixelInk(rows: readonly string[], left = 0, top = 0): string {
  return rows.flatMap((row, y) => [...row.matchAll(/#+/g)].map(({ index, 0: run }) => `M${left + index} ${top + y}h${run.length}v1h-${run.length}Z`)).join("");
}
