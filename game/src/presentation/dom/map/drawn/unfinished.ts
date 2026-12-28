import type { Picture, Rgb } from "../../../picture";
import type { Spot } from "../../../space/spot";
import { inkOf, meanRound } from "./ink";
import type { TimedSpot } from "./penTimes";
import { penAt, timed, whenInked } from "./penTimes";
import { penWay } from "./penWay";
import { whenWashed } from "./washes";

/** The ink before the colours are laid over it. */
const INK: Rgb = [38, 24, 15];
/** Seconds that a line takes to be there where the pen passes, and colours to soak in. */
const SOAKS = { ink: 0.05, wash: 0.55 } as const;

/** What differs less than this between two pictures, of 255, in the mean of what lies up to so many points round, is only how each was packed; from the second on it is something new. */
const DIFFERS = { from: 6, new: 12, round: 3 } as const;

/** A part of a painted picture as it is being drawn on one that was there before: over the finished one it lays the one before, and on that the lines drawn so far, wherever the colours haven't got yet. */
export class Unfinished {
  /** Seconds until it is all there, and until the pen has nothing left to draw. */
  readonly takes: number;
  readonly penTakes: number;
  private readonly before: Picture;
  /** How much of each point is still to be drawn, from 0 to 1, and its lines. */
  private readonly isNew: Float32Array;
  private readonly ink: Float32Array;
  private readonly way: readonly TimedSpot[];
  private readonly inked: Float32Array;
  private readonly washed: Float32Array;
  private readonly made: Picture;

  /** `before`: the same part as it was, bare parchment where this is to be drawn. */
  constructor(finished: Picture, before: Picture) {
    const { width, height } = finished;
    this.before = before;
    this.isNew = whatIsNew(finished, before);
    this.ink = inkOf(finished).map((ink, at) => ink * (this.isNew[at] as number));
    this.way = timed(penWay(this.ink, width, height));
    this.penTakes = this.way.at(-1)?.at ?? 0;
    this.inked = whenInked(this.way, width, height);
    this.washed = whenWashed(this.inked, width, height);
    this.takes = this.washed.reduce((last, at) => Math.max(last, at), 0) + SOAKS.wash;
    this.made = { width, height, pixels: new Uint8ClampedArray(width * height * 4) };
  }

  /** What lies over the finished picture after so many seconds. The same picture is filled anew each time. */
  at(seconds: number): Picture {
    const { before: { pixels: before }, isNew, ink, inked, washed, made } = this;
    const { pixels } = made;
    for (let at = 0, point = 0; at < ink.length; at += 1, point += 4) {
      const left = (isNew[at] as number) * (1 - share((seconds - (washed[at] as number)) / SOAKS.wash));
      pixels[point + 3] = (before[point + 3] as number) * left;
      if (left === 0) continue;
      const drawn = (ink[at] as number) * share((seconds - (inked[at] as number)) / SOAKS.ink);
      for (let colour = 0; colour < 3; colour += 1) {
        const was = before[point + colour] as number;
        pixels[point + colour] = was + ((INK[colour] as number) - was) * drawn;
      }
    }
    return made;
  }

  /** When the colours have got to a spot. */
  washedAt({ x, y }: Spot): number {
    const { width, height } = this.made;
    const [column, row] = [Math.min(width - 1, Math.max(0, Math.round(x))), Math.min(height - 1, Math.max(0, Math.round(y)))];
    return (this.washed[row * width + column] ?? 0) + SOAKS.wash;
  }

  /** Where the pen is then, on the picture; null once there is nothing left for it to draw. */
  penAt(seconds: number): (Spot & { readonly lifted: boolean }) | null {
    return penAt(this.way, seconds);
  }
}

const share = (part: number): number => (part <= 0 ? 0 : part >= 1 ? 1 : part);

/** How much of each point of a picture is new beside the one before, from 0 to 1. */
function whatIsNew({ width, height, pixels }: Picture, { pixels: before }: Picture): Float32Array {
  const differs = new Float32Array(width * height);
  for (let at = 0; at < differs.length; at += 1) {
    for (let colour = at * 4; colour < at * 4 + 3; colour += 1) differs[at] = Math.max(differs[at] as number, Math.abs((pixels[colour] as number) - (before[colour] as number)));
  }
  return meanRound(differs, width, height, DIFFERS.round).map((by) => share((by - DIFFERS.from) / (DIFFERS.new - DIFFERS.from)));
}
