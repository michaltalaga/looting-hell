import type { FrameSample } from "./probe/frameProbe.ts";

/** What a page costs once it has loaded: a typical frame's drawing and JavaScript time, and what loading it took. */
export interface Measurement {
  /** WebGL draw calls in a typical frame. */
  readonly drawCalls: number;
  /** Triangles drawn in a typical frame, instances counted. */
  readonly triangles: number;
  /** JavaScript time of a typical frame, in ms, on the machine that measured it. */
  readonly frameCpuMs: number;
  /** Shader programs the page linked while it loaded, each a cost of loading. */
  readonly shaderPrograms: number;
  /** Bytes of every file the page loaded, after unpacking. */
  readonly bytesLoaded: number;
  /** How long the fixed speed test took on the machine that measured it, in ms, to compare `frameCpuMs` across machines. */
  readonly speedTestMs: number;
}

/** What the page reported, before it is reduced to a typical frame. */
export interface PageReport {
  readonly frames: readonly FrameSample[];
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

/** Reduces a page's report to a typical frame: the median of each of its frames' counts. */
export function summarize(report: PageReport): Measurement {
  return {
    drawCalls: median(report.frames.map((frame) => frame.drawCalls)),
    triangles: median(report.frames.map((frame) => frame.triangles)),
    frameCpuMs: median(report.frames.map((frame) => frame.cpuMs)),
    shaderPrograms: report.shaderPrograms,
    bytesLoaded: report.bytesLoaded,
    speedTestMs: report.speedTestMs,
  };
}
