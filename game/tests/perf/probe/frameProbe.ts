/** What one animation frame cost: its WebGL draw calls, the triangles they drew and the JavaScript time it took. */
export interface FrameSample {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly cpuMs: number;
}

/** What the probe has counted in the page since it started, or since `restart`. */
export interface FrameProbe {
  /** Forgets the frames seen so far, so loading and warming up don't count. */
  restart(): void;
  /** Every frame finished since the last restart. */
  frames(): FrameSample[];
  /** Shader programs linked since the page started loading. */
  shaderPrograms(): number;
}

declare global {
  interface Window {
    frameProbe?: FrameProbe;
  }
}

/**
 * Runs in the page before its own scripts (Playwright's `addInitScript`), so it knows no engine: it counts
 * the calls the page makes to WebGL and times the animation frame callbacks, where a game draws and thinks.
 * Playwright sends this function to the page as text, so everything it uses is declared inside it.
 */
export function installFrameProbe(): void {
  const TRIANGLES = 4;
  const TRIANGLE_STRIP = 5;
  const TRIANGLE_FAN = 6;
  const VERTICES_PER_TRIANGLE = 3;
  /** How many resources the page may load before the browser stops listing them: more than any page here loads. */
  const RESOURCE_ENTRIES = 100_000;

  const empty = () => ({ drawCalls: 0, triangles: 0, cpuMs: 0 });
  let finished: FrameSample[] = [];
  let current = empty();
  let currentTick = -1;
  let programs = 0;

  const trianglesIn = (mode: number, vertices: number): number => {
    if (mode === TRIANGLES) return Math.floor(vertices / VERTICES_PER_TRIANGLE);
    if (mode === TRIANGLE_STRIP || mode === TRIANGLE_FAN) return Math.max(0, vertices - 2);
    return 0;
  };
  const countDraw = (mode: number, vertices: number, instances: number): void => {
    current.drawCalls += 1;
    current.triangles += trianglesIn(mode, vertices) * instances;
  };
  const before = (prototype: object, name: string, count: (args: number[]) => void): void => {
    const methods = prototype as Record<string, (...args: unknown[]) => unknown>;
    const original = methods[name];
    if (!original) return;
    methods[name] = function(this: unknown, ...args: unknown[]) {
      count(args as number[]);
      return original.apply(this, args);
    };
  };

  for (const context of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    before(context, "drawArrays", ([mode = 0, , vertices = 0]) => countDraw(mode, vertices, 1));
    before(context, "drawElements", ([mode = 0, vertices = 0]) => countDraw(mode, vertices, 1));
    before(context, "linkProgram", () => (programs += 1));
  }
  before(WebGL2RenderingContext.prototype, "drawArraysInstanced", ([mode = 0, , vertices = 0, instances = 0]) => countDraw(mode, vertices, instances));
  before(WebGL2RenderingContext.prototype, "drawElementsInstanced", ([mode = 0, vertices = 0, , , instances = 0]) => countDraw(mode, vertices, instances));
  before(WebGL2RenderingContext.prototype, "drawRangeElements", ([mode = 0, , , vertices = 0]) => countDraw(mode, vertices, 1));

  // A frame ends when the browser starts the next one; every callback of one tick shares its timestamp.
  const nativeRequest = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback: FrameRequestCallback): number =>
    nativeRequest((tick) => {
      if (tick !== currentTick) {
        if (currentTick >= 0) finished.push(current);
        current = empty();
        currentTick = tick;
      }
      const start = performance.now();
      try {
        callback(tick);
      } finally {
        current.cpuMs += performance.now() - start;
      }
    });

  performance.setResourceTimingBufferSize(RESOURCE_ENTRIES);
  window.frameProbe = {
    restart: () => {
      finished = [];
    },
    frames: () => finished,
    shaderPrograms: () => programs,
  };
}
