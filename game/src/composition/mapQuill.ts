import type { SoundPlayer } from "../application/sound/soundPlayer";
import { isAutomated } from "../presentation/automatedBrowser";
import { keepsTime, neverJumps } from "../presentation/camp/framePace";
import type { PaintTools } from "../presentation/dom/board/sheetDrawing";
import { QuillHand } from "../presentation/dom/map/drawn/quillHand";

/** The quill that draws each level on the map of hell as the band opens the way there. */
export function mapQuill(window: Window, tools: PaintTools, sounds: Pick<SoundPlayer, "play">): QuillHand {
  return new QuillHand({
    ...tools,
    nextFrame: (callback) => window.requestAnimationFrame(callback),
    pace: isAutomated(window.navigator) ? keepsTime : neverJumps,
    isStill: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    scratches: () => sounds.play("quill"),
  });
}
