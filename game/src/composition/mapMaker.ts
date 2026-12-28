import type { SoundPlayer } from "../application/view/soundPlayer";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import type { PaintTools } from "../presentation/dom/board/sheetDrawing";
import { PenAndBrush } from "../presentation/dom/map/drawn/penAndBrush";
import { prefersStillness } from "../presentation/dom/prefersStillness";

/** Whoever draws and paints each level on the map of hell as the band opens the way there. */
export function mapMaker(window: Window, tools: PaintTools, sounds: Pick<SoundPlayer, "play">): PenAndBrush {
  return new PenAndBrush({
    ...tools,
    nextFrame: (callback) => window.requestAnimationFrame(callback),
    pace: isAutomated(window.navigator) ? keepsTime : neverJumps,
    isStill: () => prefersStillness(window),
    sounds: { pen: () => sounds.play("quill"), brush: () => sounds.play("brush") },
  });
}
