import type { Picture, Rgb } from "../../../picture";
import type { Spot } from "../../../space/spot";
import type { Hand } from "./hands";
import { BRUSH, PEN } from "./hands";
import { inkOf, meanRound } from "./ink";
import { whenPainted } from "./painted";
import { wayOver } from "./wayOver";
import type { TimedSpot } from "./wayTimes";
import { spotAt, timed, whenReached } from "./wayTimes";
import type { Work } from "./work";

/** The ink before the colours are laid over it. */
const INK: Rgb = [38, 24, 15];
/** Seconds that a line takes to be there where the pen passes; that paint takes to lie where the brush does; and that it takes to dry, until which all it shows is one wet colour run into the next. */
const TAKES = { ink: 0.05, paint: 0.14, drying: 1.1 } as const;
/** So far do wet colours run into each other, in points. */
const RUNS = 9;
/** What differs less than this between two pictures, of 255, in the mean of what lies up to so many points round, is only how each was packed; from the second on it is something new. */
const DIFFERS = { from: 6, new: 12, round: 3 } as const;

/** A part of a painted picture as it is being made on one that was there before: first a pen draws all its lines, then a brush lays the colours on. What is seen of that lies over the finished picture, and has gone once the paint is dry. */
export class Unfinished {
  /** What the pen does, and what the brush does after it, each in seconds of its own. */
  readonly pen: Work;
  readonly brush: Work;
  private readonly before: Picture;
  /** How much of each point is still to be made, from 0 to 1, its lines, and its colours while they are wet. */
  private readonly isNew: Float32Array;
  private readonly ink: Float32Array;
  private readonly wet: readonly Float32Array[];
  private readonly inked: Float32Array;
  private readonly painted: Float32Array;
  private readonly made: Picture;

  /** `before`: the same part as it was, bare parchment where this is to be drawn. */
  constructor(finished: Picture, before: Picture) {
    const { width, height } = finished;
    this.before = before;
    this.isNew = whatIsNew(finished, before);
    this.ink = inkOf(finished).map((ink, at) => ink * (this.isNew[at] as number));
    this.wet = [0, 1, 2].map((colour) => meanRound(this.isNew.map((_, at) => finished.pixels[at * 4 + colour] as number), width, height, RUNS));
    const work = (toDo: Float32Array, hand: Hand) => {
      const way = timed(wayOver(toDo, width, height, hand), hand);
      return { way, reached: whenReached(way, width, height, hand.tip) };
    };
    const [pen, brush] = [work(this.ink, PEN), work(this.isNew, BRUSH)];
    [this.pen, this.brush] = [along(pen.way), along(brush.way)];
    this.inked = pen.reached;
    this.painted = whenPainted(brush.reached, width, height);
    this.made = { width, height, pixels: new Uint8ClampedArray(width * height * 4) };
  }

  /** What lies over the finished picture once the pen has been at work for so many seconds and the brush for so many, less than none before it is. The same picture is filled anew each time. */
  at(pen: number, brush: number): Picture {
    const { before: { pixels: before }, isNew, ink, wet, inked, painted, made } = this;
    const { pixels } = made;
    for (let at = 0, point = 0; at < ink.length; at += 1, point += 4) {
      const since = brush - (painted[at] as number);
      const left = (isNew[at] as number) * (1 - share((since - TAKES.paint) / TAKES.drying));
      pixels[point + 3] = (before[point + 3] as number) * left;
      if (left === 0) continue;
      const laid = share(since / TAKES.paint);
      const drawn = (ink[at] as number) * share((pen - (inked[at] as number)) / TAKES.ink);
      for (let colour = 0; colour < 3; colour += 1) {
        const was = before[point + colour] as number;
        const under = was + (((wet[colour] as Float32Array)[at] as number) - was) * laid;
        pixels[point + colour] = under + ((INK[colour] as number) - under) * drawn;
      }
    }
    return made;
  }

  /** How long the brush has been at work when a spot is painted and dry. */
  dryAt({ x, y }: Spot): number {
    const { width, height } = this.made;
    const [column, row] = [Math.min(width - 1, Math.max(0, Math.round(x))), Math.min(height - 1, Math.max(0, Math.round(y)))];
    return (this.painted[row * width + column] ?? 0) + TAKES.paint + TAKES.drying;
  }

  /** How long the brush has been at work when all is dry. */
  get isDryAt(): number {
    return this.brush.takes + TAKES.paint + TAKES.drying;
  }
}

/** The work of a tool that goes this way. */
const along = (way: readonly TimedSpot[]): Work => ({ takes: way.at(-1)?.at ?? 0, spotAt: (seconds) => spotAt(way, seconds) });
const share = (part: number): number => (part <= 0 ? 0 : part >= 1 ? 1 : part);

/** How much of each point of a picture is new beside the one before, from 0 to 1. */
function whatIsNew({ width, height, pixels }: Picture, { pixels: before }: Picture): Float32Array {
  const differs = new Float32Array(width * height);
  for (let at = 0; at < differs.length; at += 1) {
    for (let colour = at * 4; colour < at * 4 + 3; colour += 1) differs[at] = Math.max(differs[at] as number, Math.abs((pixels[colour] as number) - (before[colour] as number)));
  }
  return meanRound(differs, width, height, DIFFERS.round).map((by) => share((by - DIFFERS.from) / (DIFFERS.new - DIFFERS.from)));
}
