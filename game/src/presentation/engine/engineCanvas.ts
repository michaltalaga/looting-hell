import type { Canvas } from "../ui/piece";

/** A 3D engine that draws on one canvas, whichever engine that is. */
export interface EngineCanvas {
  /** Asks for a picture again and again from now on, as often as the screen shows one, saying how many seconds after the one before; null no more. */
  onFrame(draw: ((seconds: number) => void) | null): void;
  /** The canvas has another size on the screen. */
  resize(): void;
  /** Whether it has been put away for good. */
  readonly isGone: boolean;
  /** Puts it away for good, once nothing that it began is still on its way; `takeDown` puts away what it draws right before. */
  dispose(takeDown?: () => void): void;
}

/** Makes the engine that draws on a canvas. */
export type EngineCanvasMaker = (canvas: Canvas) => EngineCanvas;
