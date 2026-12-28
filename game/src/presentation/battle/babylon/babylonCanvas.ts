import type { AbstractEngine } from "@babylonjs/core";
import type { EngineCanvas, EngineCanvasMaker } from "../../engine/engineCanvas";
import { retireEngine } from "./retireEngine";

const MS_PER_SECOND = 1000;

/** Makes Babylon's engine for a canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** A canvas that Babylon draws on. */
export class BabylonCanvas implements EngineCanvas {
  readonly engine: AbstractEngine;

  constructor(engine: AbstractEngine) {
    this.engine = engine;
  }

  onFrame(draw: ((seconds: number) => void) | null): void {
    this.engine.stopRenderLoop();
    if (draw) this.engine.runRenderLoop(() => draw(this.engine.getDeltaTime() / MS_PER_SECOND));
  }

  resize(): void {
    this.engine.resize();
  }

  get isGone(): boolean {
    return this.engine.isDisposed;
  }

  dispose(takeDown: () => void = () => undefined): void {
    retireEngine(this.engine, takeDown);
  }
}

export const babylonCanvases = (makeEngine: EngineFactory): EngineCanvasMaker => (canvas) => new BabylonCanvas(makeEngine(canvas as HTMLCanvasElement));

/** The engine of a canvas that Babylon draws on, for a look that is drawn with Babylon: it can be drawn on no other. */
export function engineOf(canvas: EngineCanvas): AbstractEngine {
  if (canvas instanceof BabylonCanvas) return canvas.engine;
  throw new Error("This canvas isn't Babylon's");
}
