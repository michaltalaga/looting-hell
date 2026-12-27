import type { Scene } from "@babylonjs/core";
import { linesReady } from "../../battle/babylon/drawnWhole";

/** How long something may take before it is given up, and how often it is looked at, in ms: often, as several such waits go into each picture. */
const PATIENCE = { atMost: 30_000, every: 4 } as const;

/** Looks now and again until this is so. */
export async function until(so: () => boolean): Promise<void> {
  const began = performance.now();
  while (!so()) {
    if (performance.now() - began > PATIENCE.atMost) throw new Error("It took too long to be ready");
    await new Promise((resolve) => setTimeout(resolve, PATIENCE.every));
  }
}

/** Waits until everything in a scene can be drawn. Babylon's own wait looks only every tenth of a second. */
export function sceneReady(scene: Scene): Promise<void> {
  return until(() => {
    // Babylon remembers what it found of a material for as long as nothing new is drawn.
    scene.incrementRenderId();
    return scene.isReady() && linesReady(scene);
  });
}
