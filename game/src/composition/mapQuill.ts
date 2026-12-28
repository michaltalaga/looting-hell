import type { SoundPlayer } from "../application/view/soundPlayer";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import { isAutomated } from "../presentation/dom/automatedBrowser";
import type { PaintTools } from "../presentation/dom/board/sheetDrawing";
import { QuillHand } from "../presentation/dom/map/drawn/quillHand";
import { prefersStillness } from "../presentation/dom/prefersStillness";

/** The quill that draws each level on the map of hell as the band opens the way there. */
export function mapQuill(window: Window, tools: PaintTools, sounds: Pick<SoundPlayer, "play">): QuillHand {
  return new QuillHand({
    ...tools,
    nextFrame: (callback) => window.requestAnimationFrame(callback),
    pace: isAutomated(window.navigator) ? keepsTime : neverJumps,
    isStill: () => prefersStillness(window),
    scratches: () => sounds.play("quill"),
  });
}
