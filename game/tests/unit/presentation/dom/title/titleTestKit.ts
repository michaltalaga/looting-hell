import { vi } from "vitest";
import type { FrameClock } from "../../../../../src/presentation/dom/title/particleField";

/** A frame clock the test cranks by hand. */
export class ManualFrames implements FrameClock {
  private pending: ((timeMs: number) => void)[] = [];
  private now = 0;

  next(callback: (timeMs: number) => void): void {
    this.pending.push(callback);
  }

  /** Runs the frames asked for so far, a step of ms after the last. */
  tick(ms = 16): void {
    this.now += ms;
    const due = this.pending;
    this.pending = [];
    for (const callback of due) callback(this.now);
  }

  run(frames: number, ms = 16): void {
    for (let i = 0; i < frames; i++) this.tick(ms);
  }

  get waiting(): number {
    return this.pending.length;
  }
}

/** A 2D context that takes any drawing call and counts them, as jsdom draws nothing. */
export function countingContext(): { context: CanvasRenderingContext2D; calls: () => number } {
  let calls = 0;
  const context = new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, key) => (key in target ? target[key] : () => calls++),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });
  return { context: context as unknown as CanvasRenderingContext2D, calls: () => calls };
}

/** Gives every canvas in the page the counting context. */
export function stubCanvases(): () => number {
  const { context, calls } = countingContext();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => context) as unknown as HTMLCanvasElement["getContext"]);
  return calls;
}
