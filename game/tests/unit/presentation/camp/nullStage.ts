import { NullEngine } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { expect, vi } from "vitest";
import { withCubeTextures } from "../../support/cubeTextures";
import { settle } from "./campFixtures";

/** A page's view drawn on nothing, so that a test can look into the scene. Its clock moves on only as frames are drawn, so whatever moves takes the same frames on any machine. */
export class NullStage {
  readonly engine: NullEngine;
  private clock = 0;

  /** Every element on the page is this large, in pixels. */
  constructor(width: number, height: number) {
    vi.spyOn(performance, "now").mockImplementation(() => this.clock);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
    // The page draws no canvas of its own here.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    this.engine = withCubeTextures(new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 }));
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

  /** Once the view is disposed of: waits until its engine is gone, and gives the page back. */
  async leave(): Promise<void> {
    await vi.waitFor(() => expect(this.engine.isDisposed).toBe(true));
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
}
