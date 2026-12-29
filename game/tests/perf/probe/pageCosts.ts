import type { AskedFile } from "../loadedFiles.ts";

/**
 * Runs in the page: times a fixed piece of JavaScript, a game's kind of work (4×4 matrix products), so a frame's
 * time measured on one machine can be compared with a baseline measured on another. Returns the fastest run's ms:
 * other work on the machine only ever slows a run down, and the runs are spread out so a burst of it can't slow them all.
 * Playwright sends this function to the page as text, so everything it uses is declared inside it.
 */
export async function speedTest(): Promise<number> {
  const PRODUCTS_PER_RUN = 200_000;
  const RUNS = 10;
  const PAUSE_MS = 100;
  const SIZE = 4;
  const a = new Float32Array(SIZE * SIZE).map((_, i) => i * 0.01);
  const b = new Float32Array(SIZE * SIZE).map((_, i) => 1 - i * 0.01);
  const out = new Float32Array(SIZE * SIZE);
  const multiply = () => {
    for (let row = 0; row < SIZE; row++)
      for (let column = 0; column < SIZE; column++) {
        let sum = 0;
        for (let k = 0; k < SIZE; k++) sum += (a[row * SIZE + k] ?? 0) * (b[k * SIZE + column] ?? 0);
        out[row * SIZE + column] = sum;
      }
  };
  const run = () => {
    const start = performance.now();
    for (let i = 0; i < PRODUCTS_PER_RUN; i++) multiply();
    return performance.now() - start;
  };
  run(); // warms up the compiler
  let fastest = Infinity;
  for (let i = 0; i < RUNS; i++) {
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    fastest = Math.min(fastest, run());
  }
  return fastest;
}

/**
 * Runs in the page, and in each thread beside it: every file asked for from its own site, the page itself included.
 * Files from elsewhere (web fonts) are left out: a cloud session can't reach them, CI can.
 */
export function askedFiles(): AskedFile[] {
  const entries = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")] as PerformanceResourceTiming[];
  return entries
    .filter((entry) => new URL(entry.name).origin === location.origin)
    .map((entry) => ({
      address: entry.name,
      bytes: entry.decodedBodySize,
      // A file out of the cache takes nothing from the server, one it was only asked about a few headers.
      downloaded: entry.transferSize > 0 && entry.transferSize >= entry.encodedBodySize,
      at: performance.timeOrigin + entry.startTime,
    }));
}
