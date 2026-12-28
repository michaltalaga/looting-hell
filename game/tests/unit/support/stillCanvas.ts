import type { EngineCanvas } from "../../../src/presentation/engine/engineCanvas";

/** A canvas that nothing is drawn on: it asks for no picture by itself. */
export const stillCanvas = (): EngineCanvas => ({ onFrame: () => undefined, resize: () => undefined, isGone: false, dispose: (takeDown) => takeDown?.() });
