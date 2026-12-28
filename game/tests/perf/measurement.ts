import type { FrameSample } from "./probe/frameProbe.ts";

/** What a page costs once it has loaded: a typical frame's drawing and JavaScript time, and what loading it took. */
export interface Measurement {
  /** WebGL draw calls in a typical frame. */
  readonly drawCalls: number;
  /** Triangles drawn in a typical frame, instances counted. */
  readonly triangles: number;
  /**
   * CPU time the page's main thread spent in an average frame, in ms, on the machine that measured it: the page's
   * JavaScript and the browser's work for it, but not time spent waiting, such as for drawing on the CPU in CI.
   */
  readonly frameCpuMs: number;
  /** How long the page worked at making things ready before it could show them, such as fighters' moves, in ms, on that machine. */
  readonly makingReadyMs: number;
  /** Shader programs the page linked while it loaded, each a cost of loading. */
  readonly shaderPrograms: number;
  /** Bytes of every file the page and the threads beside it loaded, after unpacking. */
  readonly bytesLoaded: number;
  /** How long the fixed speed test took on the machine that measured it, in ms, to compare times across machines. */
  readonly speedTestMs: number;
}

/** What the page reported, before it is reduced to a typical frame. */
export interface PageReport {
  readonly frames: readonly FrameSample[];
  /** CPU time the page's main thread spent while those frames ran, in ms. */
  readonly mainThreadMs: number;
  readonly makingReadyMs: number;
  readonly shaderPrograms: number;
  readonly bytesLoaded: number;
  readonly speedTestMs: number;
}

/** The middle value, which a few slow frames (a pause to collect garbage) don't move. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError("no values to take the median of");
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Reduces a page's report to a typical frame: the median of each of its frames' counts, and its average CPU time. */
export function summarize(report: PageReport): Measurement {
  return {
    drawCalls: median(report.frames.map((frame) => frame.drawCalls)),
    triangles: median(report.frames.map((frame) => frame.triangles)),
    frameCpuMs: report.mainThreadMs / report.frames.length,
    makingReadyMs: report.makingReadyMs,
    shaderPrograms: report.shaderPrograms,
    bytesLoaded: report.bytesLoaded,
    speedTestMs: report.speedTestMs,
  };
}
