/** What one animation frame drew: its WebGL draw calls and the triangles they drew. */
export interface FrameSample {
  readonly drawCalls: number;
  readonly triangles: number;
}

/** What the probe has counted in the page since it started, or since `restart`. */
export interface FrameProbe {
  /** From now on, moves the page's clock on by 1/60 s from one frame to the next, however long a frame takes. */
  steadyClock(): void;
  /** Forgets the frames seen so far, so loading and warming up don't count. */
  restart(): void;
  /** Every frame finished since the last restart. */
  frames(): FrameSample[];
  /** Resolves once this many frames have finished since the last restart. */
  whenFrames(count: number): Promise<void>;
  /** The shader programs linked since the page started loading, or since `forgetLoading`, in that order: each as the `#define`s in its code. */
  shaderPrograms(): readonly (readonly string[])[];
  /** How long the page says it has worked at making things ready (its own `performance.measure`s), in ms, since then too. */
  makingReadyMs(): number;
  /**
   * Forgets the files and shaders loaded and the things made ready so far, for a scenario that passes through other screens
   * on its way to its own. What those screens' canvases still link later, as they are put away, isn't counted either.
   */
  forgetLoading(): void;
  /** When that was last done, in ms since 1970, for what threads beside the page have loaded: 0 if it never was. */
  loadingSince(): number;
}

declare global {
  interface Window {
    frameProbe?: FrameProbe;
  }
}

/**
 * Runs in the page before its own scripts (Playwright's `addInitScript`), so it knows no engine: it counts
 * the calls the page makes to WebGL in each animation frame, where a game draws and thinks.
 *
 * It can also steady the page's clock: from one frame to the next, `performance.now()` then moves on 1/60 s, however
 * long the frame really took. A game that moves by the time passed then plays the same in every frame on a slow
 * machine as on a fast one, so what is measured in a frame doesn't depend on how fast the machine draws. While a page
 * is only on its way to what is measured, its clock is best left alone: at a second or so a frame, as in CI, one second
 * of walking up to something would take a minute.
 * Playwright sends this function to the page as text, so everything it uses is declared inside it.
 */
export function installFrameProbe(): void {
  const TRIANGLES = 4;
  const TRIANGLE_STRIP = 5;
  const TRIANGLE_FAN = 6;
  const VERTICES_PER_TRIANGLE = 3;
  /** How far the steady clock moves on from one frame to the next: a frame at 60 FPS, in ms. */
  const FRAME_MS = 1000 / 60;
  /** How many resources the page may load before the browser stops listing them: more than any page here loads. */
  const RESOURCE_ENTRIES = 100_000;

  const empty = () => ({ drawCalls: 0, triangles: 0 });
  let finished: FrameSample[] = [];
  let current = empty();
  let currentTick = -1;
  let programs: string[][] = [];
  let forgottenAt = 0;
  const sources = new WeakMap<object, string>();
  const shadersOf = new WeakMap<object, object[]>();
  let drawnIn = new Set<unknown>();
  let leftBehind = new Set<unknown>();
  let waiting: { count: number; resolve: () => void }[] = [];

  // The steady clock runs at real speed within a frame and jumps to the next 1/60 s at a frame's start; it never
  // goes back, so a frame that read the clock later than that starts where it left off. Between frames, where a page
  // may read it in a timer, it stops at the next one's start, or the time a slow machine takes to draw would count.
  const realNow = performance.now.bind(performance);
  let isSteady = false;
  let frameStartReal = realNow();
  let frameStartSteady = frameStartReal;
  let latest = frameStartReal;
  let isInFrame = false;
  performance.now = () => {
    if (!isSteady) return realNow();
    const sinceStart = realNow() - frameStartReal;
    latest = Math.max(latest, frameStartSteady + (isInFrame ? sinceStart : Math.min(sinceStart, FRAME_MS)));
    return latest;
  };
  const startFrame = () => {
    frameStartSteady = Math.max(frameStartSteady + FRAME_MS, latest);
    frameStartReal = realNow();
    latest = frameStartSteady;
  };

  const trianglesIn = (mode: number, vertices: number): number => {
    if (mode === TRIANGLES) return Math.floor(vertices / VERTICES_PER_TRIANGLE);
    if (mode === TRIANGLE_STRIP || mode === TRIANGLE_FAN) return Math.max(0, vertices - 2);
    return 0;
  };
  const countDraw = (mode: number, vertices: number, instances: number): void => {
    current.drawCalls += 1;
    current.triangles += trianglesIn(mode, vertices) * instances;
  };
  const definesIn = (program: object): string[] => {
    const code = (shadersOf.get(program) ?? []).map((shader) => sources.get(shader) ?? "").join("\n");
    return [...new Set([...code.matchAll(/^\s*#define\s+(.+)$/gm)].map(([, define = ""]) => define.trim()))];
  };
  const countProgram = (context: unknown, program: object): void => {
    drawnIn.add(context);
    if (!leftBehind.has(context)) programs.push(definesIn(program));
  };
  const before = <Args extends unknown[] = number[]>(prototype: object, name: string, count: (args: Args, context: unknown) => void): void => {
    const methods = prototype as Record<string, (...args: unknown[]) => unknown>;
    const original = methods[name];
    if (!original) return;
    methods[name] = function(this: unknown, ...args: unknown[]) {
      count(args as Args, this);
      return original.apply(this, args);
    };
  };

  for (const context of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    before(context, "drawArrays", ([mode = 0, , vertices = 0]) => countDraw(mode, vertices, 1));
    before(context, "drawElements", ([mode = 0, vertices = 0]) => countDraw(mode, vertices, 1));
    before<[object, string]>(context, "shaderSource", ([shader, code]) => sources.set(shader, code));
    before<[object, object]>(context, "attachShader", ([program, shader]) => shadersOf.set(program, [...(shadersOf.get(program) ?? []), shader]));
    before<[object]>(context, "linkProgram", ([program], drawing) => countProgram(drawing, program));
  }
  before(WebGL2RenderingContext.prototype, "drawArraysInstanced", ([mode = 0, , vertices = 0, instances = 0]) => countDraw(mode, vertices, instances));
  before(WebGL2RenderingContext.prototype, "drawElementsInstanced", ([mode = 0, vertices = 0, , , instances = 0]) => countDraw(mode, vertices, instances));
  before(WebGL2RenderingContext.prototype, "drawRangeElements", ([mode = 0, , , vertices = 0]) => countDraw(mode, vertices, 1));

  const finishFrame = () => {
    finished.push(current);
    const done = waiting.filter((wait) => finished.length >= wait.count);
    waiting = waiting.filter((wait) => finished.length < wait.count);
    for (const wait of done) wait.resolve();
  };

  // A frame ends when the browser starts the next one; every callback of one tick shares its timestamp.
  const nativeRequest = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback: FrameRequestCallback): number =>
    nativeRequest((tick) => {
      if (tick !== currentTick) {
        if (currentTick >= 0) finishFrame();
        current = empty();
        currentTick = tick;
        if (isSteady) startFrame();
      }
      isInFrame = true;
      try {
        callback(isSteady ? frameStartSteady : tick);
      } finally {
        isInFrame = false;
      }
    });

  performance.setResourceTimingBufferSize(RESOURCE_ENTRIES);
  window.frameProbe = {
    steadyClock: () => {
      frameStartReal = realNow();
      frameStartSteady = frameStartReal;
      latest = frameStartReal;
      isSteady = true;
    },
    restart: () => {
      finished = [];
    },
    frames: () => finished,
    whenFrames: (count) =>
      new Promise((resolve) => {
        if (finished.length >= count) resolve();
        else waiting.push({ count, resolve });
      }),
    shaderPrograms: () => programs,
    makingReadyMs: () => performance.getEntriesByType("measure").reduce((sum, { duration }) => sum + duration, 0),
    forgetLoading: () => {
      programs = [];
      forgottenAt = performance.timeOrigin + realNow();
      leftBehind = new Set([...leftBehind, ...drawnIn]);
      drawnIn = new Set();
      performance.clearResourceTimings();
      performance.clearMeasures();
    },
    loadingSince: () => forgottenAt,
  };
}
