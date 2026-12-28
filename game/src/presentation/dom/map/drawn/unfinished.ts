import type { Picture, Rgb } from "../../../picture";
import type { Spot } from "../../coverings";
import { inkOf } from "./ink";
import type { TimedSpot } from "./penTimes";
import { penAt, timed, whenInked } from "./penTimes";
import { penWay } from "./penWay";
import { whenWashed } from "./washes";

/** The ink before the colours are laid over it. */
const INK: Rgb = [38, 24, 15];
/** Seconds that a line takes to be there where the pen passes, and colours to soak in. */
const SOAKS = { ink: 0.05, wash: 0.55 } as const;

/** A part of a painted picture as it is being drawn: over the finished one it lays the bare parchment, and on that the lines drawn so far, wherever the colours haven't got yet. */
export class Unfinished {
  /** Seconds until it is all there, and until the pen has nothing left to draw. */
  readonly takes: number;
  readonly penTakes: number;
  private readonly bare: Picture;
  private readonly ink: Float32Array;
  private readonly way: readonly TimedSpot[];
  private readonly inked: Float32Array;
  private readonly washed: Float32Array;
  private readonly made: Picture;

  /** `bare`: the same part with nothing drawn on it, see-through where nothing is to be. */
  constructor(finished: Picture, bare: Picture) {
    const { width, height } = finished;
    this.bare = bare;
    this.ink = inkOf(finished).map((ink, at) => (ink * (bare.pixels[at * 4 + 3] as number)) / 255);
    this.way = timed(penWay(this.ink, width, height));
    this.penTakes = this.way.at(-1)?.at ?? 0;
    this.inked = whenInked(this.way, width, height);
    this.washed = whenWashed(this.inked, width, height);
    this.takes = this.washed.reduce((last, at) => Math.max(last, at), 0) + SOAKS.wash;
    this.made = { width, height, pixels: new Uint8ClampedArray(width * height * 4) };
  }

  /** What lies over the finished picture after so many seconds. The same picture is filled anew each time. */
  at(seconds: number): Picture {
    const { bare: { pixels: bare }, ink, inked, washed, made } = this;
    const { pixels } = made;
    for (let at = 0, point = 0; at < ink.length; at += 1, point += 4) {
      const left = 1 - share((seconds - (washed[at] as number)) / SOAKS.wash);
      const drawn = (ink[at] as number) * share((seconds - (inked[at] as number)) / SOAKS.ink);
      pixels[point] = (bare[point] as number) + (INK[0] - (bare[point] as number)) * drawn;
      pixels[point + 1] = (bare[point + 1] as number) + (INK[1] - (bare[point + 1] as number)) * drawn;
      pixels[point + 2] = (bare[point + 2] as number) + (INK[2] - (bare[point + 2] as number)) * drawn;
      pixels[point + 3] = (bare[point + 3] as number) * left;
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
