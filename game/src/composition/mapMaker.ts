import type { SoundPlayer } from "../application/sound/soundPlayer";
import { isAutomated } from "../presentation/automatedBrowser";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import type { PaintTools } from "../presentation/dom/board/sheetDrawing";
import { PenAndBrush } from "../presentation/dom/map/drawn/penAndBrush";

/** Whoever draws and paints each level on the map of hell as the band opens the way there. */
export function mapMaker(window: Window, tools: PaintTools, sounds: Pick<SoundPlayer, "play">): PenAndBrush {
  return new PenAndBrush({
    ...tools,
    nextFrame: (callback) => window.requestAnimationFrame(callback),
    pace: isAutomated(window.navigator) ? keepsTime : neverJumps,
    isStill: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    sounds: { pen: () => sounds.play("quill"), brush: () => sounds.play("brush") },
  });
}
