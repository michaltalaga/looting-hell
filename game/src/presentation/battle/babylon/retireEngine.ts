import type { AbstractEngine } from "@babylonjs/core";

/** How often an engine put away is asked whether its work in flight has ended, and how long that is waited for at most, in ms. */
const SETTLE = { every: 50, atMost: 10_000 } as const;

/**
 * Stops an engine drawing, and takes it down with its scenes once it is still, `takeDown` first. Babylon finishes loading
 * models and compiling their shaders after the call that started them, and then draws with the engine: that throws once the engine is gone.
 */
export function retireEngine(engine: AbstractEngine, takeDown: () => void): void {
  engine.stopRenderLoop();
  const takeDownWhenStill = (waited: number) => {
    const isBusy = engine.scenes.some((scene) => scene.isLoading) || !engine.areAllEffectsReady();
    if (isBusy && waited < SETTLE.atMost) {
      setTimeout(() => takeDownWhenStill(waited + SETTLE.every), SETTLE.every);
      return;
    }
    takeDown();
    engine.dispose();
  };
  takeDownWhenStill(0);
}
