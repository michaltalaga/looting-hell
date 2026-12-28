/**
 * The most frames a second a page draws in the browser tests, each only once the last one is done. Drawn on the CPU, a
 * 3D view drawing flat out queued more drawing than the machine could do: the next wait on it (a shader made, a texture
 * loaded, a screenshot, a view closed) froze its page for 5 s to 2.5 minutes in CI, and the test beside it had hardly any
 * CPU left. So every page has the cap. The performance check lifts it for the frames it measures, not on the way to them.
 */
export const FRAMES_PER_SECOND = 10;

declare global {
  interface Window {
    /** Lifts the cap on the page's frames from now on: it gets as many as the browser offers, however far behind its drawing is. */
    liftFrameCap?: () => void;
  }
}

/**
 * Lets the page draw at most this many frames a second, and none while the one before is still being drawn:
 * an init script that holds back the page's `requestAnimationFrame` callbacks and hands them the next browser
 * frame once the gap has passed and every 3D view has its last frame done. Without that wait, frames drawn on
 * the CPU queue up, and whatever comes after them (a screenshot, a shader made) waits for them all.
 * Playwright's own waits run in a world of their own, with the browser's frames, so they are untouched.
 * Runs inside the page, so it uses nothing from outside.
 */
export function capFrames(framesPerSecond: number): void {
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const gap = 1000 / framesPerSecond;
  let waiting = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  let pumping = false;
  let lastHanded = Number.NEGATIVE_INFINITY;
  let isLifted = false;

  /** The page's 3D views, held weakly so that one the page is done with can go. */
  const views = new Set<WeakRef<WebGL2RenderingContext>>();
  /** What says of each view whether its last frame is drawn. */
  let beingDrawn: { readonly view: WebGL2RenderingContext; readonly done: WebGLSync }[] = [];
  const prototype = HTMLCanvasElement.prototype as { getContext: (kind: string, ...options: unknown[]) => unknown };
  const known = new WeakSet<WebGL2RenderingContext>();
  prototype.getContext = new Proxy(prototype.getContext, {
    apply: (contextOf, canvas, asked: [string, ...unknown[]]) => {
      const context: unknown = Reflect.apply(contextOf, canvas, asked);
      if (context instanceof WebGL2RenderingContext && !known.has(context)) {
        known.add(context);
        views.add(new WeakRef(context));
      }
      return context;
    },
  });

  const markFrame = () => {
    for (const held of views) {
      const view = held.deref();
      if (!view || view.isContextLost()) {
        views.delete(held);
        continue;
      }
      const done = view.fenceSync(view.SYNC_GPU_COMMANDS_COMPLETE, 0);
      view.flush();
      if (done) beingDrawn.push({ view, done });
    }
  };
  const lastFrameDrawn = () => {
    beingDrawn = beingDrawn.filter(({ view, done }) => {
      if (view.isContextLost()) return false;
      if (view.getSyncParameter(done, view.SYNC_STATUS) !== view.SIGNALED) return true;
      view.deleteSync(done);
      return false;
    });
    return beingDrawn.length === 0;
  };

  const pump = (now: number) => {
    if (isLifted || (now - lastHanded >= gap && lastFrameDrawn())) {
      lastHanded = now;
      const due = waiting;
      waiting = new Map();
      for (const callback of due.values()) {
        try {
          callback(now);
        } catch (error) {
          // Reported as uncaught, as the browser would, without stopping the other callbacks or the pump.
          reportError(error);
        }
      }
      if (!isLifted) markFrame();
    }
    if (waiting.size > 0) nativeFrame(pump);
    else pumping = false;
  };
  window.requestAnimationFrame = (callback) => {
    const id = nextId;
    nextId += 1;
    waiting.set(id, callback);
    if (!pumping) {
      pumping = true;
      nativeFrame(pump);
    }
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    waiting.delete(id);
  };
  window.liftFrameCap = () => {
    isLifted = true;
  };
}
