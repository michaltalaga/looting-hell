import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { capFrames } from "../../e2e/frameCap.ts";

/** What a browser hands its frames to and keeps its 3D views in, worked by hand. */
class StandInView {
  readonly SYNC_GPU_COMMANDS_COMPLETE = 1;
  readonly SYNC_STATUS = 2;
  readonly SIGNALED = 3;
  drawn = true;
  lost = false;
  fenceSync = () => ({});
  flush = () => {};
  deleteSync = () => {};
  isContextLost = () => this.lost;
  getSyncParameter = () => (this.drawn ? this.SIGNALED : 0);
}

describe("capFrames", () => {
  let frames: FrameRequestCallback[];
  let view: StandInView;
  const browserFrame = (now: number) => {
    const due = frames;
    frames = [];
    for (const callback of due) callback(now);
  };

  beforeEach(() => {
    frames = [];
    view = new StandInView();
    class StandInCanvas {
      getContext(): unknown {
        return view;
      }
    }
    vi.stubGlobal("window", { requestAnimationFrame: (callback: FrameRequestCallback) => frames.push(callback), cancelAnimationFrame: () => {} });
    vi.stubGlobal("HTMLCanvasElement", StandInCanvas);
    vi.stubGlobal("WebGL2RenderingContext", StandInView);
  });
  afterEach(() => vi.unstubAllGlobals());

  /** Counts the frames a page that always asks for the next one is given. */
  function drawForever(): () => number {
    let count = 0;
    const draw = () => {
      count += 1;
      window.requestAnimationFrame(draw);
    };
    window.requestAnimationFrame(draw);
    return () => count;
  }

  it("hands out no more frames a second than asked", () => {
    capFrames(10);
    const drawn = drawForever();
    for (const now of [0, 50, 99]) browserFrame(now);
    expect(drawn()).toBe(1);
    browserFrame(100);
    expect(drawn()).toBe(2);
  });

  it("holds the next frame back until the 3D view has drawn the last one", () => {
    capFrames(10);
    (new HTMLCanvasElement()).getContext("webgl2");
    const drawn = drawForever();
    view.drawn = false;
    for (const now of [0, 100, 200, 300]) browserFrame(now);
    expect(drawn()).toBe(1);
    view.drawn = true;
    browserFrame(400);
    expect(drawn()).toBe(2);
  });

  it("hands out every frame the browser offers once it is lifted, however far behind the view is", () => {
    capFrames(10);
    (new HTMLCanvasElement()).getContext("webgl2");
    const drawn = drawForever();
    view.drawn = false;
    for (const now of [0, 16]) browserFrame(now);
    expect(drawn()).toBe(1);
    window.liftFrameCap?.();
    for (const now of [33, 50, 66]) browserFrame(now);
    expect(drawn()).toBe(4);
  });

  it("doesn't wait for a view that was lost", () => {
    capFrames(10);
    (new HTMLCanvasElement()).getContext("webgl2");
    const drawn = drawForever();
    view.drawn = false;
    browserFrame(0);
    view.lost = true;
    browserFrame(100);
    expect(drawn()).toBe(2);
  });

  it("leaves out a callback cancelled before its frame", () => {
    capFrames(10);
    const callback = vi.fn();
    window.cancelAnimationFrame(window.requestAnimationFrame(callback));
    browserFrame(0);
    expect(callback).not.toHaveBeenCalled();
  });
});
