import { NullEngine } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { expect, vi } from "vitest";
import { withCubeTextures } from "../../support/cubeTextures";
import { settle } from "./campFixtures";

/** What names a frame that was asked for: anything but 0, which stands for none. */
const NEVER_COMES = 1;

/** A page's view drawn on nothing, so that a test can look into the scene. It draws only the frames a test asks for, and its clock moves on only with them, so whatever moves takes the same frames on any machine. */
export class NullStage {
  readonly engine: NullEngine;
  private clock = 0;
  /** What the page is to tell whoever watches the size of something on it. */
  private readonly watchers = new Set<() => void>();

  /** Every element on the page is this large, in pixels. */
  constructor(width: number, height: number) {
    vi.spyOn(performance, "now").mockImplementation(() => this.clock);
    const { watchers } = this;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly tell: () => void;
        constructor(tell: () => void) {
          this.tell = tell;
        }
        observe(): void {
          watchers.add(this.tell);
        }
        unobserve(): void {}
        disconnect(): void {
          watchers.delete(this.tell);
        }
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
    // The page draws no canvas of its own here.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    this.engine = withCubeTextures(new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 }));
    // Each frame drawn asks the page for another. Granted, they would all come beside the test's own: the more, the longer the test and the slower the machine.
    this.engine.customAnimationFrameRequester = { requestAnimationFrame: () => NEVER_COMES };
    vi.spyOn(this.engine, "createDepthStencilTexture").mockImplementation((_size, _options, target) => target.texture as never);
  }

  get scene(): Scene {
    const [found] = this.engine.scenes;
    if (!found) throw new Error("No scene");
    return found;
  }

  /** Every timer turn draws one frame, as the render loop would. */
  async draw(frames: number, millisecondsEach: number): Promise<void> {
    for (let frame = 0; frame < frames; frame += 1) {
      await settle();
      this.clock += millisecondsEach;
      this.engine._renderLoop();
    }
  }

  /** Something on the page has another size now. */
  resized(): void {
    for (const tell of this.watchers) tell();
  }

  /** Once the view is disposed of: waits until its engine is gone, and gives the page back. */
  async leave(): Promise<void> {
    await expect.poll(() => this.engine.isDisposed).toBe(true);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
}
