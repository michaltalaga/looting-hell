/**
 * Lets the page draw at most this many frames a second: an init script that holds back the page's
 * `requestAnimationFrame` callbacks and hands them the next browser frame once the gap has passed.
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
  const pump = (now: number) => {
    if (now - lastHanded >= gap) {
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
}
